<?php
/* AI Lab · panel: cuentas de Pra2media Friday (quién puede entrar a /friday). */
require __DIR__ . '/_nucleo.php';
require dirname(__DIR__) . '/friday/_servidor.php';

cabeceras_seguras();
header("Content-Security-Policy: default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
iniciar_sesion();

$usuario = usuario_actual();
if (!$usuario) { header('Location: ./', true, 303); exit; }

$e = fn($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
$db = f_db();
$administradores = fn() => (int) $db->query('SELECT COUNT(*) FROM cuentas WHERE admin = 1')->fetchColumn();
$anotar = function (string $op, string $id) use ($db, $usuario) {
  $db->prepare('INSERT INTO bitacora(en, cuenta, op, col, id) VALUES(?, ?, ?, ?, ?)')->execute([time(), 'panel:' . $usuario, $op, '', $id]);
};

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
  $aviso = ['error', 'La página estuvo abierta mucho tiempo. Intente de nuevo.'];
  if (hash_equals($_SESSION['csrf'] ?? '', (string) ($_POST['csrf'] ?? ''))) {
    $accion = (string) ($_POST['accion'] ?? '');
    $c = f_cuenta_por_id((string) ($_POST['id'] ?? ''));
    $aviso = ['error', 'No se encontró esa cuenta.'];
    if ($accion === 'crear') {
      $correo = f_correo($_POST['correo'] ?? '');
      $nombre = f_texto($_POST['nombre'] ?? '', 80);
      if ($correo === '') $aviso = ['error', 'Escriba un correo válido.'];
      elseif (f_cuenta_por_correo($correo)) $aviso = ['error', 'Ya existe una cuenta con ese correo.'];
      else {
        $n = f_crear_cuenta($correo, $nombre, isset($_POST['admin']));
        $anotar('cuenta-crear', $n['id']);
        $aviso = ['ok', 'Cuenta creada. Ya puede entrar a Friday con ' . $correo . '.'];
      }
    } elseif ($c && $accion === 'codigo') {
      f_limite_borra('codigo|' . $c['correo']); f_limite_borra('entrar|' . $c['correo']); f_limite_borra('entrar-dia|' . $c['correo']);
      $codigo = f_nuevo_codigo($c['correo'], 30);
      $anotar('cuenta-codigo', $c['id']);
      $aviso = ['codigo', 'Código para ' . $c['correo'] . ' (vence en 30 minutos y sirve una sola vez):', substr($codigo, 0, 3) . ' ' . substr($codigo, 3)];
    } elseif ($c && $accion === 'admin') {
      $valor = ($_POST['valor'] ?? '') === '1' ? 1 : 0;
      if (!$valor && (int) $c['admin'] === 1 && $administradores() <= 1) $aviso = ['error', 'Debe quedar al menos un administrador.'];
      else {
        $db->prepare('UPDATE cuentas SET admin = ? WHERE id = ?')->execute([$valor, $c['id']]);
        $anotar($valor ? 'cuenta-admin' : 'cuenta-sin-admin', $c['id']);
        $aviso = ['ok', $c['correo'] . ($valor ? ' ahora administra Friday.' : ' ya no administra Friday.')];
      }
    } elseif ($c && $accion === 'sesiones') {
      $db->prepare('DELETE FROM sesiones WHERE cuenta = ?')->execute([$c['id']]);
      $anotar('cuenta-sesiones', $c['id']);
      $aviso = ['ok', 'Se cerraron las sesiones de ' . $c['correo'] . '. Tendrá que entrar de nuevo con un código.'];
    } elseif ($c && $accion === 'eliminar') {
      if ((int) $c['admin'] === 1 && $administradores() <= 1) $aviso = ['error', 'Debe quedar al menos un administrador.'];
      else {
        f_borrar_cuenta($c['id']);
        $anotar('cuenta-eliminar', $c['id']);
        $aviso = ['ok', 'Se eliminó la cuenta ' . $c['correo'] . '. Sus tareas en Friday no se borran.'];
      }
    }
  }
  $_SESSION['friday_aviso'] = $aviso;
  header('Location: friday.php', true, 303);
  exit;
}

$aviso = $_SESSION['friday_aviso'] ?? null;
unset($_SESSION['friday_aviso']);

$equipo = [];
foreach ($db->query("SELECT json_extract(datos, '$.uid') AS u, json_extract(datos, '$.name') AS n FROM docs WHERE col = 'team' AND borrado = 0") as $f) {
  if (is_string($f['u'])) $equipo[$f['u']] = (string) $f['n'];
}
$cuentas = $db->query('SELECT * FROM cuentas ORDER BY admin DESC, nombre, correo')->fetchAll();
$cuantos = [];
foreach ($db->query('SELECT col, COUNT(*) AS n FROM docs WHERE borrado = 0 GROUP BY col') as $f) $cuantos[$f['col']] = (int) $f['n'];
$zona = new DateTimeZone('America/Guayaquil');
$fecha = fn($t) => $t ? (new DateTime('@' . (int) $t))->setTimezone($zona)->format('d/m/Y H:i') : 'Nunca';
$copia = (string) f_meta('copia', '');
$correo_error = f_meta('correo_error');
$copia_error = f_meta('copia_error');
$aviso_error = f_meta('aviso_error');
$push_error = f_meta('push_error');
$push_n = (int) f_push_tabla()->query('SELECT COUNT(*) FROM push')->fetchColumn();
$csrf = $e($_SESSION['csrf'] ?? '');
?><!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Friday · Panel · AI Lab</title>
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

<main class="panel" id="friday">
  <p class="eti">● Pra2media Friday</p>
  <h1 class="tit-pag">Quién puede entrar a Friday</h1>
  <p class="nota nota-grande">Cada persona entra en <a href="../friday/">ailab.pra2media.com/friday</a> con su correo y un código de 6 dígitos que le llega por correo. Solo entran las cuentas de esta lista.</p>

  <?php if ($aviso && $aviso[0] === 'codigo'): ?>
    <div class="aviso aviso-ok" role="status"><?= $e($aviso[1]) ?> <span class="codigo"><?= $e($aviso[2]) ?></span></div>
  <?php elseif ($aviso): ?>
    <p class="aviso<?= $aviso[0] === 'ok' ? ' aviso-ok' : '' ?>" role="<?= $aviso[0] === 'ok' ? 'status' : 'alert' ?>"><?= $e($aviso[1]) ?></p>
  <?php endif; ?>

  <?php if (!$cuentas): ?>
  <div class="tarjeta">
    <h3>Para empezar</h3>
    <ol class="pasos">
      <li>Cree aquí abajo su propia cuenta y marque «Administra Friday».</li>
      <li>Entre a Friday con ese correo.</li>
      <li>En «Equipo», agregue a cada persona y escriba su correo para darle acceso.</li>
    </ol>
  </div>
  <?php endif; ?>

  <div class="tarjeta">
    <h3>Agregar una cuenta</h3>
    <form method="post" class="fila-form">
      <label>Nombre <input name="nombre" maxlength="80" autocomplete="off" required></label>
      <label>Correo <input name="correo" type="email" maxlength="120" autocomplete="off" required></label>
      <label class="check"><input type="checkbox" name="admin"<?= $cuentas ? '' : ' checked' ?>> Administra Friday</label>
      <input type="hidden" name="csrf" value="<?= $csrf ?>">
      <input type="hidden" name="accion" value="crear">
      <button type="submit" class="boton boton-corto">Agregar</button>
    </form>
    <p class="nota">Quien administra ve y edita todo, y puede dar acceso a otras personas desde «Equipo» dentro de Friday. Las demás cuentas entran cuando un administrador las vincula a alguien del equipo.</p>
  </div>

  <div class="tarjeta">
    <h3>Cuentas <span class="sub"><?= count($cuentas) ?></span></h3>
    <?php if (!$cuentas): ?>
      <p class="vacio">Todavía no hay cuentas.</p>
    <?php else: ?>
    <div class="tabla-scroll">
      <table>
        <thead><tr><th>Nombre</th><th>Correo</th><th>Tipo</th><th>En el equipo como</th><th>Último ingreso</th><th>Acciones</th></tr></thead>
        <tbody>
        <?php foreach ($cuentas as $c): $es_admin = (int) $c['admin'] === 1; $vinc = $equipo[$c['id']] ?? null; ?>
          <tr>
            <td><?= $e($c['nombre'] !== '' ? $c['nombre'] : '—') ?></td>
            <td><?= $e($c['correo']) ?></td>
            <td><span class="estado-tag <?= $es_admin ? 'activo' : 'baja' ?>"><?= $es_admin ? 'Administra' : 'Equipo' ?></span></td>
            <td><?= $vinc !== null ? $e($vinc) : ($es_admin ? '<span class="sub">Sin vincular</span>' : '<span class="sub">Sin vincular: aún no puede entrar</span>') ?></td>
            <td><?= $e($fecha($c['ultima'])) ?></td>
            <td>
              <div class="acciones">
                <form method="post"><input type="hidden" name="csrf" value="<?= $csrf ?>"><input type="hidden" name="id" value="<?= $e($c['id']) ?>"><input type="hidden" name="accion" value="codigo"><button type="submit" class="boton-mini">Dar un código</button></form>
                <form method="post"><input type="hidden" name="csrf" value="<?= $csrf ?>"><input type="hidden" name="id" value="<?= $e($c['id']) ?>"><input type="hidden" name="accion" value="admin"><input type="hidden" name="valor" value="<?= $es_admin ? '0' : '1' ?>"><button type="submit" class="boton-mini"><?= $es_admin ? 'Quitar administración' : 'Hacer administrador' ?></button></form>
                <form method="post"><input type="hidden" name="csrf" value="<?= $csrf ?>"><input type="hidden" name="id" value="<?= $e($c['id']) ?>"><input type="hidden" name="accion" value="sesiones"><button type="submit" class="boton-mini">Cerrar sus sesiones</button></form>
                <details class="quitar">
                  <summary class="boton-mini">Eliminar</summary>
                  <form method="post"><input type="hidden" name="csrf" value="<?= $csrf ?>"><input type="hidden" name="id" value="<?= $e($c['id']) ?>"><input type="hidden" name="accion" value="eliminar"><button type="submit" class="boton-mini">Sí, eliminar la cuenta</button></form>
                </details>
              </div>
            </td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </div>
    <p class="nota">«Dar un código» sirve cuando a alguien no le llega el correo: muestra aquí un código para que usted se lo pase.</p>
    <?php endif; ?>
  </div>

  <div class="tarjeta">
    <h3>Estado</h3>
    <div class="kpis">
      <div class="kpi"><span class="kpi-n"><?= (int) ($cuantos['cards'] ?? 0) ?></span><span class="kpi-t">Tareas guardadas</span></div>
      <div class="kpi"><span class="kpi-n"><?= (int) ($cuantos['team'] ?? 0) ?></span><span class="kpi-t">Personas en el equipo</span></div>
      <div class="kpi"><span class="kpi-n"><?= (int) ($cuantos['clients'] ?? 0) ?></span><span class="kpi-t">Clientes</span></div>
      <div class="kpi"><span class="kpi-n"><?= $copia !== '' ? $e(substr($copia, 6, 2) . '/' . substr($copia, 4, 2)) : '—' ?></span><span class="kpi-t">Última copia de seguridad</span></div>
    </div>
    <?php if ($correo_error): ?><p class="aviso" role="alert">El último código no se pudo enviar por correo (<?= $e($correo_error) ?>). Mientras tanto use «Dar un código».</p><?php endif; ?>
    <?php if ($aviso_error): ?><p class="aviso" role="alert">El último aviso no se pudo enviar por correo (<?= $e($aviso_error) ?>). El aviso sí quedó en la campana de Friday.</p><?php endif; ?>
    <?php if ($push_error): ?><p class="aviso" role="alert">El último aviso al teléfono no se pudo entregar (<?= $e($push_error) ?>). El aviso sí quedó en la campana de Friday.</p><?php endif; ?>
    <?php if ($copia_error): ?><p class="aviso" role="alert">La última copia de seguridad falló (<?= $e($copia_error) ?>).</p><?php endif; ?>
    <p class="nota">Avisos al teléfono: <?= $push_n === 1 ? '1 dispositivo los tiene activados' : $push_n . ' dispositivos los tienen activados' ?>. Cada persona los enciende en la campana de Friday.</p>
    <p class="nota">Los datos de Friday se guardan en la carpeta privada del servidor, fuera del sitio público. Cada día que alguien trabaja se guarda una copia; se conservan las últimas <?= F_COPIAS ?>.</p>
  </div>
</main>
</body>
</html>
