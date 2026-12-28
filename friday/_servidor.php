<?php
/* Pra2media Friday · servidor propio (cuentas, guardado y sincronización).
   Reemplaza los dos servicios que Friday usaba en claude.ai.

   Nada sensible vive en este archivo ni en el repositorio:
   - Los datos van a htdocs/ailab-privado/friday/friday.sqlite, fuera del sitio público.
   - La clave de Brevo (para enviar los códigos de acceso y los avisos) se lee del archivo privado del panel /admin.
   - Las cuentas se crean desde el panel /admin o desde «Equipo» dentro de Friday. */

const F_COLS = ['team', 'cards', 'events', 'updates', 'acts', 'autos', 'boards', 'notes', 'clients', 'checkins', 'mw', 'mb', 'mi', 'mu'];
const F_SESION_DIAS = 30;        // la sesión dura 30 días desde el último uso
const F_CODIGO_MIN = 10;         // minutos de validez del código de acceso
const F_CODIGO_INTENTOS = 5;     // intentos por código
const F_DOC_MAX = 262144;        // tamaño máximo de un registro (256 KB)
const F_OPS_MAX = 500;           // cambios por envío
const F_COPIAS = 14;             // copias diarias que se conservan
const F_PURGA_DIAS = 30;         // días que se recuerda un borrado
const F_AVISOS_TANDA = 6;        // correos de aviso, como mucho, por cada guardado
const F_AVISOS_HORA = 40;        // correos de aviso por persona y hora (quien los causa y quien los recibe)
const F_AVISOS_DIA = 200;        // tope diario: el resto del cupo de Brevo queda para los códigos de acceso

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
  $db = f_db();
  $c = f_cuenta_por_id($id);
  if (!$c) return;
  $db->exec('BEGIN IMMEDIATE');
  try {
    $ver = f_ver() + 1;
    $s = $db->prepare("UPDATE docs SET datos = json_remove(datos, '$.uid'), ver = ?, en = ? WHERE col = 'team' AND borrado = 0 AND json_extract(datos, '$.uid') = ?");
    $s->execute([$ver, time(), $id]);
    if ($s->rowCount()) f_meta_pon('ver', (string) $ver);
    $db->prepare('DELETE FROM sesiones WHERE cuenta = ?')->execute([$id]);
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
  $db = f_db(); $admin = (int) $cuenta['admin'] === 1; $ahora = time(); $rechazadas = []; $hechas = 0;
  $db->exec('BEGIN IMMEDIATE');
  try {
    $ver = f_ver() + 1;
    $pon = $db->prepare('INSERT INTO docs(col, id, datos, ver, borrado, por, en) VALUES(?, ?, ?, ?, 0, ?, ?) ON CONFLICT(col, id) DO UPDATE SET datos = excluded.datos, ver = excluded.ver, borrado = 0, por = excluded.por, en = excluded.en');
    $quita = $db->prepare('UPDATE docs SET datos = NULL, ver = ?, borrado = 1, por = ?, en = ? WHERE col = ? AND id = ? AND borrado = 0');
    $suelta = $db->prepare("UPDATE docs SET datos = json_remove(datos, '$.uid'), ver = ?, por = ?, en = ? WHERE col = 'team' AND borrado = 0 AND id <> ? AND json_extract(datos, '$.uid') = ?");
    $nota = $db->prepare('INSERT INTO bitacora(en, cuenta, op, col, id) VALUES(?, ?, ?, ?, ?)');
    $existe = $db->prepare("SELECT 1 FROM docs WHERE col = 'notes' AND id = ?");
    foreach ($ops as $op) {
      $col = is_object($op) ? ($op->c ?? '') : ''; $id = is_object($op) ? ($op->i ?? '') : ''; $tipo = is_object($op) ? ($op->o ?? '') : '';
      if (!is_string($col) || !is_string($id) || !in_array($col, F_COLS, true) || !preg_match('/^[A-Za-z0-9_-]{1,64}$/', $id)) {
        $rechazadas[] = ['c' => is_string($col) ? $col : '', 'i' => is_string($id) ? $id : '', 'm' => 'invalido']; continue;
      }
      if ($tipo === 'del') {
        if ($col === 'team' && !$admin) { $rechazadas[] = ['c' => $col, 'i' => $id, 'm' => 'permiso']; continue; }
        $quita->execute([$ver, $cuenta['id'], $ahora, $col, $id]);
        if ($quita->rowCount()) { $nota->execute([$ahora, $cuenta['id'], 'del', $col, $id]); $hechas++; }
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
    $db->exec('COMMIT');
  } catch (Throwable $e) {
    try { $db->exec('ROLLBACK'); } catch (Throwable $x) {}
    f_meta_pon('copia_error', gmdate('Y-m-d H:i') . ' UTC · ' . f_texto($e->getMessage(), 160));
  }
}
