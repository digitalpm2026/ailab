<?php
/* AI Lab · panel: quién puede entrar al generador de contratos (/contrato).
   La lista se guarda en la carpeta privada del servidor (ailab-privado/contratos-acceso/lista.json).
   El generador la lee en cada visita: quien no está en la lista no entra, y a quien se quita se le cierra la sesión. */
require __DIR__ . '/_nucleo.php';

cabeceras_seguras();
header("Content-Security-Policy: default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
iniciar_sesion();

$usuario = usuario_actual();
if (!$usuario) { header('Location: ./', true, 303); exit; }

const CA_MAX = 50;   // personas autorizadas, como mucho

$e = fn($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
$dir = carpeta_privada() . '/contratos-acceso';
$archivo = $dir . '/lista.json';

function ca_correo($v): string {
  if (!is_string($v)) return '';
  $c = strtolower(trim($v));
  if (strlen($c) > 120 || !filter_var($c, FILTER_VALIDATE_EMAIL)) return '';
  return $c;
}
function ca_texto($v, int $max): string {
  if (!is_string($v)) return '';
  $s = trim((string) preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $v));
  return function_exists('mb_substr') ? mb_substr($s, 0, $max) : substr($s, 0, $max);
}
function ca_leer(string $archivo): array {
  $raw = @file_get_contents($archivo);
  $d = is_string($raw) ? json_decode($raw, true) : null;
  $lista = [];
  foreach ((is_array($d) ? $d : []) as $p) {
    $c = ca_correo($p['correo'] ?? '');
    if ($c !== '') $lista[$c] = ['correo' => $c, 'nombre' => ca_texto($p['nombre'] ?? '', 80), 'desde' => (int) ($p['desde'] ?? 0), 'por' => ca_texto($p['por'] ?? '', 60)];
  }
  return $lista;
}
/* Lee, cambia y guarda la lista de una sola vez, para que dos personas en el panel no se pisen. */
function ca_cambiar(string $dir, string $archivo, callable $cambio): string {
  if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) return 'No se pudo crear la carpeta privada.';
  if (!is_file($dir . '/.htaccess')) {
    @file_put_contents($dir . '/.htaccess', "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
  }
  $candado = @fopen($dir . '/candado', 'c');
  if (!$candado || !flock($candado, LOCK_EX)) return 'No se pudo guardar. Intente de nuevo.';
  try {
    $lista = ca_leer($archivo);
    $error = $cambio($lista);
    if (is_string($error)) return $error;
    $tmp = $archivo . '.tmp';
    $json = json_encode(array_values($lista), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    if ($json === false || @file_put_contents($tmp, $json) === false || !@rename($tmp, $archivo)) return 'No se pudo guardar. Intente de nuevo.';
    @chmod($archivo, 0600);
    return '';
  } finally {
    flock($candado, LOCK_UN);
    fclose($candado);
  }
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
  $aviso = ['error', 'La página estuvo abierta mucho tiempo. Intente de nuevo.'];
  if (hash_equals($_SESSION['csrf'] ?? '', (string) ($_POST['csrf'] ?? ''))) {
    $accion = (string) ($_POST['accion'] ?? '');
    $correo = ca_correo($_POST['correo'] ?? '');
    $aviso = ['error', 'Escriba un correo válido.'];
    if ($correo !== '' && $accion === 'agregar') {
      $nombre = ca_texto($_POST['nombre'] ?? '', 80);
      $error = ca_cambiar($dir, $archivo, function (array &$lista) use ($correo, $nombre, $usuario) {
        if (isset($lista[$correo])) return 'Ya está en la lista ' . $correo . '.';
        if (count($lista) >= CA_MAX) return 'La lista ya tiene ' . CA_MAX . ' personas. Quite a alguien antes de agregar.';
        $lista[$correo] = ['correo' => $correo, 'nombre' => $nombre, 'desde' => time(), 'por' => $usuario];
        return null;
      });
      $aviso = $error !== '' ? ['error', $error] : ['ok', 'Listo: ' . $correo . ' ya puede entrar al generador de contratos.'];
      if ($error === '') registrar_acceso($usuario, 'contratos-agregar');
    } elseif ($correo !== '' && $accion === 'quitar') {
      $error = ca_cambiar($dir, $archivo, function (array &$lista) use ($correo) {
        if (!isset($lista[$correo])) return 'Esa persona ya no estaba en la lista.';
        unset($lista[$correo]);
        return null;
      });
      $aviso = $error !== '' ? ['error', $error] : ['ok', 'Se quitó a ' . $correo . '. Ya no puede entrar y su sesión quedó cerrada.'];
      if ($error === '') registrar_acceso($usuario, 'contratos-quitar');
    }
  }
  $_SESSION['contratos_aviso'] = $aviso;
  header('Location: contratos.php', true, 303);
  exit;
}

$aviso = $_SESSION['contratos_aviso'] ?? null;
unset($_SESSION['contratos_aviso']);

$lista = ca_leer($archivo);
uasort($lista, fn($a, $b) => strcasecmp($a['nombre'] . $a['correo'], $b['nombre'] . $b['correo']));

/* Estado de cada entorno, leído sin modificar nada. */
$entornos = [];
$ingresos = [];
foreach (['contrato' => ['contratos', 'Generador de contratos'], 'contrato-prueba' => ['contratos-prueba', 'Entorno de prueba']] as $ruta => [$carpeta, $titulo]) {
  if (!is_file(dirname(__DIR__) . '/' . $ruta . '/index.php')) continue;
  $en = ['ruta' => $ruta, 'titulo' => $titulo, 'contratos' => 0, 'perfiles' => 0, 'copia' => '', 'correo_error' => null, 'copia_error' => null, 'leido' => false];
  $base = carpeta_privada() . '/' . $carpeta . '/contratos.sqlite';
  if (is_file($base)) {
    try {
      $db = new PDO('sqlite:' . $base);
      $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
      $db->exec('PRAGMA query_only=1');
      foreach ($db->query('SELECT col, COUNT(*) AS n FROM docs GROUP BY col') as $f) if (isset($en[$f['col']])) $en[$f['col']] = (int) $f['n'];
      foreach ($db->query("SELECT k, v FROM meta WHERE k IN ('copia', 'correo_error', 'copia_error')") as $f) $en[$f['k']] = (string) $f['v'];
      if ($ruta === 'contrato') foreach ($db->query("SELECT correo, MAX(en) AS t FROM bitacora WHERE op = 'entrar' GROUP BY correo") as $f) $ingresos[(string) $f['correo']] = (int) $f['t'];
      $en['leido'] = true;
      $db = null;
    } catch (Throwable $x) { /* si no se puede leer, se muestra sin cifras */ }
  }
  $entornos[] = $en;
}
$zona = new DateTimeZone('America/Guayaquil');
$fecha = fn($t) => $t ? (new DateTime('@' . (int) $t))->setTimezone($zona)->format('d/m/Y H:i') : '—';
$dia = fn($s) => preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', (string) $s, $m) ? $m[3] . '/' . $m[2] : '—';
$csrf = $e($_SESSION['csrf'] ?? '');
?><!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Contratos · Panel · AI Lab</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fragment+Mono&family=Poppins:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="panel.css?v=6">
</head>
<body>
<header class="barra">
  <a href="../" class="logo"><img src="../img/logo-ai-lab.png" alt="AI Lab" width="150"></a>
  <div class="barra-der">
    <a href="./" class="boton-sec enlace-btn">Panel</a>
    <span class="quien"><?= $e($usuario) ?></span>
  </div>
</header>

<main class="panel" id="contratos">
  <p class="eti">● Generador de contratos</p>
  <h1 class="tit-pag">Quién puede entrar al generador de contratos</h1>
  <p class="nota nota-grande">Cada persona entra con su correo y un código de 6 dígitos que le llega por correo. No hay registro: solo entran los correos de esta lista.</p>

  <?php if ($aviso): ?>
    <p class="aviso<?= $aviso[0] === 'ok' ? ' aviso-ok' : '' ?>" role="<?= $aviso[0] === 'ok' ? 'status' : 'alert' ?>"><?= $e($aviso[1]) ?></p>
  <?php endif; ?>

  <div class="tarjeta">
    <h3>Autorizar a una persona</h3>
    <form method="post" class="fila-form">
      <label>Nombre <input name="nombre" maxlength="80" autocomplete="off" required></label>
      <label>Correo <input name="correo" type="email" maxlength="120" autocomplete="off" required></label>
      <input type="hidden" name="csrf" value="<?= $csrf ?>">
      <input type="hidden" name="accion" value="agregar">
      <button type="submit" class="boton boton-corto">Autorizar</button>
    </form>
    <p class="nota">Todas las personas autorizadas ven y editan los mismos perfiles y contratos.</p>
  </div>

  <div class="tarjeta">
    <h3>Personas autorizadas <span class="sub"><?= count($lista) ?></span></h3>
    <?php if (!$lista): ?>
      <p class="vacio">Todavía nadie puede entrar. Autorice su propio correo para empezar.</p>
    <?php else: ?>
    <div class="tabla-scroll">
      <table>
        <thead><tr><th>Nombre</th><th>Correo</th><th>Autorizada desde</th><th>Último ingreso</th><th>Acciones</th></tr></thead>
        <tbody>
        <?php foreach ($lista as $p): ?>
          <tr>
            <td><?= $e($p['nombre'] !== '' ? $p['nombre'] : '—') ?></td>
            <td><?= $e($p['correo']) ?></td>
            <td><?= $e($fecha($p['desde'])) ?></td>
            <td><?= $e(isset($ingresos[$p['correo']]) ? $fecha($ingresos[$p['correo']]) : 'Nunca') ?></td>
            <td>
              <div class="acciones">
                <details class="quitar">
                  <summary class="boton-mini">Quitar el acceso</summary>
                  <form method="post"><input type="hidden" name="csrf" value="<?= $csrf ?>"><input type="hidden" name="correo" value="<?= $e($p['correo']) ?>"><input type="hidden" name="accion" value="quitar"><button type="submit" class="boton-mini">Sí, quitar a <?= $e($p['nombre'] !== '' ? $p['nombre'] : $p['correo']) ?></button></form>
                </details>
              </div>
            </td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </div>
    <p class="nota">Al quitar a alguien, deja de entrar de inmediato. Los contratos que guardó no se borran.</p>
    <?php endif; ?>
  </div>

  <?php foreach ($entornos as $en): ?>
  <div class="tarjeta">
    <h3><?= $e($en['titulo']) ?> <span class="sub"><a href="../<?= $e($en['ruta']) ?>/">ailab.pra2media.com/<?= $e($en['ruta']) ?></a></span></h3>
    <div class="kpis">
      <div class="kpi"><span class="kpi-n"><?= (int) $en['contratos'] ?></span><span class="kpi-t">Contratos guardados</span></div>
      <div class="kpi"><span class="kpi-n"><?= (int) $en['perfiles'] ?></span><span class="kpi-t">Roles guardados</span></div>
      <div class="kpi"><span class="kpi-n"><?= $e($dia($en['copia'])) ?></span><span class="kpi-t">Última copia de seguridad</span></div>
    </div>
    <?php if ($en['correo_error']): ?><p class="aviso" role="alert">El último código no se pudo enviar por correo (<?= $e($en['correo_error']) ?>).</p><?php endif; ?>
    <?php if ($en['copia_error']): ?><p class="aviso" role="alert">La última copia de seguridad falló (<?= $e($en['copia_error']) ?>).</p><?php endif; ?>
    <?php if (!$en['leido']): ?><p class="nota">Aún no tiene datos guardados.</p><?php endif; ?>
  </div>
  <?php endforeach; ?>

  <p class="nota">Los contratos se guardan en la carpeta privada del servidor, fuera del sitio público. Cada día que alguien guarda un cambio se hace una copia; se conservan las últimas 14.</p>
</main>
</body>
</html>
