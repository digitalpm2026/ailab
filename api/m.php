<?php
/* AI Lab · medición propia del sitio, sin cookies.
   Recibe tres tipos de eventos desde js/m.js:
   vista (página vista), clic (botón o enlace) y lectura (cuánto se leyó y cuánto tiempo).
   Visitante único: hash del día (IP + navegador + sal diaria que se borra al día siguiente),
   así que no se puede seguir a nadie de un día a otro y la IP no se guarda. */
require __DIR__ . '/_base.php';

$d = preparar_post(3000);
limitar('m', 600);

$tipo = $d['t'] ?? '';
if (!in_array($tipo, ['vista', 'clic', 'lectura'], true)) responder(400, ['error' => 'bad_request']);
$pagina = texto($d['p'] ?? '', 160);
if ($pagina === '' || $pagina[0] !== '/') responder(400, ['error' => 'bad_request']);

// Sal diaria: se crea una por día y se borran las anteriores.
$hoy = gmdate('Y-m-d');
$dir = dir_metricas();
$fsal = "$dir/sal-$hoy.txt";
if (!is_file($fsal)) {
  foreach (glob("$dir/sal-*.txt") ?: [] as $viejo) @unlink($viejo);
  @file_put_contents($fsal, bin2hex(random_bytes(16)), LOCK_EX);
  // Conserva 13 meses de eventos.
  $limite = gmdate('Y-m', strtotime('-13 months'));
  foreach (glob("$dir/eventos-*.jsonl") ?: [] as $f) if (substr(basename($f), 8, 7) < $limite) @unlink($f);
}
$sal = (string) @file_get_contents($fsal);
$visitante = substr(hash('sha256', $sal . '|' . ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . ($_SERVER['HTTP_USER_AGENT'] ?? '')), 0, 16);

$fila = ['ts' => time(), 't' => $tipo, 'p' => $pagina, 'v' => $visitante, 'd' => ($d['d'] ?? '') === 'm' ? 'm' : 'e'];
if ($tipo === 'vista') {
  $fila['ti'] = texto($d['ti'] ?? '', 120);
  $fila['r'] = texto($d['r'] ?? '', 80);
  foreach (['us', 'um', 'uc', 'ux'] as $k) if (!empty($d[$k])) $fila[$k] = texto($d[$k], 80);
} elseif ($tipo === 'clic') {
  $fila['et'] = texto($d['et'] ?? '', 80);
  $fila['h'] = texto($d['h'] ?? '', 160);
  $fila['s'] = texto($d['s'] ?? '', 40);
} else {
  $fila['pr'] = max(0, min(100, (int) ($d['pr'] ?? 0)));
  $fila['sg'] = max(0, min(3600, (int) ($d['sg'] ?? 0)));
}
anexar('eventos-' . gmdate('Y-m') . '.jsonl', $fila);
responder(204);
