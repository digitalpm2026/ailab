<?php
/* Sonda temporal: comprueba qué permite el hosting para guardar los datos de Friday. Se borra sola con ?m=fin. */
header('Content-Type: application/json'); header('Cache-Control: no-store'); header('X-Robots-Tag: noindex');
$priv = dirname(__DIR__, 2) . '/ailab-privado'; $dir = $priv . '/friday-sonda'; $m = $_GET['m'] ?? 'info'; $o = ['m' => $m];
try {
  if ($m === 'info') {
    $o += ['php' => PHP_VERSION, 'pdo' => class_exists('PDO') ? PDO::getAvailableDrivers() : [], 'sqlite3' => class_exists('SQLite3'),
      'curl' => function_exists('curl_init'), 'privado' => is_dir($priv), 'privado_escribe' => is_writable($priv),
      'max_exec' => ini_get('max_execution_time'), 'mem' => ini_get('memory_limit'), 'random' => function_exists('random_bytes'), 'sodium' => function_exists('sodium_crypto_generichash')];
    if (!is_dir($dir)) $o['mkdir'] = @mkdir($dir, 0700, true);
    $db = new PDO('sqlite:' . $dir . '/p.sqlite'); $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $o['sqlite'] = $db->query('select sqlite_version()')->fetchColumn();
    $o['wal'] = $db->query('PRAGMA journal_mode=WAL')->fetchColumn();
    $db->exec('create table if not exists t(k integer primary key, v text)'); $db->exec("insert into t(v) values('x')");
    $o['filas'] = (int) $db->query('select count(*) from t')->fetchColumn();
    $o['json1'] = $db->query("select json_extract('{\"a\":5}','$.a')")->fetchColumn();
  } elseif ($m === 'a' || $m === 'b') {
    $modo = ($_GET['j'] ?? '') === 'delete' ? 'DELETE' : 'WAL';
    $db = new PDO('sqlite:' . $dir . '/p.sqlite'); $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $o['modo'] = $db->query('PRAGMA journal_mode=' . $modo)->fetchColumn();
    if ($m === 'a') { $db->exec('BEGIN IMMEDIATE'); $db->exec("insert into t(v) values('a')"); sleep(4); $db->exec('COMMIT'); $o['ok'] = true; }
    else { $db->exec('PRAGMA busy_timeout=0'); $t = microtime(true);
      try { $db->exec('BEGIN IMMEDIATE'); $db->exec("insert into t(v) values('b')"); $db->exec('COMMIT'); $o['bloqueo'] = false; }
      catch (Throwable $e) { $o['bloqueo'] = true; $o['err'] = $e->getMessage(); }
      $o['lee'] = (int) $db->query('select count(*) from t')->fetchColumn(); $o['ms'] = round((microtime(true) - $t) * 1000); }
  } elseif ($m === 'fa' || $m === 'fb') {
    $f = fopen($dir . '/candado', 'c');
    if ($m === 'fa') { $o['flock'] = flock($f, LOCK_EX); sleep(4); flock($f, LOCK_UN); }
    else { $o['libre'] = flock($f, LOCK_EX | LOCK_NB); }
  } elseif ($m === 'carga') {
    $db = new PDO('sqlite:' . $dir . '/p.sqlite'); $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION); $db->exec('PRAGMA busy_timeout=5000');
    $t = microtime(true); for ($i = 0; $i < 40; $i++) { $db->exec("insert into t(v) values('" . str_repeat('y', 500) . "')"); } $o['ms40escrituras'] = round((microtime(true) - $t) * 1000);
    $t = microtime(true); $n = count($db->query('select * from t')->fetchAll()); $o['filas'] = $n; $o['msLeer'] = round((microtime(true) - $t) * 1000);
  } elseif ($m === 'fin') {
    foreach (glob($dir . '/*') ?: [] as $x) @unlink($x); @rmdir($dir); $o['borrado'] = !is_dir($dir); $o['yo'] = @unlink(__FILE__);
  }
} catch (Throwable $e) { $o['error'] = $e->getMessage(); }
echo json_encode($o);
