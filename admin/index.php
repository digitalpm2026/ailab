<?php
/* AI Lab · panel de administrador (acceso con usuario y contraseña). */
require __DIR__ . '/_nucleo.php';

cabeceras_seguras();
header("Content-Security-Policy: default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
iniciar_sesion();

$error = '';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
  $csrf_ok = hash_equals($_SESSION['csrf'] ?? '', (string) ($_POST['csrf'] ?? ''));
  $accion = $_POST['accion'] ?? '';
  if ($accion === 'salir' && $csrf_ok) {
    $_SESSION = [];
    session_regenerate_id(true);
    header('Location: ./', true, 303);
    exit;
  }
  if ($accion === 'entrar') {
    if (!$csrf_ok) $error = 'La página estuvo abierta mucho tiempo. Intente de nuevo.';
    elseif (bloqueado()) $error = 'Demasiados intentos. Espere 15 minutos e intente de nuevo.';
    elseif (!config()['usuarios']) $error = 'El panel todavía no tiene usuarios configurados.';
    elseif (intentar_login((string) ($_POST['usuario'] ?? ''), (string) ($_POST['clave'] ?? ''))) {
      header('Location: ./', true, 303);
      exit;
    } else $error = 'Usuario o contraseña incorrectos.';
  }
}

$usuario = usuario_actual();
$e = fn($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
?><!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Panel · AI Lab</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fragment+Mono&family=Poppins:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="panel.css?v=2">
</head>
<body>
<?php if (!$usuario): ?>
<main class="login">
  <img src="../img/logo-ai-lab.png" alt="PRA2MEDIA Group | AI Lab" width="200">
  <form method="post" class="tarjeta" autocomplete="on">
    <p class="eti">● Panel de administrador</p>
    <h1>Ingresar</h1>
    <?php if ($error): ?><p class="aviso" role="alert"><?= $e($error) ?></p><?php endif; ?>
    <label>Usuario<input name="usuario" autocomplete="username" required autofocus value="<?= $e($_POST['usuario'] ?? '') ?>"></label>
    <label>Contraseña<input name="clave" type="password" autocomplete="current-password" required></label>
    <input type="hidden" name="csrf" value="<?= $e($_SESSION['csrf']) ?>">
    <input type="hidden" name="accion" value="entrar">
    <button type="submit" class="boton">Entrar</button>
  </form>
</main>
<?php else: ?>
<header class="barra">
  <a href="../" class="logo"><img src="../img/logo-ai-lab.png" alt="AI Lab" width="150"></a>
  <div class="barra-der">
    <span class="quien"><?= $e($usuario) ?></span>
    <form method="post">
      <input type="hidden" name="csrf" value="<?= $e($_SESSION['csrf']) ?>">
      <input type="hidden" name="accion" value="salir">
      <button type="submit" class="boton-sec">Salir</button>
    </form>
  </div>
</header>

<main class="panel" id="panel" data-csrf="<?= $e($_SESSION['csrf']) ?>">
  <div class="filtros">
    <label>Lista de Brevo <select id="lista" disabled><option>Cargando…</option></select></label>
    <button type="button" id="actualizar" class="boton-sec">Actualizar</button>
    <span id="estado" class="estado" role="status" aria-live="polite"></span>
  </div>

  <p id="error" class="aviso" role="alert" hidden></p>

  <section aria-labelledby="t-sus">
    <h2 id="t-sus">Suscriptores</h2>
    <div class="kpis">
      <div class="kpi"><span class="kpi-n" id="k-activos">–</span><span class="kpi-t">Suscriptores activos</span></div>
      <div class="kpi"><span class="kpi-n" id="k-7">–</span><span class="kpi-t">Nuevos en 7 días</span></div>
      <div class="kpi"><span class="kpi-n" id="k-30">–</span><span class="kpi-t">Nuevos en 30 días</span></div>
      <div class="kpi"><span class="kpi-n" id="k-bajas">–</span><span class="kpi-t">Bajas</span></div>
    </div>

    <div class="tarjeta">
      <h3>Altas por semana <span class="sub">últimas 12 semanas</span></h3>
      <div id="grafico" class="grafico" role="img" aria-label="Altas por semana"></div>
      <div id="tooltip" class="tooltip" hidden></div>
    </div>

    <div class="tarjeta">
      <div class="tabla-cab">
        <h3>Lista de suscriptores <span class="sub" id="cuenta"></span></h3>
        <div class="tabla-acc">
          <input type="search" id="buscar" placeholder="Buscar correo" aria-label="Buscar correo">
          <select id="filtro" aria-label="Mostrar">
            <option value="activos">Activos</option>
            <option value="bajas">Bajas</option>
            <option value="todos">Todos</option>
          </select>
          <button type="button" id="exportar" class="boton-sec">Exportar CSV</button>
        </div>
      </div>
      <div class="tabla-scroll alta">
        <table>
          <thead><tr><th>Correo</th><th>Fecha de alta</th><th>Estado</th></tr></thead>
          <tbody id="t-contactos"></tbody>
        </table>
      </div>
      <button type="button" id="mas" class="boton-sec mas" hidden>Ver más</button>
    </div>
  </section>

  <section aria-labelledby="t-env">
    <h2 id="t-env">Envíos</h2>
    <div class="tarjeta">
      <div class="tabla-cab">
        <h3>Campañas enviadas <span class="sub" id="cuenta-env"></span></h3>
        <label class="check"><input type="checkbox" id="todas"> Incluir campañas de otras listas</label>
      </div>
      <div class="tabla-scroll">
        <table class="num">
          <thead><tr><th>Edición</th><th>Fecha</th><th>Entregados</th><th>Aperturas</th><th>Clics</th><th>Bajas</th><th>Rebotes</th></tr></thead>
          <tbody id="t-envios"></tbody>
        </table>
      </div>
      <p class="nota">Las aperturas incluyen las automáticas de Apple Mail, que abre los correos sin que la persona los lea. Los clics son la medida más confiable. Brevo entrega estadísticas de los últimos 6 meses.</p>
    </div>
  </section>
</main>
<script src="panel.js?v=1"></script>
<?php endif; ?>
</body>
</html>
