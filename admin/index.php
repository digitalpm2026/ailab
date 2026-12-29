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
<link rel="stylesheet" href="panel.css?v=6">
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
    <a href="friday.php" class="boton-sec enlace-btn">Friday</a>
    <a href="contratos.php" class="boton-sec enlace-btn">Contratos</a>
    <span class="quien"><?= $e($usuario) ?></span>
    <form method="post">
      <input type="hidden" name="csrf" value="<?= $e($_SESSION['csrf']) ?>">
      <input type="hidden" name="accion" value="salir">
      <button type="submit" class="boton-sec">Salir</button>
    </form>
  </div>
</header>

<main class="panel" id="panel" data-csrf="<?= $e($_SESSION['csrf']) ?>">
  <nav class="pestanas" role="tablist" aria-label="Secciones del panel">
    <button type="button" role="tab" data-tab="sus" aria-selected="true">Suscriptores</button>
    <button type="button" role="tab" data-tab="env" aria-selected="false">Envíos</button>
    <button type="button" role="tab" data-tab="enc" aria-selected="false">Encuesta</button>
    <button type="button" role="tab" data-tab="sitio" aria-selected="false">Sitio web</button>
  </nav>

  <div class="filtros">
    <label id="f-lista">Lista de Brevo <select id="lista" disabled><option>Cargando…</option></select></label>
    <label id="f-periodo" hidden>Periodo
      <select id="periodo">
        <option value="7">Últimos 7 días</option>
        <option value="30" selected>Últimos 30 días</option>
        <option value="90">Últimos 90 días</option>
        <option value="365">Último año</option>
      </select>
    </label>
    <button type="button" id="actualizar" class="boton-sec">Actualizar</button>
    <span id="estado" class="estado" role="status" aria-live="polite"></span>
  </div>

  <p id="error" class="aviso" role="alert" hidden></p>

  <section data-panel="sus" aria-labelledby="t-sus">
    <h2 id="t-sus">Suscriptores</h2>
    <div class="kpis">
      <div class="kpi"><span class="kpi-n" id="k-activos">–</span><span class="kpi-t">Suscriptores activos</span></div>
      <div class="kpi"><span class="kpi-n" id="k-7">–</span><span class="kpi-t">Nuevos en 7 días</span></div>
      <div class="kpi"><span class="kpi-n" id="k-30">–</span><span class="kpi-t">Nuevos en 30 días</span></div>
      <div class="kpi"><span class="kpi-n" id="k-bajas">–</span><span class="kpi-t">Bajas</span></div>
    </div>

    <div class="tarjeta">
      <h3>Altas por semana <span class="sub">últimas 12 semanas</span></h3>
      <div id="g-altas" class="grafico" role="img" aria-label="Altas por semana"></div>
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

  <section data-panel="env" aria-labelledby="t-env" hidden>
    <h2 id="t-env">Envíos</h2>
    <div class="tarjeta">
      <div class="tabla-cab">
        <h3>Campañas enviadas <span class="sub" id="cuenta-env"></span></h3>
        <label class="check"><input type="checkbox" id="todas"> Incluir campañas de otras listas</label>
      </div>
      <div class="tabla-scroll">
        <table class="num">
          <thead><tr><th>Edición</th><th>Fecha</th><th>Entregados</th><th>Aperturas</th><th>Clics</th><th>Bajas</th><th>Rebotes</th><th><span class="sr">Detalle</span></th></tr></thead>
          <tbody id="t-envios"></tbody>
        </table>
      </div>
      <p class="nota">«Ver clics» muestra en qué enlace del correo hicieron clic. Las aperturas incluyen las automáticas de Apple Mail, que abre los correos sin que la persona los lea; los clics son la medida más confiable. Brevo entrega estadísticas de los últimos 6 meses.</p>
    </div>
  </section>

  <section data-panel="enc" aria-labelledby="t-enc" hidden>
    <div class="tit-fila">
      <h2 id="t-enc">Encuesta «¿Le sirvió?»</h2>
      <label>Edición <select id="f-ed"><option value="">Todas</option></select></label>
    </div>
    <div class="kpis">
      <div class="kpi"><span class="kpi-n" id="e-resp">–</span><span class="kpi-t">Votos recibidos</span></div>
      <div class="kpi"><span class="kpi-n" id="e-mucho">–</span><span class="kpi-t">Dicen que les sirvió mucho</span></div>
      <div class="kpi"><span class="kpi-n" id="e-nps">–</span><span class="kpi-t" id="e-nps-t">Puntaje de recomendación (NPS)</span></div>
      <div class="kpi"><span class="kpi-n" id="e-comp">–</span><span class="kpi-t">Completaron las 3 preguntas</span></div>
    </div>
    <div class="dos">
      <div class="tarjeta">
        <h3>¿Le sirvió?</h3>
        <div id="h-util" class="hbarras"></div>
      </div>
      <div class="tarjeta">
        <h3>Temas que piden</h3>
        <div id="h-temas" class="hbarras"></div>
      </div>
    </div>
    <div class="tarjeta">
      <h3>Del 0 al 10, ¿nos recomendaría? <span class="sub" id="nps-resumen"></span></h3>
      <div id="g-nps" class="grafico bajo" role="img" aria-label="Respuestas del 0 al 10"></div>
      <p class="nota">El NPS resta el porcentaje de quienes ponen 0 a 6 (detractores) al de quienes ponen 9 o 10 (promotores). Va de −100 a 100: sobre 0 es bueno y sobre 50 es excelente.</p>
    </div>
    <div class="tarjeta">
      <h3>Comentarios <span class="sub" id="cuenta-com"></span></h3>
      <ul id="l-com" class="comentarios"></ul>
    </div>
    <div class="tarjeta">
      <h3>Enlaces para los botones del correo</h3>
      <p class="nota" style="margin-top:6px">Pegue cada enlace en su botón de la plantilla de Brevo. Cambie el número de edición cada semana.</p>
      <label class="ed-num">Edición n.º <input type="number" id="ed-num" min="1" max="999" value="1"></label>
      <div id="l-enlaces" class="enlaces"></div>
    </div>
  </section>

  <section data-panel="sitio" aria-labelledby="t-sitio" hidden>
    <h2 id="t-sitio">Sitio web</h2>
    <div class="kpis">
      <div class="kpi"><span class="kpi-n" id="s-vistas">–</span><span class="kpi-t">Páginas vistas</span></div>
      <div class="kpi"><span class="kpi-n" id="s-vis">–</span><span class="kpi-t">Visitantes (por día)</span></div>
      <div class="kpi"><span class="kpi-n" id="s-clics">–</span><span class="kpi-t">Clics en botones y enlaces</span></div>
      <div class="kpi"><span class="kpi-n" id="s-movil">–</span><span class="kpi-t">Visitas desde el celular</span></div>
    </div>
    <div class="tarjeta">
      <h3>Visitas por día</h3>
      <div id="g-dias" class="grafico" role="img" aria-label="Páginas vistas por día"></div>
    </div>
    <div class="tarjeta">
      <div class="tabla-cab">
        <h3>Lo más visto</h3>
        <select id="f-pag" aria-label="Mostrar">
          <option value="art">Artículos</option>
          <option value="todas">Todas las páginas</option>
        </select>
      </div>
      <div class="tabla-scroll">
        <table class="num">
          <thead><tr><th>Página</th><th>Vistas</th><th>Visitantes</th><th>Leen en promedio</th><th>Llegan al final</th><th>Tiempo medio</th></tr></thead>
          <tbody id="t-paginas"></tbody>
        </table>
      </div>
      <p class="nota">«Leen en promedio» es qué parte de la página bajan en promedio. «Llegan al final» cuenta a quienes pasan del 75 %.</p>
    </div>
    <div class="tarjeta">
      <h3>Dónde hacen más clic</h3>
      <div class="tabla-scroll">
        <table class="num">
          <thead><tr><th>Botón o enlace</th><th>Lleva a</th><th>Dónde está</th><th>Clics</th></tr></thead>
          <tbody id="t-clics"></tbody>
        </table>
      </div>
    </div>
    <div class="dos">
      <div class="tarjeta">
        <h3>De dónde llegan</h3>
        <div id="h-fuentes" class="hbarras"></div>
      </div>
      <div class="tarjeta">
        <h3>Campañas que traen visitas <span class="sub">utm_campaign</span></h3>
        <div id="h-campanas" class="hbarras"></div>
      </div>
    </div>
    <p class="nota">Medición propia, sin cookies ni Google Analytics: no se guardan IP ni datos personales. Un visitante se cuenta una vez por día.</p>
  </section>
</main>
<script src="panel.js?v=4"></script>
<?php endif; ?>
</body>
</html>
