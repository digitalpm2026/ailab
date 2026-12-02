<?php
/* AI Lab · funciones de las rutas públicas de medición y encuesta.
   Los datos se guardan en htdocs/ailab-privado/metricas/, fuera del sitio público.
   No se guardan IP, cookies ni correos. */

const ORIGEN_SITIO = 'https://ailab.pra2media.com';

function dir_metricas(): string {
  $env = getenv('AILAB_PRIVADO_DIR');
  $base = $env ? rtrim($env, '/') : dirname(__DIR__, 2) . '/ailab-privado';
  $dir = $base . '/metricas';
  if (!is_dir($dir)) @mkdir($dir, 0700, true);
  return $dir;
}

function responder(int $codigo, array $datos = []): void {
  http_response_code($codigo);
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode($datos ?: ['ok' => $codigo < 300]);
  exit;
}

function preparar_post(int $maxBytes): array {
  header('Cache-Control: no-store');
  header('X-Content-Type-Options: nosniff');
  header('X-Robots-Tag: noindex');
  if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') responder(405, ['error' => 'method_not_allowed']);
  $origen = $_SERVER['HTTP_ORIGIN'] ?? '';
  $referer = $_SERVER['HTTP_REFERER'] ?? '';
  $permitido = getenv('AILAB_ORIGEN') ?: ORIGEN_SITIO;
  if ($origen !== $permitido && !($origen === '' && strpos($referer, $permitido . '/') === 0)) responder(403, ['error' => 'forbidden']);
  $ua = strtolower($_SERVER['HTTP_USER_AGENT'] ?? '');
  if ($ua === '' || preg_match('/bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp/', $ua)) responder(204);
  $raw = file_get_contents('php://input');
  if ($raw === false || strlen($raw) > $maxBytes) responder(413, ['error' => 'too_large']);
  $d = json_decode($raw, true);
  if (!is_array($d)) responder(400, ['error' => 'bad_request']);
  return $d;
}

/* Límite por IP y hora. La IP solo se usa como hash en la carpeta temporal. */
function limitar(string $clave, int $maxPorHora): void {
  $dir = sys_get_temp_dir() . '/ailab_rl';
  if (!is_dir($dir)) @mkdir($dir, 0700, true);
  $f = $dir . '/' . hash('sha256', $clave . '|' . ($_SERVER['REMOTE_ADDR'] ?? '0')) . '.json';
  $ahora = time();
  $t = is_file($f) ? (json_decode((string) @file_get_contents($f), true) ?: []) : [];
  $t = array_values(array_filter($t, fn($x) => $x > $ahora - 3600));
  if (count($t) >= $maxPorHora) responder(429, ['error' => 'rate_limited']);
  $t[] = $ahora;
  @file_put_contents($f, json_encode($t), LOCK_EX);
}

/* Texto limpio y corto (sin depender de mbstring). */
function texto($v, int $max): string {
  if (!is_string($v) && !is_numeric($v)) return '';
  $s = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $v);
  $s = trim(preg_replace('/\s+/u', ' ', (string) $s));
  if (function_exists('mb_substr')) return mb_substr($s, 0, $max);
  preg_match('/^.{0,' . $max . '}/su', $s, $m);
  return $m[0] ?? substr($s, 0, $max);
}

function anexar(string $archivo, array $fila): void {
  @file_put_contents(dir_metricas() . '/' . $archivo, json_encode($fila, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n", FILE_APPEND | LOCK_EX);
}
