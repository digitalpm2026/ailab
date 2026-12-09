<?php
/* AI Lab · panel de administrador · datos de Brevo (solo lectura).
   accion=listas        → listas de contactos de Brevo
   accion=suscriptores  → contactos de una lista y sus totales
   accion=envios        → campañas enviadas con aperturas, clics y bajas
   accion=enlaces       → clics por enlace de una campaña
   accion=sitio         → visitas, páginas, clics y fuentes del sitio (medición propia)
   accion=encuesta      → respuestas de la encuesta "¿Le sirvió?" */
require __DIR__ . '/_nucleo.php';

cabeceras_seguras();
header('Content-Type: application/json; charset=utf-8');
iniciar_sesion();

function salir(int $codigo, array $datos): void {
  http_response_code($codigo);
  echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}
function fallo_brevo(int $codigo, array $datos): void {
  $msg = (string) ($datos['message'] ?? '');
  // Errores propios (not_configured, brevo_unreachable) traen 'error'; los de Brevo traen 'code'
  $error = $datos['error'] ?? ('brevo_' . (preg_replace('/[^a-z_]/', '', strtolower((string) ($datos['code'] ?? ''))) ?: 'error'));
  if ($codigo === 401 && stripos($msg, 'ip') !== false) $error = 'brevo_ip';
  elseif ($codigo === 401) $error = 'brevo_key';
  salir($codigo >= 400 && $codigo < 600 ? $codigo : 502, ['error' => $error, 'detalle' => substr($msg, 0, 200)]);
}

if (!usuario_actual()) salir(401, ['error' => 'no_session']);
if (($_SERVER['HTTP_X_CSRF'] ?? '') !== ($_SESSION['csrf'] ?? '-')) salir(403, ['error' => 'csrf']);
session_write_close();

$accion = $_GET['accion'] ?? '';

if ($accion === 'listas') {
  [$c, $d] = brevo('/contacts/lists', ['limit' => 50, 'offset' => 0, 'sort' => 'desc']);
  if ($c !== 200) fallo_brevo($c, $d);
  $listas = array_map(fn($l) => ['id' => (int) $l['id'], 'nombre' => (string) ($l['name'] ?? '')], $d['lists'] ?? []);
  $pref = (int) (config()['lista_id'] ?? 0);
  if (!$pref) {
    foreach ($listas as $l) if (stripos($l['nombre'], 'ai lab') !== false || stripos($l['nombre'], 'ailab') !== false) { $pref = $l['id']; break; }
  }
  if (!$pref && $listas) $pref = $listas[0]['id'];
  salir(200, ['listas' => $listas, 'predeterminada' => $pref]);
}

if ($accion === 'suscriptores') {
  $lista = (int) ($_GET['lista'] ?? 0);
  if ($lista <= 0) salir(400, ['error' => 'bad_request']);
  $contactos = [];
  for ($pagina = 0; $pagina < 20; $pagina++) {           // hasta 10 000 contactos
    [$c, $d] = brevo("/contacts/lists/$lista/contacts", ['limit' => 500, 'offset' => $pagina * 500, 'sort' => 'desc']);
    if ($c !== 200) fallo_brevo($c, $d);
    $lote = $d['contacts'] ?? [];
    foreach ($lote as $k) {
      $bajaLista = in_array($lista, array_map('intval', $k['listUnsubscribed'] ?? []), true);
      $contactos[] = [
        'email' => (string) ($k['email'] ?? ''),
        'alta' => (string) ($k['createdAt'] ?? ''),
        'baja' => !empty($k['emailBlacklisted']) || $bajaLista,
      ];
    }
    if (count($lote) < 500) break;
  }
  salir(200, ['lista' => $lista, 'contactos' => $contactos, 'actualizado' => gmdate('c')]);
}

if ($accion === 'envios') {
  [$c, $d] = brevo('/emailCampaigns', [
    'status' => 'sent', 'statistics' => 'globalStats', 'limit' => 100, 'offset' => 0,
    'sort' => 'desc', 'excludeHtmlContent' => 'true',
  ]);
  if ($c !== 200) fallo_brevo($c, $d);
  $envios = [];
  foreach ($d['campaigns'] ?? [] as $k) {
    $g = $k['statistics']['globalStats'] ?? [];
    $envios[] = [
      'id' => (int) ($k['id'] ?? 0),
      'nombre' => (string) ($k['name'] ?? ''),
      'asunto' => (string) ($k['subject'] ?? ''),
      'fecha' => (string) ($k['sentDate'] ?? $k['scheduledAt'] ?? $k['modifiedAt'] ?? ''),
      'listas' => array_map('intval', $k['recipients']['lists'] ?? []),
      'enviados' => (int) ($g['sent'] ?? 0),
      'entregados' => (int) ($g['delivered'] ?? 0),
      'aperturas' => (int) ($g['uniqueViews'] ?? 0),
      'apple' => (int) ($g['appleMppOpens'] ?? 0),
      'clics' => (int) ($g['uniqueClicks'] ?? 0),
      'bajas' => (int) ($g['unsubscriptions'] ?? 0),
      'rebotes' => (int) ($g['hardBounces'] ?? 0) + (int) ($g['softBounces'] ?? 0),
      'spam' => (int) ($g['complaints'] ?? 0),
    ];
  }
  salir(200, ['envios' => $envios, 'actualizado' => gmdate('c')]);
}

if ($accion === 'enlaces') {
  $id = (int) ($_GET['campana'] ?? 0);
  if ($id <= 0) salir(400, ['error' => 'bad_request']);
  [$c, $d] = brevo("/emailCampaigns/$id", ['statistics' => 'linksStats']);
  if ($c !== 200) fallo_brevo($c, $d);
  $enlaces = [];
  foreach ($d['statistics']['linksStats'] ?? [] as $url => $v) {
    $n = is_array($v) ? (int) ($v['nbClick'] ?? 0) : (int) $v;
    $enlaces[] = ['url' => (string) $url, 'clics' => $n];
  }
  usort($enlaces, fn($a, $b) => $b['clics'] <=> $a['clics']);
  salir(200, ['enlaces' => $enlaces]);
}

/* ---------- Datos propios (medición del sitio y encuesta) ---------- */
function dir_metricas(): string { return carpeta_privada() . '/metricas'; }
function desde_dias(): int {
  $dias = (int) ($_GET['dias'] ?? 30);
  if (!in_array($dias, [7, 30, 90, 365], true)) $dias = 30;
  return time() - $dias * 86400;
}
function dia_local(int $ts): string { return gmdate('Y-m-d', $ts - 5 * 3600); } // Ecuador, UTC-5
function leer_jsonl(string $archivo, int $desde): iterable {
  if (!is_file($archivo)) return;
  $f = fopen($archivo, 'r');
  while (($l = fgets($f)) !== false) {
    $r = json_decode($l, true);
    if (is_array($r) && ($r['ts'] ?? 0) >= $desde) yield $r;
  }
  fclose($f);
}
function top(array $m, int $n): array { arsort($m); return array_slice($m, 0, $n, true); }

if ($accion === 'sitio') {
  $desde = desde_dias();
  $archivos = [];
  for ($t = $desde; $t <= time() + 31 * 86400; $t += 28 * 86400) $archivos[gmdate('Y-m', $t)] = true;
  $archivos[gmdate('Y-m')] = true;
  $porDia = []; $paginas = []; $clics = []; $fuentes = []; $campanas = []; $disp = ['m' => 0, 'e' => 0];
  $lect = []; $visDia = [];
  foreach (array_keys($archivos) as $mes) {
    foreach (leer_jsonl(dir_metricas() . "/eventos-$mes.jsonl", $desde) as $e) {
      $dia = dia_local($e['ts']); $p = $e['p'] ?? '/'; $v = $e['v'] ?? '';
      if ($e['t'] === 'vista') {
        $porDia[$dia]['vistas'] = ($porDia[$dia]['vistas'] ?? 0) + 1;
        $visDia[$dia][$v] = true;
        $pg = &$paginas[$p];
        $pg['vistas'] = ($pg['vistas'] ?? 0) + 1;
        $pg['vis'][$dia . $v] = true;
        if (!empty($e['ti'])) $pg['titulo'] = $e['ti'];
        unset($pg);
        $fuente = !empty($e['us']) ? strtolower($e['us']) : (!empty($e['r']) ? $e['r'] : 'directo');
        $fuentes[$fuente] = ($fuentes[$fuente] ?? 0) + 1;
        if (!empty($e['uc'])) $campanas[$e['uc']] = ($campanas[$e['uc']] ?? 0) + 1;
        $disp[$e['d'] === 'm' ? 'm' : 'e']++;
      } elseif ($e['t'] === 'clic') {
        $k = ($e['et'] ?? '') . "\x1f" . ($e['h'] ?? '') . "\x1f" . ($e['s'] ?? '');
        $clics[$k]['n'] = ($clics[$k]['n'] ?? 0) + 1;
        $clics[$k]['p'][$p] = ($clics[$k]['p'][$p] ?? 0) + 1;
      } elseif ($e['t'] === 'lectura') {
        $k = $dia . $v . $p;   // una lectura por persona, página y día (la más completa)
        $prev = $lect[$k] ?? ['p' => $p, 'pr' => 0, 'sg' => 0];
        $lect[$k] = ['p' => $p, 'pr' => max($prev['pr'], (int) $e['pr']), 'sg' => max($prev['sg'], (int) $e['sg'])];
      }
    }
  }
  foreach ($lect as $l) {
    $pg = &$paginas[$l['p']];
    $pg['lecturas'] = ($pg['lecturas'] ?? 0) + 1;
    $pg['suma_pr'] = ($pg['suma_pr'] ?? 0) + $l['pr'];
    $pg['suma_sg'] = ($pg['suma_sg'] ?? 0) + min($l['sg'], 1800);
    $pg['completas'] = ($pg['completas'] ?? 0) + ($l['pr'] >= 75 ? 1 : 0);
    unset($pg);
  }
  $listaPag = [];
  foreach ($paginas as $p => $pg) {
    if (empty($pg['vistas'])) continue;
    $n = $pg['lecturas'] ?? 0;
    $listaPag[] = [
      'p' => $p, 'titulo' => $pg['titulo'] ?? $p, 'vistas' => $pg['vistas'], 'visitantes' => count($pg['vis'] ?? []),
      'lectura' => $n ? round($pg['suma_pr'] / $n) : null, 'segundos' => $n ? round($pg['suma_sg'] / $n) : null,
      'completas' => $n ? round($pg['completas'] / $n * 100) : null,
    ];
  }
  usort($listaPag, fn($a, $b) => $b['vistas'] <=> $a['vistas']);
  $listaClics = [];
  foreach ($clics as $k => $c) {
    [$et, $h, $sec] = explode("\x1f", $k);
    arsort($c['p']);
    $listaClics[] = ['etiqueta' => $et, 'destino' => $h, 'seccion' => $sec, 'pagina' => array_key_first($c['p']), 'n' => $c['n']];
  }
  usort($listaClics, fn($a, $b) => $b['n'] <=> $a['n']);
  $dias = [];
  for ($t = $desde; $t <= time(); $t += 86400) {
    $d = dia_local($t);
    $dias[$d] = ['dia' => $d, 'vistas' => $porDia[$d]['vistas'] ?? 0, 'visitantes' => count($visDia[$d] ?? [])];
  }
  $totalVis = 0; foreach ($visDia as $vv) $totalVis += count($vv);
  salir(200, [
    'vistas' => array_sum(array_column($dias, 'vistas')), 'visitantes' => $totalVis,
    'clics' => array_sum(array_column($listaClics, 'n')),
    'dias' => array_values($dias), 'paginas' => array_slice($listaPag, 0, 40),
    'clics_top' => array_slice($listaClics, 0, 30), 'fuentes' => top($fuentes, 12),
    'campanas' => top($campanas, 12), 'dispositivos' => $disp,
  ]);
}

if ($accion === 'encuesta') {
  $desde = desde_dias();
  $resp = [];
  foreach (leer_jsonl(dir_metricas() . '/encuesta.jsonl', $desde) as $r) {
    $prev = $resp[$r['id']] ?? null;
    if ($prev && $prev['paso'] === 'completa' && $r['paso'] !== 'completa') continue;
    $resp[$r['id']] = $r;
  }
  $ed = preg_replace('/[^0-9a-z-]/', '', (string) ($_GET['ed'] ?? ''));
  $ediciones = [];
  foreach ($resp as $r) if (!empty($r['ed'])) $ediciones[$r['ed']] = true;
  if ($ed !== '') $resp = array_filter($resp, fn($r) => ($r['ed'] ?? '') === $ed);
  $util = ['mucho' => 0, 'algo' => 0, 'poco' => 0]; $nps = []; $temas = []; $coms = []; $completas = 0;
  foreach ($resp as $r) {
    $util[$r['util']] = ($util[$r['util']] ?? 0) + 1;
    if ($r['paso'] !== 'completa') continue;
    $completas++;
    if (isset($r['nps']) && $r['nps'] !== null) $nps[] = (int) $r['nps'];
    foreach ($r['temas'] ?? [] as $t) $temas[$t] = ($temas[$t] ?? 0) + 1;
    if (!empty($r['com'])) $coms[] = ['ts' => $r['ts'], 'ed' => $r['ed'] ?? '', 'util' => $r['util'], 'nps' => $r['nps'] ?? null, 'texto' => $r['com']];
  }
  usort($coms, fn($a, $b) => $b['ts'] <=> $a['ts']);
  $prom = count(array_filter($nps, fn($n) => $n >= 9));
  $det = count(array_filter($nps, fn($n) => $n <= 6));
  $dist = array_fill(0, 11, 0); foreach ($nps as $n) $dist[$n]++;
  krsort($ediciones);
  salir(200, [
    'respuestas' => count($resp), 'completas' => $completas, 'util' => $util,
    'nps' => ['n' => count($nps), 'promotores' => $prom, 'pasivos' => count($nps) - $prom - $det, 'detractores' => $det,
              'puntaje' => $nps ? round(($prom - $det) / count($nps) * 100) : null, 'distribucion' => $dist],
    'temas' => top($temas, 10), 'comentarios' => array_slice($coms, 0, 40), 'ediciones' => array_keys($ediciones),
  ]);
}

salir(400, ['error' => 'bad_request']);
