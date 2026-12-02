<?php
/* AI Lab · respuestas de la encuesta "¿Le sirvió?" del correo semanal.
   Anónima: guarda un identificador al azar de la respuesta, la edición y las
   respuestas. El voto inicial (Mucho, Algo o Poco) se guarda al llegar a la
   página; si la persona completa la encuesta, la misma respuesta se actualiza. */
require __DIR__ . '/_base.php';

$d = preparar_post(4000);
limitar('encuesta', 30);

$id = (string) ($d['id'] ?? '');
if (!preg_match('/^[a-z0-9-]{8,40}$/', $id)) responder(400, ['error' => 'bad_request']);
$util = $d['util'] ?? '';
if (!in_array($util, ['mucho', 'algo', 'poco'], true)) responder(400, ['error' => 'bad_request']);

$TEMAS = ['herramientas', 'casos', 'tendencias', 'plantillas', 'datos'];
$fila = [
  'ts' => time(), 'id' => $id,
  'ed' => preg_replace('/[^0-9a-z-]/', '', strtolower(texto($d['ed'] ?? '', 12))),
  'util' => $util,
  'paso' => ($d['paso'] ?? '') === 'completa' ? 'completa' : 'voto',
];
if ($fila['paso'] === 'completa') {
  $nps = $d['nps'] ?? null;
  $fila['nps'] = (is_int($nps) && $nps >= 0 && $nps <= 10) ? $nps : null;
  $fila['temas'] = array_values(array_intersect($TEMAS, is_array($d['temas'] ?? null) ? $d['temas'] : []));
  $fila['com'] = texto($d['com'] ?? '', 600);
}
anexar('encuesta.jsonl', $fila);
responder(200, ['ok' => true]);
