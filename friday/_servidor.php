<?php
/* Pra2media Friday · servidor propio (cuentas, guardado y sincronización).
   Reemplaza los dos servicios que Friday usaba en claude.ai.

   Nada sensible vive en este archivo ni en el repositorio:
   - Los datos van a htdocs/ailab-privado/friday/friday.sqlite, fuera del sitio público.
   - La clave de Brevo (para enviar los códigos de acceso y los avisos) se lee del archivo privado del panel /admin.
   - La clave que firma los avisos al teléfono se crea sola y se guarda con los datos, en esa carpeta privada.
   - Las cuentas se crean desde el panel /admin o desde «Equipo» dentro de Friday. */

const F_COLS = ['team', 'cards', 'events', 'updates', 'acts', 'autos', 'boards', 'notes', 'clients', 'checkins', 'mw', 'mb', 'mi', 'mu'];
const F_SESION_DIAS = 30;        // la sesión dura 30 días desde el último uso
const F_CODIGO_MIN = 10;         // minutos de validez del código de acceso
const F_CODIGO_INTENTOS = 5;     // intentos por código
const F_DOC_MAX = 262144;        // tamaño máximo de un registro (256 KB)
const F_OPS_MAX = 500;           // cambios por envío
const F_COPIAS = 14;             // copias diarias que se conservan
const F_PURGA_DIAS = 30;         // días que se recuerda un borrado
const F_PAPELERA_DIAS = 90;      // días que el historial guarda una copia de lo eliminado
const F_PAPELERA_COLS = ['cards', 'updates', 'clients', 'autos', 'team', 'mb', 'mi', 'mu'];   // lo que vale la pena poder recuperar
const F_AVISOS_TANDA = 6;        // correos de aviso, como mucho, por cada guardado
const F_AVISOS_HORA = 40;        // correos de aviso por persona y hora (quien los causa y quien los recibe)
const F_AVISOS_DIA = 200;        // tope diario: el resto del cupo de Brevo queda para los códigos de acceso
const F_PUSH_TANDA = 12;         // avisos al teléfono, como mucho, por cada guardado
const F_PUSH_HORA = 120;         // avisos al teléfono por persona y hora
const F_PUSH_POR_CUENTA = 6;     // dispositivos con avisos por cuenta (se conservan los más recientes)

function f_privado(): string {
  $env = getenv('AILAB_PRIVADO_DIR');
  $base = $env ? rtrim($env, '/') : dirname(__DIR__, 2) . '/ailab-privado';
  return $base . '/friday';
}

function f_origen(): string {
  return getenv('AILAB_ORIGEN') ?: 'https://ailab.pra2media.com';
}

function f_db(): PDO {
  static $db = null;
  if ($db) return $db;
  $dir = f_privado();
  if (!is_dir($dir)) {
    @mkdir($dir, 0700, true);
    // Por si la carpeta privada llegara a quedar visible desde algún dominio
    @file_put_contents($dir . '/.htaccess', "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
  }
  $db = new PDO('sqlite:' . $dir . '/friday.sqlite');
  $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
  $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
  $db->exec('PRAGMA busy_timeout=6000');
  $listo = false;
  try { $listo = $db->query("SELECT v FROM meta WHERE k='esquema'")->fetchColumn() === '1'; } catch (Throwable $e) { $listo = false; }
  if (!$listo) {
    $db->exec('PRAGMA journal_mode=WAL');
    $db->exec('PRAGMA synchronous=NORMAL');
    $db->exec('BEGIN IMMEDIATE');
    $db->exec("CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID");
    $db->exec("CREATE TABLE IF NOT EXISTS docs(col TEXT NOT NULL, id TEXT NOT NULL, datos TEXT, ver INTEGER NOT NULL, borrado INTEGER NOT NULL DEFAULT 0, por TEXT, en INTEGER, PRIMARY KEY(col, id)) WITHOUT ROWID");
    $db->exec("CREATE INDEX IF NOT EXISTS docs_ver ON docs(ver)");
    $db->exec("CREATE TABLE IF NOT EXISTS cuentas(id TEXT PRIMARY KEY, correo TEXT NOT NULL UNIQUE, nombre TEXT NOT NULL DEFAULT '', admin INTEGER NOT NULL DEFAULT 0, creada INTEGER, ultima INTEGER) WITHOUT ROWID");
    $db->exec("CREATE TABLE IF NOT EXISTS sesiones(h TEXT PRIMARY KEY, cuenta TEXT NOT NULL, exp INTEGER NOT NULL, visto INTEGER) WITHOUT ROWID");
    $db->exec("CREATE TABLE IF NOT EXISTS codigos(correo TEXT PRIMARY KEY, h TEXT NOT NULL, exp INTEGER NOT NULL, intentos INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID");
    $db->exec("CREATE TABLE IF NOT EXISTS limites(k TEXT PRIMARY KEY, n INTEGER NOT NULL, hasta INTEGER NOT NULL) WITHOUT ROWID");
    $db->exec("CREATE TABLE IF NOT EXISTS bitacora(n INTEGER PRIMARY KEY AUTOINCREMENT, en INTEGER, cuenta TEXT, op TEXT, col TEXT, id TEXT)");
    $ins = $db->prepare("INSERT OR IGNORE INTO meta(k, v) VALUES(?, ?)");
    $ins->execute(['ver', '0']);
    $ins->execute(['purga', '0']);
    $ins->execute(['secreto', bin2hex(random_bytes(32))]);
    $ins->execute(['esquema', '1']);
    $db->exec('COMMIT');
  }
  return $db;
}

function f_meta(string $k, ?string $def = null): ?string {
  $s = f_db()->prepare('SELECT v FROM meta WHERE k = ?');
  $s->execute([$k]);
  $v = $s->fetchColumn();
  return $v === false ? $def : (string) $v;
}
function f_meta_pon(string $k, ?string $v): void {
  if ($v === null) { f_db()->prepare('DELETE FROM meta WHERE k = ?')->execute([$k]); return; }
  f_db()->prepare('INSERT INTO meta(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v')->execute([$k, $v]);
}

/* ---------- respuestas y entrada ---------- */
function f_cabeceras(): void {
  header('Content-Type: application/json; charset=utf-8');
  header('Cache-Control: no-store');
  header('X-Content-Type-Options: nosniff');
  header('X-Robots-Tag: noindex, nofollow');
  header('Referrer-Policy: same-origin');
}
function f_json(int $codigo, array $datos = []): void {
  http_response_code($codigo);
  $out = json_encode($datos ?: ['ok' => $codigo < 300], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  /* Las respuestas grandes (la carga completa de tableros) viajan comprimidas. */
  if (strlen($out) > 1024 && function_exists('gzencode') && !ini_get('zlib.output_compression') && !headers_sent()
      && stripos($_SERVER['HTTP_ACCEPT_ENCODING'] ?? '', 'gzip') !== false) {
    $gz = gzencode($out, 6);
    if ($gz !== false) { header('Content-Encoding: gzip'); header('Vary: Accept-Encoding'); $out = $gz; }
  }
  echo $out;
  exit;
}
/* Toda llamada debe venir de la propia página de Friday. */
function f_solo_friday(bool $post): void {
  $metodo = $_SERVER['REQUEST_METHOD'] ?? '';
  if (($_SERVER['HTTP_X_FRIDAY'] ?? '') !== '1') f_json(403, ['error' => 'origen']);
  if ($post) {
    if ($metodo !== 'POST') f_json(405, ['error' => 'metodo']);
    if (($_SERVER['HTTP_ORIGIN'] ?? '') !== f_origen()) f_json(403, ['error' => 'origen']);
  } elseif ($metodo !== 'GET') f_json(405, ['error' => 'metodo']);
}
function f_cuerpo(int $max): array {
  $raw = file_get_contents('php://input');
  if ($raw === false || strlen($raw) > $max) f_json(413, ['error' => 'muy_grande']);
  $d = json_decode($raw, true);
  if (!is_array($d)) f_json(400, ['error' => 'formato']);
  return $d;
}
function f_ip(): string {
  return $_SERVER['REMOTE_ADDR'] ?? '0';
}
function f_hmac(string $texto): string {
  return hash_hmac('sha256', $texto, (string) f_meta('secreto', ''));
}

/* Límite de intentos: como mucho $max en $segundos. Devuelve false si ya se pasó. */
function f_limite(string $clave, int $max, int $segundos): bool {
  $db = f_db(); $ahora = time(); $k = hash('sha256', $clave);
  $db->exec('BEGIN IMMEDIATE');
  $s = $db->prepare('SELECT n, hasta FROM limites WHERE k = ?'); $s->execute([$k]); $f = $s->fetch();
  if (!$f || (int) $f['hasta'] < $ahora) {
    $db->prepare('INSERT INTO limites(k, n, hasta) VALUES(?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = 1, hasta = excluded.hasta')->execute([$k, $ahora + $segundos]);
    $ok = true;
  } elseif ((int) $f['n'] >= $max) {
    $ok = false;
  } else {
    $db->prepare('UPDATE limites SET n = n + 1 WHERE k = ?')->execute([$k]);
    $ok = true;
  }
  $db->exec('COMMIT');
  return $ok;
}

function f_limite_borra(string $clave): void {
  f_db()->prepare('DELETE FROM limites WHERE k = ?')->execute([hash('sha256', $clave)]);
}

/* ---------- cuentas ---------- */
function f_correo($v): string {
  if (!is_string($v)) return '';
  $c = strtolower(trim($v));
  if (strlen($c) > 120 || !filter_var($c, FILTER_VALIDATE_EMAIL)) return '';
  return $c;
}
function f_texto($v, int $max): string {
  if (!is_string($v) && !is_numeric($v)) return '';
  $s = trim((string) preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $v));
  return function_exists('mb_substr') ? mb_substr($s, 0, $max) : substr($s, 0, $max);
}
function f_cuenta_por_correo(string $correo): ?array {
  $s = f_db()->prepare('SELECT * FROM cuentas WHERE correo = ?'); $s->execute([$correo]);
  return $s->fetch() ?: null;
}
function f_cuenta_por_id(string $id): ?array {
  $s = f_db()->prepare('SELECT * FROM cuentas WHERE id = ?'); $s->execute([$id]);
  return $s->fetch() ?: null;
}
function f_crear_cuenta(string $correo, string $nombre, bool $admin): array {
  $ya = f_cuenta_por_correo($correo);
  if ($ya) return $ya;
  $id = 'c' . bin2hex(random_bytes(8));
  f_db()->prepare('INSERT INTO cuentas(id, correo, nombre, admin, creada) VALUES(?, ?, ?, ?, ?)')
    ->execute([$id, $correo, f_texto($nombre, 80), $admin ? 1 : 0, time()]);
  return f_cuenta_por_id($id);
}
function f_borrar_cuenta(string $id): void {
  $db = f_push_tabla();
  $c = f_cuenta_por_id($id);
  if (!$c) return;
  $db->exec('BEGIN IMMEDIATE');
  try {
    $ver = f_ver() + 1;
    $s = $db->prepare("UPDATE docs SET datos = json_remove(datos, '$.uid'), ver = ?, en = ? WHERE col = 'team' AND borrado = 0 AND json_extract(datos, '$.uid') = ?");
    $s->execute([$ver, time(), $id]);
    if ($s->rowCount()) f_meta_pon('ver', (string) $ver);
    $db->prepare('DELETE FROM sesiones WHERE cuenta = ?')->execute([$id]);
    $db->prepare('DELETE FROM push WHERE cuenta = ?')->execute([$id]);
    $db->prepare('DELETE FROM codigos WHERE correo = ?')->execute([$c['correo']]);
    $db->prepare('DELETE FROM cuentas WHERE id = ?')->execute([$id]);
    $db->exec('COMMIT');
  } catch (Throwable $e) {
    $db->exec('ROLLBACK');
    throw $e;
  }
}
function f_publica(array $c): array {
  return ['id' => $c['id'], 'nombre' => $c['nombre'], 'correo' => $c['correo'], 'admin' => (bool) $c['admin']];
}
/* Solo ven datos las cuentas administradoras o las vinculadas a alguien del equipo. */
function f_acceso(array $c): bool {
  if ((int) $c['admin'] === 1) return true;
  $s = f_db()->prepare("SELECT 1 FROM docs WHERE col = 'team' AND borrado = 0 AND json_extract(datos, '$.uid') = ? LIMIT 1");
  $s->execute([$c['id']]);
  return (bool) $s->fetchColumn();
}

/* ---------- sesiones ---------- */
function f_https(): bool {
  return (($_SERVER['HTTPS'] ?? '') !== '' && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}
function f_galleta(string $valor, int $expira): void {
  setcookie('friday_s', $valor, ['expires' => $expira, 'path' => '/friday/', 'secure' => f_https(), 'httponly' => true, 'samesite' => 'Lax']);
}
function f_abrir_sesion(array $cuenta): void {
  $tok = bin2hex(random_bytes(32)); $ahora = time(); $exp = $ahora + F_SESION_DIAS * 86400;
  $db = f_db();
  $db->prepare('INSERT INTO sesiones(h, cuenta, exp, visto) VALUES(?, ?, ?, ?)')->execute([hash('sha256', $tok), $cuenta['id'], $exp, $ahora]);
  $db->prepare('UPDATE cuentas SET ultima = ? WHERE id = ?')->execute([$ahora, $cuenta['id']]);
  f_galleta($tok, $exp);
}
function f_sesion(): ?array {
  $tok = $_COOKIE['friday_s'] ?? '';
  if (!is_string($tok) || !preg_match('/^[a-f0-9]{64}$/', $tok)) return null;
  $h = hash('sha256', $tok); $ahora = time(); $db = f_db();
  $s = $db->prepare('SELECT c.*, s.visto AS s_visto FROM sesiones s JOIN cuentas c ON c.id = s.cuenta WHERE s.h = ? AND s.exp > ?');
  $s->execute([$h, $ahora]);
  $c = $s->fetch();
  if (!$c) return null;
  if ((int) $c['s_visto'] < $ahora - 3600) {   // la sesión se renueva sola, como mucho una vez por hora
    $exp = $ahora + F_SESION_DIAS * 86400;
    $db->prepare('UPDATE sesiones SET visto = ?, exp = ? WHERE h = ?')->execute([$ahora, $exp, $h]);
    $db->prepare('UPDATE cuentas SET ultima = ? WHERE id = ?')->execute([$ahora, $c['id']]);
    f_galleta($tok, $exp);
  }
  unset($c['s_visto']);
  return $c;
}
function f_cerrar_sesion(): void {
  $tok = $_COOKIE['friday_s'] ?? '';
  if (is_string($tok) && $tok !== '') f_db()->prepare('DELETE FROM sesiones WHERE h = ?')->execute([hash('sha256', $tok)]);
  f_galleta('', time() - 86400);
}

/* ---------- códigos de acceso ---------- */
function f_nuevo_codigo(string $correo, int $minutos = F_CODIGO_MIN): string {
  $codigo = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
  f_db()->prepare('INSERT INTO codigos(correo, h, exp, intentos) VALUES(?, ?, ?, 0) ON CONFLICT(correo) DO UPDATE SET h = excluded.h, exp = excluded.exp, intentos = 0')
    ->execute([$correo, f_hmac($correo . '|' . $codigo), time() + $minutos * 60]);
  return $codigo;
}
function f_codigo_vale(string $correo, string $codigo): bool {
  $db = f_db();
  $db->exec('BEGIN IMMEDIATE');
  $s = $db->prepare('SELECT h, exp, intentos FROM codigos WHERE correo = ?'); $s->execute([$correo]); $f = $s->fetch();
  $ok = false;
  if ($f && (int) $f['exp'] > time() && (int) $f['intentos'] < F_CODIGO_INTENTOS) {
    $ok = hash_equals($f['h'], f_hmac($correo . '|' . $codigo));
    if ($ok) $db->prepare('DELETE FROM codigos WHERE correo = ?')->execute([$correo]);
    else $db->prepare('UPDATE codigos SET intentos = intentos + 1 WHERE correo = ?')->execute([$correo]);
  }
  $db->exec('COMMIT');
  return $ok;
}

/* ---------- correo (Brevo) ---------- */
function f_brevo(string $metodo, string $ruta, ?array $cuerpo = null, int $espera = 20): array {
  $archivo = dirname(f_privado()) . '/admin-config.php';
  $cfg = is_file($archivo) ? (include $archivo) : [];
  $clave = is_array($cfg) ? (string) ($cfg['brevo_api_key'] ?? '') : '';
  if ($clave === '') return [0, ['message' => 'sin clave de Brevo']];
  if (!function_exists('curl_init')) return [0, ['message' => 'sin curl']];
  $base = getenv('BREVO_BASE') ?: 'https://api.brevo.com/v3';
  $ch = curl_init($base . $ruta);
  $cab = ['accept: application/json', 'api-key: ' . $clave];
  $op = [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $espera, CURLOPT_CONNECTTIMEOUT => min(8, $espera), CURLOPT_CUSTOMREQUEST => $metodo];
  if ($cuerpo !== null) { $cab[] = 'content-type: application/json'; $op[CURLOPT_POSTFIELDS] = json_encode($cuerpo, JSON_UNESCAPED_UNICODE); }
  $op[CURLOPT_HTTPHEADER] = $cab;
  curl_setopt_array($ch, $op);
  $r = curl_exec($ch); $codigo = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
  $d = is_string($r) ? json_decode($r, true) : null;
  return [$codigo, is_array($d) ? $d : []];
}
/* Remitente: uno de los ya validados en la cuenta de Brevo (se recuerda un día). */
function f_remitente(): ?array {
  $g = json_decode((string) f_meta('remitente', ''), true);
  if (is_array($g) && ($g['hasta'] ?? 0) > time() && !empty($g['email'])) return $g;
  [$cod, $d] = f_brevo('GET', '/senders');
  if ($cod !== 200) return null;
  $el = null;
  foreach (($d['senders'] ?? []) as $s) {
    if (empty($s['active']) || empty($s['email'])) continue;
    if (!$el || strtolower($s['email']) === 'contacto@pra2media.com') $el = $s;
  }
  if (!$el) return null;
  $g = ['email' => $el['email'], 'name' => 'Pra2media Friday', 'hasta' => time() + 86400];
  f_meta_pon('remitente', json_encode($g));
  return $g;
}
function f_enviar_codigo(string $correo, string $codigo): bool {
  $rem = f_remitente();
  if (!$rem) { f_meta_pon('correo_error', gmdate('Y-m-d H:i') . ' UTC · no hay un remitente activo en Brevo'); return false; }
  $html = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:440px;margin:0 auto;padding:28px 24px;color:#111">'
    . '<p style="font-size:15px;margin:0 0 18px">Usa este código para entrar a <b>Pra2media Friday</b>:</p>'
    . '<p style="font-size:34px;letter-spacing:8px;font-weight:700;margin:0 0 18px;font-family:Menlo,Consolas,monospace">' . $codigo . '</p>'
    . '<p style="font-size:14px;color:#555;margin:0 0 8px">Vence en ' . F_CODIGO_MIN . ' minutos y sirve una sola vez.</p>'
    . '<p style="font-size:13px;color:#888;margin:0">Si no pediste este código, ignora este correo: nadie puede entrar sin él.</p></div>';
  [$cod, $d] = f_brevo('POST', '/smtp/email', [
    'sender' => ['email' => $rem['email'], 'name' => $rem['name']],
    'to' => [['email' => $correo]],
    'subject' => 'Tu código para entrar a Pra2media Friday: ' . $codigo,
    'htmlContent' => $html,
    'textContent' => "Tu código para entrar a Pra2media Friday: $codigo\nVence en " . F_CODIGO_MIN . " minutos y sirve una sola vez.\nSi no lo pediste, ignora este correo.",
    'tags' => ['friday-acceso'],
  ]);
  if ($cod >= 200 && $cod < 300) { f_meta_pon('correo_error', null); return true; }
  f_meta_pon('correo_error', gmdate('Y-m-d H:i') . ' UTC · Brevo respondió ' . $cod . ' ' . f_texto($d['message'] ?? '', 160));
  if ($cod === 400 || $cod === 401) f_meta_pon('remitente', null);
  return false;
}

/* ---------- avisos por correo ---------- */
/* Cada aviso nuevo de la campana se manda también al correo de quien lo recibe.
   No se le escribe a quien lo causó, a quien apagó los correos ni a quien no tiene cuenta.
   Va después de guardar y nunca interrumpe el guardado: si el correo falla, el aviso sigue en la campana. */
function f_avisos_correo(array $cuenta, array $nuevos): int {
  $enviados = 0; $t0 = microtime(true); $rem = null;
  foreach (array_slice($nuevos, 0, F_AVISOS_TANDA) as $n) {
    $para = $n['to'] ?? null; $id = $n['id'] ?? null;
    $txt = trim((string) preg_replace('/\s+/u', ' ', f_texto($n['txt'] ?? '', 400)));
    if (!is_string($para) || !is_string($id) || $txt === '' || !preg_match('/^[A-Za-z0-9_-]{1,64}$/', $para)) continue;
    $persona = f_doc('team', $para);
    if (!$persona || ($persona['mail'] ?? true) === false) continue;
    $uid = $persona['uid'] ?? null;
    $humano = is_string($n['by'] ?? null) && $n['by'] !== '';
    if (!is_string($uid) || ($humano && $uid === $cuenta['id'])) continue;
    $dest = f_cuenta_por_id($uid);
    $correo = $dest ? f_correo($dest['correo'] ?? '') : '';
    if ($correo === '') continue;
    if (microtime(true) - $t0 > 8) break;
    if (!f_limite('aviso:de:' . $cuenta['id'], F_AVISOS_HORA, 3600) || !f_limite('aviso:para:' . $uid, F_AVISOS_HORA, 3600) || !f_limite('aviso:dia:' . gmdate('Ymd'), F_AVISOS_DIA, 86400)) {
      f_meta_pon('aviso_error', gmdate('Y-m-d H:i') . ' UTC · se alcanzó el tope de correos de avisos');
      break;
    }
    $rem = $rem ?: f_remitente();
    if (!$rem) { f_meta_pon('aviso_error', gmdate('Y-m-d H:i') . ' UTC · no hay un remitente activo en Brevo'); break; }
    $e = static function (string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); };
    $nombre = explode(' ', trim((string) ($persona['name'] ?? '')))[0];
    $de = $humano ? f_texto($cuenta['nombre'] ?? '', 80) : '';
    $url = f_origen() . '/friday/#aviso/' . $id;
    $html = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:28px 24px;color:#111">'
      . '<p style="font-size:13px;color:#777;margin:0 0 16px">Pra2media Friday</p>'
      . '<p style="font-size:15px;margin:0 0 10px">' . ($nombre !== '' ? 'Hola, ' . $e($nombre) . ':' : 'Hola:') . '</p>'
      . '<p style="font-size:18px;line-height:1.45;font-weight:700;margin:0 0 10px">' . $e($txt) . '</p>'
      . ($de !== '' ? '<p style="font-size:14px;color:#555;margin:0 0 22px">De parte de ' . $e($de) . '</p>' : '<p style="margin:0 0 12px"></p>')
      . '<p style="margin:0 0 28px"><a href="' . $e($url) . '" style="display:inline-block;background:#d81076;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:10px">Abrir en Friday</a></p>'
      . '<p style="font-size:12px;line-height:1.5;color:#777;margin:0">Recibes este correo porque te llegó un aviso en Pra2media Friday. Para dejar de recibirlos, abre la campana de avisos en Friday y apaga «Recibir avisos por correo».</p></div>';
    $asunto = function_exists('mb_substr') ? mb_substr($txt, 0, 120) : substr($txt, 0, 120);
    [$cod, $d] = f_brevo('POST', '/smtp/email', [
      'sender' => ['email' => $rem['email'], 'name' => $rem['name']],
      'to' => [['email' => $correo]],
      'subject' => $asunto,
      'htmlContent' => $html,
      'textContent' => $txt . ($de !== '' ? "\nDe parte de $de" : '') . "\n\nAbrir en Friday: $url\n\nPara dejar de recibir estos correos, abre la campana de avisos en Friday y apaga «Recibir avisos por correo».",
      'tags' => ['friday-aviso'],
    ], 6);
    if ($cod >= 200 && $cod < 300) { $enviados++; continue; }
    f_meta_pon('aviso_error', gmdate('Y-m-d H:i') . ' UTC · Brevo respondió ' . $cod . ' ' . f_texto($d['message'] ?? '', 160));
    if ($cod === 400 || $cod === 401) f_meta_pon('remitente', null);
    break;
  }
  if ($enviados) f_meta_pon('aviso_error', null);
  return $enviados;
}

/* ---------- avisos al teléfono (notificaciones push) ---------- */
/* Cada aviso nuevo de la campana se manda también a los teléfonos y navegadores donde la persona lo activó,
   aunque Friday esté cerrado. Es el estándar Web Push (RFC 8030, 8291 y 8292): el texto viaja cifrado para ese
   dispositivo y firmado con una clave que se crea sola en el servidor y vive en la carpeta privada. */
function f_b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function f_b64u_de($s): string {
  if (!is_string($s) || $s === '' || strlen($s) > 400 || !preg_match('/^[A-Za-z0-9_-]+={0,2}$/', $s)) return '';
  $r = base64_decode(strtr(rtrim($s, '='), '-_', '+/') . str_repeat('=', (4 - strlen(rtrim($s, '=')) % 4) % 4), true);
  return $r === false ? '' : $r;
}

function f_push_listo(): bool {
  return function_exists('openssl_pkey_derive') && function_exists('curl_init') && in_array('aes-128-gcm', openssl_get_cipher_methods(), true);
}

function f_push_tabla(): PDO {
  static $hecha = false;
  $db = f_db();
  if (!$hecha) {
    $db->exec("CREATE TABLE IF NOT EXISTS push(endpoint TEXT PRIMARY KEY, cuenta TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, creada INTEGER, ultima INTEGER) WITHOUT ROWID");
    $db->exec("CREATE INDEX IF NOT EXISTS push_cuenta ON push(cuenta)");
    $hecha = true;
  }
  return $db;
}

/* Claves en formato PEM a partir de los puntos «crudos» de la curva P-256 */
function f_push_pem_pub(string $pub): string {
  return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode(hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $pub), 64, "\n") . "-----END PUBLIC KEY-----\n";
}
function f_push_pem_priv(string $d, string $pub): string {
  return "-----BEGIN EC PRIVATE KEY-----\n" . chunk_split(base64_encode(hex2bin('30770201010420') . $d . hex2bin('a00a06082a8648ce3d030107a144034200') . $pub), 64, "\n") . "-----END EC PRIVATE KEY-----\n";
}
function f_push_par(): ?array {
  $k = @openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
  if (!$k) return null;
  $d = openssl_pkey_get_details($k);
  $pem = '';
  if (!is_array($d) || !isset($d['ec']['x'], $d['ec']['y']) || !@openssl_pkey_export($k, $pem) || $pem === '') return null;
  return ['llave' => $k, 'pem' => $pem, 'pub' => "\x04" . str_pad($d['ec']['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['ec']['y'], 32, "\0", STR_PAD_LEFT)];
}

/* La clave con la que Friday firma sus avisos: se crea una sola vez. Devuelve [priv (PEM), pub (base64url)] o null. */
function f_push_claves(): ?array {
  if (!f_push_listo()) return null;
  $priv = f_meta('push_priv'); $pub = f_meta('push_pub');
  if (!$priv || !$pub) {
    $par = f_push_par();
    if (!$par) return null;
    $ins = f_db()->prepare('INSERT OR IGNORE INTO meta(k, v) VALUES(?, ?)');
    // Si dos visitas llegan a la vez, gana la primera que guardó la privada y la otra la reutiliza
    $ins->execute(['push_priv', $par['pem']]);
    $priv = f_meta('push_priv');
    if ($priv === $par['pem']) f_meta_pon('push_pub', f_b64u($par['pub']));
    $pub = f_meta('push_pub');
    if (!$priv || !$pub) return null;
  }
  return ['priv' => $priv, 'pub' => $pub];
}

/* Solo se envía a los servicios de avisos de los navegadores (Apple, Google, Mozilla, Microsoft).
   Devuelve el origen del servicio o null. FRIDAY_PUSH_PRUEBA existe solo para las pruebas automáticas. */
function f_push_destino($u): ?string {
  if (!is_string($u) || $u === '' || strlen($u) > 1000 || preg_match('/[\x00-\x20]/', $u)) return null;
  $prueba = getenv('FRIDAY_PUSH_PRUEBA');
  if ($prueba && strpos($u, rtrim($prueba, '/') . '/') === 0) { $p = parse_url($prueba); return $p['scheme'] . '://' . $p['host'] . (isset($p['port']) ? ':' . $p['port'] : ''); }
  $p = parse_url($u);
  if (!is_array($p) || ($p['scheme'] ?? '') !== 'https' || isset($p['user']) || isset($p['pass']) || (isset($p['port']) && (int) $p['port'] !== 443)) return null;
  $h = strtolower((string) ($p['host'] ?? ''));
  if (!preg_match('/^(?:[a-z0-9-]+\.)*(?:push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/', $h)) return null;
  return 'https://' . $h;
}

/* Cifra el texto para un dispositivo (RFC 8291, «aes128gcm»). $sal, $as_priv y $as_pub solo se pasan en las pruebas. */
function f_push_cifrar(string $texto, string $ua_pub, string $auth, ?string $sal = null, $as_priv = null, ?string $as_pub = null): ?string {
  if (strlen($ua_pub) !== 65 || $ua_pub[0] !== "\x04" || strlen($auth) !== 16 || strlen($texto) > 3000) return null;
  if ($as_priv === null) {
    $par = f_push_par();
    if (!$par) return null;
    $as_priv = $par['llave']; $as_pub = $par['pub'];
  }
  $del = @openssl_pkey_get_public(f_push_pem_pub($ua_pub));
  if (!$del) return null;
  $ecdh = @openssl_pkey_derive($del, $as_priv);
  if (!is_string($ecdh) || $ecdh === '' || strlen($ecdh) > 32) return null;
  $ecdh = str_pad($ecdh, 32, "\0", STR_PAD_LEFT);
  $sal = $sal ?? random_bytes(16);
  $prk_clave = hash_hmac('sha256', $ecdh, $auth, true);
  $ikm = hash_hmac('sha256', "WebPush: info\0" . $ua_pub . $as_pub . "\x01", $prk_clave, true);
  $prk = hash_hmac('sha256', $ikm, $sal, true);
  $cek = substr(hash_hmac('sha256', "Content-Encoding: aes128gcm\0\x01", $prk, true), 0, 16);
  $nonce = substr(hash_hmac('sha256', "Content-Encoding: nonce\0\x01", $prk, true), 0, 12);
  $sello = '';
  $c = openssl_encrypt($texto . "\x02", 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $sello, '', 16);
  if (!is_string($c) || strlen($sello) !== 16) return null;
  return $sal . pack('N', 4096) . chr(65) . $as_pub . $c . $sello;
}

/* La firma que identifica a Friday ante el servicio de avisos (RFC 8292, «VAPID») */
function f_push_firma(string $aud, string $priv_pem): ?string {
  $cab = f_b64u('{"typ":"JWT","alg":"ES256"}');
  $datos = f_b64u(json_encode(['aud' => $aud, 'exp' => time() + 43200, 'sub' => f_origen() . '/friday/'], JSON_UNESCAPED_SLASHES));
  $der = '';
  if (!@openssl_sign($cab . '.' . $datos, $der, $priv_pem, OPENSSL_ALGO_SHA256) || strlen($der) < 8 || $der[0] !== "\x30") return null;
  // OpenSSL entrega la firma en DER (30 len 02 lr r 02 ls s); el estándar la pide como r y s de 32 bytes seguidos
  $o = (ord($der[1]) & 0x80) ? 2 + (ord($der[1]) & 0x7f) : 2;
  $lr = ord($der[$o + 1]); $r = substr($der, $o + 2, $lr); $o += 2 + $lr;
  $ls = ord($der[$o + 1]); $s = substr($der, $o + 2, $ls);
  $r = ltrim($r, "\0"); $s = ltrim($s, "\0");
  if (strlen($r) > 32 || strlen($s) > 32) return null;
  return $cab . '.' . $datos . '.' . f_b64u(str_pad($r, 32, "\0", STR_PAD_LEFT) . str_pad($s, 32, "\0", STR_PAD_LEFT));
}

/* Envía un aviso a un dispositivo. Devuelve el código del servicio (201 es «entregado»; 404 y 410, «ese dispositivo ya no existe»). */
function f_push_enviar(array $sub, array $aviso, array $claves, int $espera = 5): int {
  $aud = f_push_destino($sub['endpoint'] ?? '');
  $cuerpo = $aud ? f_push_cifrar(json_encode($aviso, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), f_b64u_de($sub['p256dh'] ?? ''), f_b64u_de($sub['auth'] ?? '')) : null;
  if ($cuerpo === null) return 410;
  $firma = f_push_firma($aud, $claves['priv']);
  if ($firma === null) return 0;
  $ch = curl_init($sub['endpoint']);
  $op = [CURLOPT_RETURNTRANSFER => true, CURLOPT_POST => true, CURLOPT_POSTFIELDS => $cuerpo, CURLOPT_TIMEOUT => $espera, CURLOPT_CONNECTTIMEOUT => min(4, $espera), CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_HTTPHEADER => ['Authorization: vapid t=' . $firma . ', k=' . $claves['pub'], 'Content-Encoding: aes128gcm', 'Content-Type: application/octet-stream', 'TTL: 86400', 'Urgency: normal', 'Expect:']];
  if (defined('CURLOPT_PROTOCOLS')) $op[CURLOPT_PROTOCOLS] = strpos($aud, 'https://') === 0 ? CURLPROTO_HTTPS : CURLPROTO_HTTP | CURLPROTO_HTTPS;
  curl_setopt_array($ch, $op);
  curl_exec($ch);
  return (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
}

/* Manda un aviso a todos los dispositivos de una cuenta. Borra los que el servicio da por desaparecidos. */
function f_push_a_cuenta(string $uid, array $aviso, array $claves, float $hasta): int {
  $db = f_push_tabla(); $ok = 0;
  $s = $db->prepare('SELECT endpoint, p256dh, auth FROM push WHERE cuenta = ? ORDER BY ultima DESC LIMIT ' . F_PUSH_POR_CUENTA);
  $s->execute([$uid]);
  foreach ($s->fetchAll() as $sub) {
    if (microtime(true) > $hasta) break;
    $cod = f_push_enviar($sub, $aviso, $claves);
    if ($cod >= 200 && $cod < 300) { $ok++; continue; }
    if ($cod === 404 || $cod === 410) { $db->prepare('DELETE FROM push WHERE endpoint = ?')->execute([$sub['endpoint']]); continue; }
    f_meta_pon('push_error', gmdate('Y-m-d H:i') . ' UTC · el servicio de avisos respondió ' . $cod);
  }
  if ($ok) f_meta_pon('push_error', null);
  return $ok;
}

/* Los avisos nuevos de un guardado, a los teléfonos de quien los recibe. Nunca interrumpe el guardado. */
function f_avisos_push(array $cuenta, array $nuevos): int {
  $db = f_push_tabla();
  if ((int) $db->query('SELECT COUNT(*) FROM push')->fetchColumn() === 0) return 0;
  $claves = f_push_claves();
  if (!$claves) return 0;
  $enviados = 0; $hasta = microtime(true) + 6;
  foreach (array_slice($nuevos, 0, F_PUSH_TANDA) as $n) {
    $para = $n['to'] ?? null; $id = $n['id'] ?? null;
    $txt = trim((string) preg_replace('/\s+/u', ' ', f_texto($n['txt'] ?? '', 300)));
    if (!is_string($para) || !is_string($id) || $txt === '' || !preg_match('/^[A-Za-z0-9_-]{1,64}$/', $para)) continue;
    $persona = f_doc('team', $para);
    $uid = $persona['uid'] ?? null;
    $humano = is_string($n['by'] ?? null) && $n['by'] !== '';
    if (!is_string($uid) || ($humano && $uid === $cuenta['id'])) continue;
    if (microtime(true) > $hasta || !f_limite('push:para:' . $uid, F_PUSH_HORA, 3600)) break;
    $enviados += f_push_a_cuenta($uid, ['t' => 'Pra2media Friday', 'b' => $txt, 'u' => f_origen() . '/friday/#aviso/' . $id, 'g' => $id], $claves, $hasta);
  }
  return $enviados;
}

/* Guarda el dispositivo de una cuenta. Devuelve false si los datos no son los de un navegador. */
function f_push_alta(array $cuenta, $endpoint, $p256dh, $auth): bool {
  $pub = f_b64u_de($p256dh);
  if (!f_push_destino($endpoint) || strlen($pub) !== 65 || $pub[0] !== "\x04" || strlen(f_b64u_de($auth)) !== 16) return false;
  $db = f_push_tabla(); $t = time();
  // Un mismo dispositivo pertenece a la última cuenta que entró en él
  $db->prepare('INSERT INTO push(endpoint, cuenta, p256dh, auth, creada, ultima) VALUES(?, ?, ?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET cuenta = excluded.cuenta, p256dh = excluded.p256dh, auth = excluded.auth, ultima = excluded.ultima')
     ->execute([$endpoint, $cuenta['id'], f_b64u($pub), f_b64u(f_b64u_de($auth)), $t, $t]);
  $db->prepare('DELETE FROM push WHERE cuenta = ? AND endpoint NOT IN (SELECT endpoint FROM push WHERE cuenta = ? ORDER BY ultima DESC LIMIT ' . F_PUSH_POR_CUENTA . ')')->execute([$cuenta['id'], $cuenta['id']]);
  return true;
}

/* ---------- datos ---------- */
function f_ver(): int {
  return (int) f_meta('ver', '0');
}
/* Cambios posteriores a la versión $v. Si el navegador viene de muy atrás (o de una copia restaurada), se le manda todo. */
function f_delta(int $v): array {
  $db = f_db();
  $ver = f_ver(); $purga = (int) f_meta('purga', '0');
  $completo = $v <= 0 || $v < $purga || $v > $ver;
  if ($completo) $s = $db->query('SELECT col, id, datos FROM docs WHERE borrado = 0');
  else { $s = $db->prepare('SELECT col, id, datos, borrado FROM docs WHERE ver > ?'); $s->execute([$v]); }
  $docs = [];
  foreach ($s as $f) {
    $borrado = !$completo && (int) $f['borrado'] === 1;
    $docs[] = [$f['col'], $f['id'], $borrado ? null : json_decode((string) $f['datos'])];
  }
  return ['v' => $ver, 'completo' => $completo, 'docs' => $docs];
}
function f_doc(string $col, string $id): ?array {
  $s = f_db()->prepare('SELECT datos FROM docs WHERE col = ? AND id = ? AND borrado = 0'); $s->execute([$col, $id]);
  $d = $s->fetchColumn();
  if ($d === false) return null;
  $o = json_decode((string) $d, true);
  return is_array($o) ? $o : [];
}
/* Aplica una tanda de cambios. Cada cambio llega como objeto (stdClass), para que un {} vacío
   no se guarde como []. Devuelve los que no se aceptaron, con su motivo.
   En $avisos deja los avisos de la campana que se crearon en esta tanda (para mandarlos por correo). */
function f_escribir(array $cuenta, array $ops, ?array &$avisos = null): array {
  $db = f_papelera_tabla(); $admin = (int) $cuenta['admin'] === 1; $ahora = time(); $rechazadas = []; $hechas = 0; $lote = null;
  $db->exec('BEGIN IMMEDIATE');
  try {
    $ver = f_ver() + 1;
    $pon = $db->prepare('INSERT INTO docs(col, id, datos, ver, borrado, por, en) VALUES(?, ?, ?, ?, 0, ?, ?) ON CONFLICT(col, id) DO UPDATE SET datos = excluded.datos, ver = excluded.ver, borrado = 0, por = excluded.por, en = excluded.en');
    $quita = $db->prepare('UPDATE docs SET datos = NULL, ver = ?, borrado = 1, por = ?, en = ? WHERE col = ? AND id = ? AND borrado = 0');
    $suelta = $db->prepare("UPDATE docs SET datos = json_remove(datos, '$.uid'), ver = ?, por = ?, en = ? WHERE col = 'team' AND borrado = 0 AND id <> ? AND json_extract(datos, '$.uid') = ?");
    $nota = $db->prepare('INSERT INTO bitacora(en, cuenta, op, col, id) VALUES(?, ?, ?, ?, ?)');
    $existe = $db->prepare("SELECT 1 FROM docs WHERE col = 'notes' AND id = ?");
    $lee = $db->prepare('SELECT datos FROM docs WHERE col = ? AND id = ? AND borrado = 0');
    $guarda = $db->prepare('INSERT INTO papelera(lote, col, id, datos, por, en) VALUES(?, ?, ?, ?, ?, ?)');
    foreach ($ops as $op) {
      $col = is_object($op) ? ($op->c ?? '') : ''; $id = is_object($op) ? ($op->i ?? '') : ''; $tipo = is_object($op) ? ($op->o ?? '') : '';
      if (!is_string($col) || !is_string($id) || !in_array($col, F_COLS, true) || !preg_match('/^[A-Za-z0-9_-]{1,64}$/', $id)) {
        $rechazadas[] = ['c' => is_string($col) ? $col : '', 'i' => is_string($id) ? $id : '', 'm' => 'invalido']; continue;
      }
      if ($tipo === 'del') {
        if ($col === 'team' && !$admin) { $rechazadas[] = ['c' => $col, 'i' => $id, 'm' => 'permiso']; continue; }
        // Antes de borrar se guarda una copia en el historial de eliminados, para que un administrador pueda recuperarla
        $copia = null;
        if (in_array($col, F_PAPELERA_COLS, true)) { $lee->execute([$col, $id]); $copia = $lee->fetchColumn(); $lee->closeCursor(); }
        $quita->execute([$ver, $cuenta['id'], $ahora, $col, $id]);
        if ($quita->rowCount()) {
          if (is_string($copia) && $copia !== '') { if ($lote === null) $lote = f_papelera_lote($db, $cuenta['id'], $ahora); $guarda->execute([$lote, $col, $id, $copia, $cuenta['id'], $ahora]); }
          $nota->execute([$ahora, $cuenta['id'], 'del', $col, $id]); $hechas++;
        }
        continue;
      }
      $d = $op->d ?? null;
      if ($tipo !== 'set' || !is_object($d)) { $rechazadas[] = ['c' => $col, 'i' => $id, 'm' => 'invalido']; continue; }
      unset($d->id);
      if ($col === 'team') {
        $uid = $d->uid ?? null;
        if ($admin) {
          // «Invitar a correo»: el administrador vincula un correo nuevo y aquí se crea su cuenta
          if (is_string($uid) && strncmp($uid, 'inv:', 4) === 0) {
            $correo = f_correo(substr($uid, 4));
            if ($correo === '') { $rechazadas[] = ['c' => $col, 'i' => $id, 'm' => 'correo']; continue; }
            $nueva = f_crear_cuenta($correo, f_texto($d->name ?? '', 80), false);
            $d->uid = $uid = $nueva['id'];
          } elseif ($uid !== null && (!is_string($uid) || !f_cuenta_por_id($uid))) {
            $rechazadas[] = ['c' => $col, 'i' => $id, 'm' => 'cuenta']; continue;
          }
          // Una cuenta solo puede estar vinculada a una persona
          if (is_string($uid)) { $suelta->execute([$ver, $cuenta['id'], $ahora, $id, $uid]); if ($suelta->rowCount()) $hechas++; }
        } else {
          // Quien no administra solo puede tocar su propia ficha, sin cambiar cuenta ni rol
          $antes = f_doc('team', $id);
          $mia = $antes && ($antes['uid'] ?? null) === $cuenta['id'];
          if (!$mia || $uid !== $cuenta['id'] || ($d->role ?? null) !== ($antes['role'] ?? null)) { $rechazadas[] = ['c' => $col, 'i' => $id, 'm' => 'permiso']; continue; }
        }
      }
      $json = json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
      if ($json === false || strlen($json) > F_DOC_MAX) { $rechazadas[] = ['c' => $col, 'i' => $id, 'm' => 'muy_grande']; continue; }
      $nuevo = false;
      if ($col === 'notes' && is_array($avisos)) { $existe->execute([$id]); $nuevo = $existe->fetchColumn() === false; $existe->closeCursor(); }
      $pon->execute([$col, $id, $json, $ver, $cuenta['id'], $ahora]);
      if ($nuevo) { $a = json_decode($json, true); if (is_array($a)) { $a['id'] = $id; $avisos[] = $a; } }
      $nota->execute([$ahora, $cuenta['id'], 'set', $col, $id]);
      $hechas++;
    }
    if ($hechas) f_meta_pon('ver', (string) $ver);
    $db->exec('COMMIT');
  } catch (Throwable $e) {
    $db->exec('ROLLBACK');
    throw $e;
  }
  return $rechazadas;
}

/* ---------- Historial de eliminados ----------
   Todo lo que alguien elimina (tableros, elementos, tareas, clientes…) deja una copia aquí durante F_PAPELERA_DIAS días.
   Solo las cuentas administradoras pueden verla, recuperarla o borrarla para siempre. */
function f_papelera_tabla(): PDO {
  static $hecha = false;
  $db = f_db();
  if (!$hecha) {
    $db->exec("CREATE TABLE IF NOT EXISTS papelera(n INTEGER PRIMARY KEY AUTOINCREMENT, lote TEXT NOT NULL, col TEXT NOT NULL, id TEXT NOT NULL, datos TEXT NOT NULL, por TEXT, en INTEGER NOT NULL)");
    $db->exec("CREATE INDEX IF NOT EXISTS papelera_lote ON papelera(lote)");
    $hecha = true;
  }
  return $db;
}
/* Lo que una misma cuenta elimina de corrido queda junto: un tablero con cientos de elementos llega en varias tandas. */
function f_papelera_lote(PDO $db, string $cuenta, int $ahora): string {
  $s = $db->prepare('SELECT lote, en FROM papelera WHERE por = ? ORDER BY n DESC LIMIT 1');
  $s->execute([$cuenta]); $f = $s->fetch(); $s->closeCursor();
  return $f && $ahora - (int) $f['en'] <= 6 ? (string) $f['lote'] : bin2hex(random_bytes(8));
}
function f_papelera_lista(): array {
  $db = f_papelera_tabla(); $out = [];
  $nom = $db->prepare('SELECT nombre, correo FROM cuentas WHERE id = ?');
  $cu = $db->prepare("SELECT col, CASE WHEN col = 'mi' THEN json_extract(datos, '$.b') END AS b, COUNT(*) AS c FROM papelera WHERE lote = ? GROUP BY 1, 2");
  $mu = $db->prepare("SELECT col, COALESCE(json_extract(datos, '$.name'), json_extract(datos, '$.t'), json_extract(datos, '$.n')) AS t, json_extract(datos, '$.b') AS b FROM papelera
    WHERE lote = ? AND col IN ('mb', 'cards', 'clients', 'team', 'mi', 'autos') AND (col <> 'mi' OR json_extract(datos, '$.p') IS NULL)
    ORDER BY CASE col WHEN 'mb' THEN 0 WHEN 'cards' THEN 1 WHEN 'clients' THEN 2 WHEN 'team' THEN 3 WHEN 'mi' THEN 4 ELSE 5 END, n LIMIT 4");
  $tab = $db->prepare("SELECT json_extract(datos, '$.name') FROM docs WHERE col = 'mb' AND id = ? AND borrado = 0");
  $lotes = $db->query('SELECT lote, MIN(en) AS en, MAX(por) AS por, COUNT(*) AS total, MAX(n) AS orden FROM papelera GROUP BY lote ORDER BY orden DESC LIMIT 150')->fetchAll();
  foreach ($lotes as $l) {
    $nom->execute([(string) $l['por']]); $c = $nom->fetch(); $nom->closeCursor();
    $cu->execute([$l['lote']]); $cuenta = [];
    foreach ($cu->fetchAll() as $f) {
      $bn = null;   // nombre del tablero al que pertenecían los elementos, si sigue existiendo
      if (is_string($f['b'])) { $tab->execute([$f['b']]); $x = $tab->fetchColumn(); $tab->closeCursor(); $bn = is_string($x) ? f_texto($x, 120) : null; }
      $cuenta[] = ['c' => $f['col'], 'b' => is_string($f['b']) ? $f['b'] : null, 'bn' => $bn, 'n' => (int) $f['c']];
    }
    $mu->execute([$l['lote']]); $muestra = [];
    foreach ($mu->fetchAll() as $f) $muestra[] = ['c' => $f['col'], 't' => is_string($f['t']) ? f_texto($f['t'], 120) : '', 'b' => is_string($f['b']) ? $f['b'] : null];
    $out[] = ['lote' => $l['lote'], 'en' => (int) $l['en'], 'por' => $c ? ($c['nombre'] !== '' ? $c['nombre'] : $c['correo']) : '', 'total' => (int) $l['total'], 'cuenta' => $cuenta, 'muestra' => $muestra];
  }
  return $out;
}
/* Devuelve a su sitio lo que guardó un lote. Lo que ya existe otra vez no se pisa. Un tablero vuelve a la lista de su espacio;
   una persona vuelve sin cuenta vinculada (el acceso se da de nuevo desde «Equipo»). */
function f_papelera_recuperar(array $cuenta, string $lote): array {
  $db = f_papelera_tabla(); $ahora = time(); $rec = 0; $om = 0; $tabs = [];
  $db->exec('BEGIN IMMEDIATE');
  try {
    $ver = f_ver() + 1;
    $s = $db->prepare('SELECT col, id, datos FROM papelera WHERE lote = ? ORDER BY n'); $s->execute([$lote]); $filas = $s->fetchAll();
    $vivo = $db->prepare('SELECT 1 FROM docs WHERE col = ? AND id = ? AND borrado = 0');
    $pon = $db->prepare('INSERT INTO docs(col, id, datos, ver, borrado, por, en) VALUES(?, ?, ?, ?, 0, ?, ?) ON CONFLICT(col, id) DO UPDATE SET datos = excluded.datos, ver = excluded.ver, borrado = 0, por = excluded.por, en = excluded.en');
    $nota = $db->prepare('INSERT INTO bitacora(en, cuenta, op, col, id) VALUES(?, ?, ?, ?, ?)');
    foreach ($filas as $f) {
      if (!in_array($f['col'], F_COLS, true)) continue;
      $vivo->execute([$f['col'], $f['id']]); $ya = $vivo->fetchColumn() !== false; $vivo->closeCursor();
      if ($ya) { $om++; continue; }
      $datos = (string) $f['datos'];
      if ($f['col'] === 'team') { $o = json_decode($datos); if (!is_object($o)) continue; unset($o->uid); $datos = json_encode($o, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); }
      $pon->execute([$f['col'], $f['id'], $datos, $ver, $cuenta['id'], $ahora]);
      $nota->execute([$ahora, $cuenta['id'], 'rec', $f['col'], $f['id']]); $rec++;
      if ($f['col'] === 'mb') $tabs[] = [$f['id'], $datos];
    }
    $esp = $db->prepare("SELECT datos FROM docs WHERE col = 'mw' AND id = ? AND borrado = 0");
    foreach ($tabs as [$id, $datos]) {
      $b = json_decode($datos, true); $ws = is_array($b) && is_string($b['ws'] ?? null) ? $b['ws'] : '';
      if ($ws === '') continue;
      $esp->execute([$ws]); $w = $esp->fetchColumn(); $esp->closeCursor();
      if (!is_string($w) || strpos($w, json_encode($id)) !== false) continue;
      $o = json_decode($w); if (!is_object($o)) continue;
      $arbol = isset($o->tree) && is_array($o->tree) ? $o->tree : []; $nodo = new stdClass(); $nodo->b = $id; $arbol[] = $nodo; $o->tree = $arbol;
      $pon->execute(['mw', $ws, json_encode($o, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $ver, $cuenta['id'], $ahora]);
    }
    $db->prepare('DELETE FROM papelera WHERE lote = ?')->execute([$lote]);
    if ($rec) f_meta_pon('ver', (string) $ver);
    $db->exec('COMMIT');
  } catch (Throwable $e) {
    $db->exec('ROLLBACK');
    throw $e;
  }
  return ['recuperados' => $rec, 'omitidos' => $om, 'tableros' => count($tabs), 'existia' => count($filas) > 0];
}
function f_papelera_borrar(string $lote): int {
  $s = f_papelera_tabla()->prepare('DELETE FROM papelera WHERE lote = ?'); $s->execute([$lote]);
  return $s->rowCount();
}

/* Copia diaria de la base (se conservan las últimas) y limpieza de lo vencido. */
function f_mantenimiento(): void {
  $hoy = gmdate('Ymd');
  if (f_meta('copia', '') === $hoy) return;
  $db = f_db();
  $db->exec('BEGIN IMMEDIATE');
  $ya = f_meta('copia', '') === $hoy;
  if (!$ya) f_meta_pon('copia', $hoy);
  $db->exec('COMMIT');
  if ($ya) return;
  try {
    $dir = f_privado() . '/copias';
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    $dest = $dir . '/friday-' . $hoy . '.sqlite';
    if (is_file($dest)) @unlink($dest);
    $db->exec('VACUUM INTO ' . $db->quote($dest));
    $copias = glob($dir . '/friday-*.sqlite') ?: [];
    sort($copias);
    foreach (array_slice($copias, 0, max(0, count($copias) - F_COPIAS)) as $vieja) @unlink($vieja);
    $ahora = time(); $limite = $ahora - F_PURGA_DIAS * 86400;
    f_papelera_tabla();
    $db->exec('BEGIN IMMEDIATE');
    $s = $db->prepare('SELECT MAX(ver) FROM docs WHERE borrado = 1 AND en < ?'); $s->execute([$limite]);
    $max = (int) $s->fetchColumn();
    if ($max > 0) {
      $db->prepare('DELETE FROM docs WHERE borrado = 1 AND en < ?')->execute([$limite]);
      if ($max > (int) f_meta('purga', '0')) f_meta_pon('purga', (string) $max);
    }
    $db->prepare('DELETE FROM sesiones WHERE exp < ?')->execute([$ahora]);
    $db->prepare('DELETE FROM codigos WHERE exp < ?')->execute([$ahora - 3600]);
    $db->prepare('DELETE FROM limites WHERE hasta < ?')->execute([$ahora]);
    $db->prepare('DELETE FROM bitacora WHERE en < ?')->execute([$ahora - 90 * 86400]);
    $db->prepare('DELETE FROM papelera WHERE en < ?')->execute([$ahora - F_PAPELERA_DIAS * 86400]);
    $db->exec('COMMIT');
  } catch (Throwable $e) {
    try { $db->exec('ROLLBACK'); } catch (Throwable $x) {}
    f_meta_pon('copia_error', gmdate('Y-m-d H:i') . ' UTC · ' . f_texto($e->getMessage(), 160));
  }
}
