<?php
/* AI Lab · panel de administrador · datos de Brevo (solo lectura).
   accion=listas        → listas de contactos de Brevo
   accion=suscriptores  → contactos de una lista y sus totales
   accion=envios        → campañas enviadas con aperturas, clics y bajas */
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
  $error = $datos['error'] ?? 'brevo_error';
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

salir(400, ['error' => 'bad_request']);
