<?php
/* AI Lab · panel de administrador · funciones compartidas.
   No contiene datos sensibles: la clave de Brevo y los usuarios se leen del
   archivo privado htdocs/ailab-privado/admin-config.php, que crea el despliegue
   a partir de los secretos de GitHub (BREVO_API_KEY y ADMIN_USUARIOS). */

const SESION_HORAS = 8;
const INTENTOS_MAX = 8;          // intentos fallidos por IP…
const INTENTOS_VENTANA = 900;    // …cada 15 minutos

function carpeta_privada(): string {
  $env = getenv('AILAB_PRIVADO_DIR');
  return $env ? rtrim($env, '/') : dirname(__DIR__, 2) . '/ailab-privado';
}

function config(): array {
  static $c = null;
  if ($c !== null) return $c;
  $archivo = carpeta_privada() . '/admin-config.php';
  $c = is_file($archivo) ? (include $archivo) : [];
  if (!is_array($c)) $c = [];
  $c += ['brevo_api_key' => '', 'usuarios' => [], 'lista_id' => null];
  return $c;
}

function cabeceras_seguras(): void {
  header('X-Content-Type-Options: nosniff');
  header('X-Frame-Options: DENY');
  header('Referrer-Policy: no-referrer');
  header('X-Robots-Tag: noindex, nofollow');
  header('Cache-Control: no-store');
}

function iniciar_sesion(): void {
  if (session_status() === PHP_SESSION_ACTIVE) return;
  $https = (($_SERVER['HTTPS'] ?? '') !== '' && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
  session_name('ailab_admin');
  session_set_cookie_params([
    'lifetime' => 0, 'path' => '/admin/', 'secure' => $https,
    'httponly' => true, 'samesite' => 'Strict',
  ]);
  session_start();
  if (!empty($_SESSION['usuario']) && time() - ($_SESSION['desde'] ?? 0) > SESION_HORAS * 3600) {
    $_SESSION = [];
  }
  if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
}

function usuario_actual(): ?string {
  return $_SESSION['usuario'] ?? null;
}

function ip(): string {
  return $_SERVER['REMOTE_ADDR'] ?? '0';
}

/* Límite de intentos de acceso por IP (archivo en la carpeta temporal del servidor). */
function archivo_intentos(): string {
  $dir = sys_get_temp_dir() . '/ailab_admin_rl';
  if (!is_dir($dir)) @mkdir($dir, 0700, true);
  return $dir . '/' . hash('sha256', ip()) . '.json';
}
function intentos_recientes(): array {
  $f = archivo_intentos();
  $t = is_file($f) ? (json_decode((string) @file_get_contents($f), true) ?: []) : [];
  return array_values(array_filter($t, fn($x) => $x > time() - INTENTOS_VENTANA));
}
function bloqueado(): bool {
  return count(intentos_recientes()) >= INTENTOS_MAX;
}
function anotar_fallo(): void {
  $t = intentos_recientes();
  $t[] = time();
  @file_put_contents(archivo_intentos(), json_encode($t), LOCK_EX);
}

/* Registro de accesos: quién entró y cuándo. El archivo empieza con un exit
   de PHP, así que no se puede leer desde el navegador. */
function registrar_acceso(string $usuario, string $resultado): void {
  $dir = carpeta_privada();
  if (!is_dir($dir)) return;
  $f = $dir . '/admin-accesos.log.php';
  $nuevo = !is_file($f);
  $linea = gmdate('Y-m-d H:i:s') . " UTC\t" . preg_replace('/[^\w.@-]/', '', $usuario) . "\t" . ip() . "\t" . $resultado . "\n";
  @file_put_contents($f, ($nuevo ? "<?php exit; ?>\n" : '') . $linea, FILE_APPEND | LOCK_EX);
}

function intentar_login(string $usuario, string $clave): bool {
  $usuario = strtolower(trim($usuario));
  $usuarios = config()['usuarios'];
  $hash = $usuarios[$usuario] ?? null;
  // Se verifica igual con un hash falso para no revelar qué usuarios existen.
  $ok = password_verify($clave, $hash ?: '$2y$12$0sUQ5z69sq6g3HHkkKi.X.MIx8iPRxiWKVE4puzQYreyLpKBOwRnC');
  if ($ok && $hash) {
    session_regenerate_id(true);
    $_SESSION['usuario'] = $usuario;
    $_SESSION['desde'] = time();
    $_SESSION['csrf'] = bin2hex(random_bytes(16));
    registrar_acceso($usuario, 'entró');
    return true;
  }
  anotar_fallo();
  registrar_acceso($usuario, 'clave incorrecta');
  return false;
}

/* Llamada a la API de Brevo (solo lectura). Devuelve [código HTTP, datos]. */
function brevo(string $ruta, array $params = []): array {
  $clave = config()['brevo_api_key'];
  if (!$clave) return [500, ['error' => 'not_configured']];
  $base = getenv('BREVO_BASE') ?: 'https://api.brevo.com/v3';
  $url = $base . $ruta . ($params ? '?' . http_build_query($params) : '');
  $cab = ['accept: application/json', 'api-key: ' . $clave];
  if (function_exists('curl_init')) {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
      CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $cab,
      CURLOPT_TIMEOUT => 25, CURLOPT_CONNECTTIMEOUT => 8,
    ]);
    $cuerpo = curl_exec($ch);
    $codigo = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
  } else {
    $ctx = stream_context_create(['http' => ['header' => implode("\r\n", $cab), 'timeout' => 25, 'ignore_errors' => true]]);
    $cuerpo = @file_get_contents($url, false, $ctx);
    $codigo = 0;
    foreach ($http_response_header ?? [] as $h) if (preg_match('#^HTTP/\S+ (\d+)#', $h, $m)) $codigo = (int) $m[1];
  }
  if ($cuerpo === false || $codigo === 0) return [502, ['error' => 'brevo_unreachable']];
  $datos = json_decode((string) $cuerpo, true);
  return [$codigo, is_array($datos) ? $datos : []];
}
