<?php
/* Pra2media Friday · panel de KPIs (solo cuentas administradoras).

   Las métricas del equipo viven en tablas propias y nunca viajan en la sincronización normal de Friday:
   ninguna otra cuenta las recibe. Este archivo no trae datos; el borrador se carga desde el propio panel.

   - kpi_fichas      una ficha por persona (cargo, área, quién la revisa, a quién del equipo corresponde)
   - kpi_metricas    las métricas, con estado (borrador · por_cambiar · aprobada), versión y revisión
   - kpi_config      metas de la agencia, reglas, glosario… y los ajustes del panel
   - kpi_historial   quién cambió qué, valor anterior, valor nuevo y fecha
   - kpi_versiones   copia de cada métrica tal como se aprobó (los resultados se medirán contra esa versión)
   - kpi_resultados  vacía por ahora: aquí irá lo que se registre en cada periodo */

const K_FREC = ['mensual', 'trimestral', 'anual'];
const K_TIPOS = ['cumplidos_de_total', 'si_o_no', 'suma_de_otra_metrica'];
const K_REG = ['al_cierre', 'cada_semana', 'una_vez_al_mes'];
const K_DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes'];
const K_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const K_SECCIONES = ['metas_de_la_agencia', 'escenarios_economicos', 'plan_por_trimestre', 'niveles', 'reglas', 'glosario', 'ritmo_del_mes'];   // se editan en «Agencia y reglas»
const K_FIJAS = ['estado', 'anio', 'primer_mes_con_puntaje', 'enero', 'puntaje'];   // llegan con la carga y solo se muestran
const K_CUERPO_MAX = 1048576;
const K_RE_FICHA = '/^[A-Z0-9]{2,8}$/';
const K_RE_CODIGO = '/^[A-Z0-9]{2,8}-[MTA][0-9]{2,3}$/';

class KError extends Exception {
  public $http; public $datos;
  public function __construct(int $http, array $datos) { parent::__construct((string) ($datos['error'] ?? 'error')); $this->http = $http; $this->datos = $datos; }
}

function k_db(): PDO {
  static $hecha = false;
  $db = f_db();
  if (!$hecha) {
    $db->exec("CREATE TABLE IF NOT EXISTS kpi_fichas(id TEXT PRIMARY KEY, datos TEXT NOT NULL, orden INTEGER NOT NULL DEFAULT 0, rev INTEGER NOT NULL DEFAULT 1, en INTEGER, por TEXT) WITHOUT ROWID");
    $db->exec("CREATE TABLE IF NOT EXISTS kpi_metricas(codigo TEXT PRIMARY KEY, persona_id TEXT NOT NULL, frecuencia TEXT NOT NULL, orden INTEGER NOT NULL DEFAULT 0, estado TEXT NOT NULL DEFAULT 'borrador', version INTEGER NOT NULL DEFAULT 1, rev INTEGER NOT NULL DEFAULT 1, archivada INTEGER NOT NULL DEFAULT 0, datos TEXT NOT NULL, comentario TEXT, aprobada_por TEXT, aprobada_en INTEGER, creada INTEGER, en INTEGER, por TEXT) WITHOUT ROWID");
    $db->exec("CREATE INDEX IF NOT EXISTS kpi_metricas_persona ON kpi_metricas(persona_id)");
    $db->exec("CREATE TABLE IF NOT EXISTS kpi_config(k TEXT PRIMARY KEY, v TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1, en INTEGER, por TEXT) WITHOUT ROWID");
    $db->exec("CREATE TABLE IF NOT EXISTS kpi_historial(n INTEGER PRIMARY KEY AUTOINCREMENT, tipo TEXT NOT NULL, ref TEXT NOT NULL, campo TEXT NOT NULL, antes TEXT, despues TEXT, version INTEGER, por TEXT, en INTEGER NOT NULL)");
    $db->exec("CREATE INDEX IF NOT EXISTS kpi_historial_ref ON kpi_historial(tipo, ref)");
    $db->exec("CREATE TABLE IF NOT EXISTS kpi_versiones(codigo TEXT NOT NULL, version INTEGER NOT NULL, datos TEXT NOT NULL, aprobada_por TEXT, aprobada_en INTEGER, PRIMARY KEY(codigo, version)) WITHOUT ROWID");
    $db->exec("CREATE TABLE IF NOT EXISTS kpi_resultados(n INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT NOT NULL, version INTEGER NOT NULL, periodo TEXT NOT NULL, cumplidos INTEGER, total INTEGER, exigidos INTEGER, estado TEXT, puntos REAL, por TEXT, en INTEGER, UNIQUE(codigo, periodo))");
    $hecha = true;
  }
  return $db;
}
function k_filas(PDO $db, string $sql, array $args = []): array { $s = $db->prepare($sql); $s->execute($args); $f = $s->fetchAll(); $s->closeCursor(); return $f; }
function k_una(PDO $db, string $sql, array $args = []): ?array { $f = k_filas($db, $sql, $args); return $f ? $f[0] : null; }
function k_json($v): string { return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); }

/* ---------- regla de cálculo ----------
   Exigidos = total × meta_cumplir ÷ meta_de_cada, hacia arriba y con enteros.
   Cumplida si cumplidos ≥ exigidos. Puntos = cumplidos ÷ exigidos × puntos posibles, sin pasar del máximo.
   0 de 0 cuenta como cumplida, con todos sus puntos. Sin registro queda «Pendiente». */
function k_calcular(?int $cumplidos, ?int $total, int $meta_cumplir, int $meta_de_cada, float $puntos): array {
  if ($cumplidos === null || $total === null) return ['exigidos' => null, 'estado' => 'Pendiente', 'puntos' => null];
  $de = max(1, $meta_de_cada);
  $exigidos = intdiv(max(0, $total) * max(0, $meta_cumplir) + $de - 1, $de);
  if ($exigidos <= 0) return ['exigidos' => 0, 'estado' => 'Cumplida', 'puntos' => round($puntos, 2)];
  $ok = $cumplidos >= $exigidos;
  return ['exigidos' => $exigidos, 'estado' => $ok ? 'Cumplida' : 'No cumplida', 'puntos' => round($ok ? $puntos : max(0, $cumplidos) * $puntos / $exigidos, 2)];
}

/* ---------- validación ---------- */
function k_ent($v, int $min, int $max): ?int {
  if (is_int($v)) $n = $v;
  elseif (is_float($v) && floor($v) == $v && abs($v) < 1e9) $n = (int) $v;
  elseif (is_string($v) && preg_match('/^[0-9]{1,7}$/', $v)) $n = (int) $v;
  else return null;
  return $n >= $min && $n <= $max ? $n : null;
}
function k_vencimiento($v): ?array {
  if (!is_array($v)) return null;
  $t = $v['tipo'] ?? '';
  if ($t === 'ultimo_dia_habil_del_mes' || $t === 'ultimo_dia_habil_del_trimestre') return ['tipo' => $t];
  if ($t === 'dia_del_mes') {
    $d = k_ent($v['dia'] ?? null, 1, 31); $m = $v['mes'] ?? '';
    return $d !== null && in_array($m, ['mismo_mes', 'mes_siguiente'], true) ? ['tipo' => $t, 'dia' => $d, 'mes' => $m] : null;
  }
  if ($t === 'cada_semana') { $d = $v['dia'] ?? ''; return in_array($d, K_DIAS, true) ? ['tipo' => $t, 'dia' => $d] : null; }
  if ($t === 'fecha_del_anio' || $t === 'fin_de_pasantia') {
    $o = $t === 'fecha_del_anio' ? $v : ($v['respaldo'] ?? null);
    if (!is_array($o)) return null;
    $d = k_ent($o['dia'] ?? null, 1, 31); $m = k_ent($o['mes_numero'] ?? null, 1, 12);
    if ($d === null || $m === null || !checkdate($m, $d, 2028)) return null;
    return $t === 'fecha_del_anio' ? ['tipo' => $t, 'dia' => $d, 'mes_numero' => $m] : ['tipo' => $t, 'respaldo' => ['dia' => $d, 'mes_numero' => $m]];
  }
  return null;
}
/* El plazo que lee la persona sale siempre de la regla. Solo en «cada semana» puede ser un plazo por entrega («5 días hábiles»). */
function k_vencimiento_texto(array $v, string $propio): string {
  switch ($v['tipo']) {
    case 'ultimo_dia_habil_del_mes': return 'Fin de mes';
    case 'ultimo_dia_habil_del_trimestre': return 'Fin de trimestre';
    case 'dia_del_mes': return 'Día ' . $v['dia'];
    case 'fecha_del_anio': return $v['dia'] . ' de ' . K_MESES[$v['mes_numero'] - 1];
    case 'fin_de_pasantia': return 'Último día de la pasantía o ' . $v['respaldo']['dia'] . ' de ' . K_MESES[$v['respaldo']['mes_numero'] - 1];
  }
  return $propio !== '' ? $propio : 'Cada ' . ($v['dia'] === 'miercoles' ? 'miércoles' : $v['dia']);
}
/* La meta se lee como entregables en números: «4 de 4», «9 de cada 10», «Todos». Nunca como porcentaje. */
function k_meta_texto(int $cumplir, int $de_cada, ?int $total_fijo, string $previo): string {
  if ($total_fijo !== null) return intdiv($total_fijo * $cumplir + $de_cada - 1, $de_cada) . ' de ' . $total_fijo;
  if ($cumplir === $de_cada) return $previo === 'Todas' ? 'Todas' : 'Todos';
  return $cumplir . ' de cada ' . $de_cada;
}
/* Deja una métrica en su forma válida. $m: lo que llega; $base: lo que ya tenía (al editar). Si algo no vale, dice qué campo. */
function k_limpia_metrica(array $m, array $base = []): array {
  $x = $base;
  foreach (['nombre', 'que_debe_cumplir', 'tipo_calculo', 'que_se_cuenta', 'que_forma_el_total', 'meta_cumplir', 'meta_de_cada', 'total_fijo', 'meta_texto', 'puntos', 'se_registra', 'fecha_limite_texto', 'vencimiento', 'codigo_origen', 'revisor_id', 'nota'] as $k) {
    if (array_key_exists($k, $m)) $x[$k] = $m[$k];
  }
  $mal = function (string $campo) { throw new KError(400, ['error' => 'formato', 'campo' => $campo]); };
  $o = [];
  $o['nombre'] = f_texto($x['nombre'] ?? '', 160); if ($o['nombre'] === '') $mal('nombre');
  $o['que_debe_cumplir'] = f_texto($x['que_debe_cumplir'] ?? '', 600);
  $o['tipo_calculo'] = $x['tipo_calculo'] ?? 'cumplidos_de_total'; if (!in_array($o['tipo_calculo'], K_TIPOS, true)) $mal('tipo_calculo');
  $o['que_se_cuenta'] = f_texto($x['que_se_cuenta'] ?? '', 300);
  $t = f_texto($x['que_forma_el_total'] ?? '', 300); $o['que_forma_el_total'] = $t === '' ? null : $t;
  if ($o['tipo_calculo'] === 'si_o_no') { $c = 1; $d = 1; $tf = 1; }
  else {
    $c = k_ent($x['meta_cumplir'] ?? 1, 1, 1000); $d = k_ent($x['meta_de_cada'] ?? 1, 1, 1000);
    if ($c === null) $mal('meta_cumplir');
    if ($d === null || $d < $c) $mal('meta_de_cada');
    $tf = ($x['total_fijo'] ?? null) === null || ($x['total_fijo'] ?? '') === '' ? null : k_ent($x['total_fijo'], 1, 100000);
    if ($tf === null && !(($x['total_fijo'] ?? null) === null || ($x['total_fijo'] ?? '') === '')) $mal('total_fijo');
  }
  $o['meta_cumplir'] = $c; $o['meta_de_cada'] = $d; $o['total_fijo'] = $tf;
  $o['meta_texto'] = k_meta_texto($c, $d, $tf, is_string($x['meta_texto'] ?? null) ? $x['meta_texto'] : '');
  $p = $x['puntos'] ?? 0;
  if (is_string($p) && preg_match('/^[0-9]{1,3}([.,][0-9]{1,2})?$/', $p)) $p = (float) str_replace(',', '.', $p);
  if (!is_int($p) && !is_float($p)) $mal('puntos');
  $p = round((float) $p, 2); if ($p < 0 || $p > 100) $mal('puntos');
  $o['puntos'] = floor($p) == $p ? (int) $p : $p;
  $o['se_registra'] = $x['se_registra'] ?? 'al_cierre'; if (!in_array($o['se_registra'], K_REG, true)) $mal('se_registra');
  $v = k_vencimiento($x['vencimiento'] ?? ['tipo' => 'ultimo_dia_habil_del_mes']); if (!$v) $mal('vencimiento');
  $o['vencimiento'] = $v;
  $o['fecha_limite_texto'] = k_vencimiento_texto($v, f_texto($x['fecha_limite_texto'] ?? '', 80));
  $co = $x['codigo_origen'] ?? null;
  if ($o['tipo_calculo'] !== 'suma_de_otra_metrica') $co = null;
  elseif (!is_string($co) || !preg_match(K_RE_CODIGO, $co)) $mal('codigo_origen');
  $o['codigo_origen'] = $co;
  $r = $x['revisor_id'] ?? null; if ($r === '') $r = null;
  if ($r !== null && (!is_string($r) || !preg_match(K_RE_FICHA, $r))) $mal('revisor_id');
  $o['revisor_id'] = $r;
  $n = f_texto($x['nota'] ?? '', 600); $o['nota'] = $n === '' ? null : $n;
  return $o;
}
function k_limpia_ficha(array $m, array $base = []): array {
  $x = $base;
  foreach (['nombre', 'cargo', 'area', 'objetivo_clave', 'revisor_id', 'miembro'] as $k) if (array_key_exists($k, $m)) $x[$k] = $m[$k];
  $o = [];
  $o['nombre'] = f_texto($x['nombre'] ?? '', 80); if ($o['nombre'] === '') throw new KError(400, ['error' => 'formato', 'campo' => 'nombre']);
  $o['cargo'] = f_texto($x['cargo'] ?? '', 120);
  $o['area'] = f_texto($x['area'] ?? '', 60);
  $o['objetivo_clave'] = f_texto($x['objetivo_clave'] ?? '', 600);
  $r = $x['revisor_id'] ?? null; if ($r === '') $r = null;
  if ($r !== null && (!is_string($r) || !preg_match(K_RE_FICHA, $r))) throw new KError(400, ['error' => 'formato', 'campo' => 'revisor_id']);
  $o['revisor_id'] = $r;
  $mi = $x['miembro'] ?? null; if ($mi === '') $mi = null;
  if ($mi !== null && (!is_string($mi) || !preg_match('/^[A-Za-z0-9_-]{1,64}$/', $mi))) throw new KError(400, ['error' => 'formato', 'campo' => 'miembro']);
  $o['miembro'] = $mi;
  return $o;
}
/* Una sección de «Agencia y reglas»: una lista de frases, o de filas con las mismas columnas. */
function k_limpia_seccion($v): array {
  if (!is_array($v) || count($v) > 60 || ($v && array_keys($v) !== range(0, count($v) - 1))) throw new KError(400, ['error' => 'formato', 'campo' => 'v']);
  $o = [];
  foreach ($v as $f) {
    if (is_string($f)) { $t = f_texto($f, 800); if ($t !== '') $o[] = $t; continue; }
    if (!is_array($f) || !$f || count($f) > 8) throw new KError(400, ['error' => 'formato', 'campo' => 'v']);
    $fila = []; $algo = false;
    foreach ($f as $k => $x) {
      $k = f_texto((string) $k, 80); if ($k === '' || (!is_string($x) && !is_int($x) && !is_float($x))) throw new KError(400, ['error' => 'formato', 'campo' => 'v']);
      $fila[$k] = f_texto($x, 800); if ($fila[$k] !== '') $algo = true;
    }
    if ($algo) $o[] = $fila;
  }
  return $o;
}

/* ---------- lectura ---------- */
function k_nombre(?string $cuenta): string {
  static $ya = [];
  if ($cuenta === null || $cuenta === '') return '';
  if (!isset($ya[$cuenta])) { $c = f_cuenta_por_id($cuenta); $ya[$cuenta] = $c ? ($c['nombre'] !== '' ? $c['nombre'] : 'Una cuenta administradora') : 'Una cuenta que ya no existe'; }
  return $ya[$cuenta];
}
function k_fila_metrica(array $f): array {
  $d = json_decode((string) $f['datos'], true) ?: [];
  return ['codigo' => $f['codigo'], 'persona_id' => $f['persona_id'], 'frecuencia' => $f['frecuencia'], 'orden' => (int) $f['orden'], 'estado' => $f['estado'], 'version' => (int) $f['version'],
    'rev' => (int) $f['rev'], 'archivada' => (int) $f['archivada'] === 1, 'comentario' => $f['comentario'], 'aprobada_por' => $f['aprobada_por'] !== null ? k_nombre($f['aprobada_por']) : null,
    'aprobada_en' => $f['aprobada_en'] !== null ? (int) $f['aprobada_en'] : null] + $d;
}
function k_fila_ficha(array $f): array {
  $d = json_decode((string) $f['datos'], true) ?: [];
  return ['id' => $f['id'], 'orden' => (int) $f['orden'], 'rev' => (int) $f['rev']] + $d;
}
function k_metrica(PDO $db, $codigo): array {
  $f = is_string($codigo) && preg_match(K_RE_CODIGO, $codigo) ? k_una($db, 'SELECT * FROM kpi_metricas WHERE codigo = ?', [$codigo]) : null;
  if (!$f) throw new KError(404, ['error' => 'no_esta']);
  return $f;
}
function k_ficha(PDO $db, $id): array {
  $f = is_string($id) && preg_match(K_RE_FICHA, $id) ? k_una($db, 'SELECT * FROM kpi_fichas WHERE id = ?', [$id]) : null;
  if (!$f) throw new KError(404, ['error' => 'no_esta']);
  return $f;
}
function k_ajustes(PDO $db): array {
  $f = k_una($db, "SELECT v, rev FROM kpi_config WHERE k = 'ajustes'");
  $v = $f ? (json_decode((string) $f['v'], true) ?: []) : [];
  return ['aprobar_propias' => !empty($v['aprobar_propias']), 'vista_publicada' => !empty($v['vista_publicada']), 'rev' => $f ? (int) $f['rev'] : 0];
}
/* Las fichas que corresponden a la cuenta que pregunta: nadie aprueba sus propias métricas. */
function k_propias(PDO $db, array $cuenta): array {
  $mios = array_column(k_filas($db, "SELECT id FROM docs WHERE col = 'team' AND borrado = 0 AND json_extract(datos, '$.uid') = ?", [$cuenta['id']]), 'id');
  if (!$mios) return [];
  $out = [];
  foreach (k_filas($db, 'SELECT id, datos FROM kpi_fichas') as $f) { $d = json_decode((string) $f['datos'], true) ?: []; if (in_array($d['miembro'] ?? null, $mios, true)) $out[] = $f['id']; }
  return $out;
}
function k_todo(array $cuenta): array {
  $db = k_db();
  $fichas = array_map('k_fila_ficha', k_filas($db, 'SELECT * FROM kpi_fichas ORDER BY orden, id'));
  $metricas = array_map('k_fila_metrica', k_filas($db, 'SELECT * FROM kpi_metricas ORDER BY persona_id, orden, codigo'));
  $config = [];
  foreach (k_filas($db, "SELECT k, v, rev FROM kpi_config WHERE k <> 'ajustes'") as $f) $config[$f['k']] = ['v' => json_decode((string) $f['v'], true), 'rev' => (int) $f['rev']];
  return ['cargado' => count($fichas) > 0, 'fichas' => $fichas, 'metricas' => $metricas, 'config' => (object) $config, 'ajustes' => k_ajustes($db), 'propias' => k_propias($db, $cuenta)];
}
function k_historial(string $tipo, string $ref): array {
  if (!in_array($tipo, ['metrica', 'ficha', 'config'], true) || !preg_match('/^[A-Za-z0-9_-]{1,40}$/', $ref)) return [];
  $out = [];
  foreach (k_filas(k_db(), 'SELECT campo, antes, despues, version, por, en FROM kpi_historial WHERE tipo = ? AND ref = ? ORDER BY n DESC LIMIT 200', [$tipo, $ref]) as $f) {
    $out[] = ['campo' => $f['campo'], 'antes' => $f['antes'] === null ? null : json_decode((string) $f['antes'], true), 'despues' => $f['despues'] === null ? null : json_decode((string) $f['despues'], true),
      'version' => $f['version'] !== null ? (int) $f['version'] : null, 'por' => k_nombre($f['por']), 'en' => (int) $f['en']];
  }
  return $out;
}

/* ---------- escritura ---------- */
function k_hist(PDO $db, string $tipo, string $ref, string $campo, $antes, $despues, ?int $version, array $cuenta, int $en): void {
  $db->prepare('INSERT INTO kpi_historial(tipo, ref, campo, antes, despues, version, por, en) VALUES(?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute([$tipo, $ref, $campo, $antes === null ? null : k_json($antes), $despues === null ? null : k_json($despues), $version, $cuenta['id'], $en]);
}
function k_rev($d, array $f, array $actual): void {
  if (k_ent($d['rev'] ?? null, 0, 100000000) !== (int) $f['rev']) throw new KError(409, ['error' => 'conflicto', 'actual' => $actual]);
}
function k_siguiente_orden(PDO $db, string $persona, string $frec): int {
  $f = k_una($db, 'SELECT COALESCE(MAX(orden), 0) + 1 AS n FROM kpi_metricas WHERE persona_id = ? AND frecuencia = ?', [$persona, $frec]);
  return (int) $f['n'];
}
function k_codigo_nuevo(PDO $db, string $persona, string $frec): string {
  $pre = $persona . '-' . ['mensual' => 'M', 'trimestral' => 'T', 'anual' => 'A'][$frec]; $n = 0;
  foreach (k_filas($db, 'SELECT codigo FROM kpi_metricas WHERE codigo LIKE ?', [$pre . '%']) as $f) $n = max($n, (int) substr($f['codigo'], strlen($pre)));
  do { $n++; $c = $pre . str_pad((string) $n, 2, '0', STR_PAD_LEFT); } while (k_una($db, 'SELECT 1 AS x FROM kpi_metricas WHERE codigo = ?', [$c]));
  if ($n > 999) throw new KError(400, ['error' => 'lleno']);
  return $c;
}
function k_suma_mensual(PDO $db, string $persona): float {
  $s = 0.0;
  foreach (k_filas($db, "SELECT datos FROM kpi_metricas WHERE persona_id = ? AND frecuencia = 'mensual' AND archivada = 0", [$persona]) as $f) { $d = json_decode((string) $f['datos'], true) ?: []; $s += (float) ($d['puntos'] ?? 0); }
  return round($s, 2);
}
function k_referencias(PDO $db, array $datos): void {
  if ($datos['revisor_id'] !== null && !k_una($db, 'SELECT 1 AS x FROM kpi_fichas WHERE id = ?', [$datos['revisor_id']])) throw new KError(400, ['error' => 'formato', 'campo' => 'revisor_id']);
  if ($datos['codigo_origen'] !== null && !k_una($db, 'SELECT 1 AS x FROM kpi_metricas WHERE codigo = ?', [$datos['codigo_origen']])) throw new KError(400, ['error' => 'formato', 'campo' => 'codigo_origen']);
}
function k_aprobar(PDO $db, array $f, array $cuenta, int $en): void {
  $db->prepare("UPDATE kpi_metricas SET estado = 'aprobada', comentario = NULL, aprobada_por = ?, aprobada_en = ?, rev = rev + 1, en = ?, por = ? WHERE codigo = ?")->execute([$cuenta['id'], $en, $en, $cuenta['id'], $f['codigo']]);
  $foto = ['persona_id' => $f['persona_id'], 'frecuencia' => $f['frecuencia']] + (json_decode((string) $f['datos'], true) ?: []);
  $db->prepare('INSERT OR REPLACE INTO kpi_versiones(codigo, version, datos, aprobada_por, aprobada_en) VALUES(?, ?, ?, ?, ?)')->execute([$f['codigo'], (int) $f['version'], k_json($foto), $cuenta['id'], $en]);
  k_hist($db, 'metrica', $f['codigo'], 'estado', $f['estado'], 'aprobada', (int) $f['version'], $cuenta, $en);
}
function k_no_propia(PDO $db, array $cuenta, string $persona): void {
  if (!k_ajustes($db)['aprobar_propias'] && in_array($persona, k_propias($db, $cuenta), true)) throw new KError(403, ['error' => 'propia']);
}

function k_op(PDO $db, array $cuenta, array $d): array {
  $op = $d['op'] ?? ''; $en = time();
  $sale = function (array $codigos) use ($db) { $o = []; foreach ($codigos as $c) $o[] = k_fila_metrica(k_metrica($db, $c)); return ['metricas' => $o]; };

  if ($op === 'editar') {
    $f = k_metrica($db, $d['codigo'] ?? null); $fila = k_fila_metrica($f);
    k_rev($d, $f, $fila);
    if ($f['estado'] === 'aprobada') throw new KError(409, ['error' => 'bloqueada']);
    $c = is_array($d['cambios'] ?? null) ? $d['cambios'] : [];
    $antes = json_decode((string) $f['datos'], true) ?: [];
    $datos = k_limpia_metrica($c, $antes);
    k_referencias($db, $datos);
    $persona = $f['persona_id']; $frec = $f['frecuencia']; $arch = (int) $f['archivada']; $orden = (int) $f['orden'];
    if (array_key_exists('persona_id', $c)) $persona = k_ficha($db, $c['persona_id'])['id'];
    if (array_key_exists('frecuencia', $c)) { if (!in_array($c['frecuencia'], K_FREC, true)) throw new KError(400, ['error' => 'formato', 'campo' => 'frecuencia']); $frec = $c['frecuencia']; }
    if (array_key_exists('archivada', $c)) $arch = $c['archivada'] ? 1 : 0;
    if ($persona !== $f['persona_id'] || $frec !== $f['frecuencia']) $orden = k_siguiente_orden($db, $persona, $frec);
    $n = 0; $ver = (int) $f['version'];
    foreach ($datos as $k => $v) if (k_json($v) !== k_json($antes[$k] ?? null)) { k_hist($db, 'metrica', $f['codigo'], $k, $antes[$k] ?? null, $v, $ver, $cuenta, $en); $n++; }
    if ($persona !== $f['persona_id']) { k_hist($db, 'metrica', $f['codigo'], 'persona_id', $f['persona_id'], $persona, $ver, $cuenta, $en); $n++; }
    if ($frec !== $f['frecuencia']) { k_hist($db, 'metrica', $f['codigo'], 'frecuencia', $f['frecuencia'], $frec, $ver, $cuenta, $en); $n++; }
    if ($arch !== (int) $f['archivada']) { k_hist($db, 'metrica', $f['codigo'], 'archivada', (int) $f['archivada'] === 1, $arch === 1, $ver, $cuenta, $en); $n++; }
    if ($n) $db->prepare('UPDATE kpi_metricas SET persona_id = ?, frecuencia = ?, orden = ?, archivada = ?, datos = ?, rev = rev + 1, en = ?, por = ? WHERE codigo = ?')->execute([$persona, $frec, $orden, $arch, k_json($datos), $en, $cuenta['id'], $f['codigo']]);
    return $sale([$f['codigo']]);
  }

  if ($op === 'nueva' || $op === 'duplicar') {
    if ($op === 'nueva') {
      $persona = k_ficha($db, $d['persona_id'] ?? null)['id']; $frec = $d['frecuencia'] ?? '';
      if (!in_array($frec, K_FREC, true)) throw new KError(400, ['error' => 'formato', 'campo' => 'frecuencia']);
      $datos = k_limpia_metrica(is_array($d['datos'] ?? null) ? $d['datos'] : []);
    } else {
      $f = k_metrica($db, $d['codigo'] ?? null); $persona = $f['persona_id']; $frec = $f['frecuencia'];
      $datos = json_decode((string) $f['datos'], true) ?: [];
      $datos = k_limpia_metrica(['nombre' => f_texto($datos['nombre'] . ' (copia)', 160)], $datos);
    }
    k_referencias($db, $datos);
    $codigo = k_codigo_nuevo($db, $persona, $frec);
    $db->prepare("INSERT INTO kpi_metricas(codigo, persona_id, frecuencia, orden, estado, version, rev, archivada, datos, creada, en, por) VALUES(?, ?, ?, ?, 'borrador', 1, 1, 0, ?, ?, ?, ?)")
      ->execute([$codigo, $persona, $frec, k_siguiente_orden($db, $persona, $frec), k_json($datos), $en, $en, $cuenta['id']]);
    k_hist($db, 'metrica', $codigo, 'creada', null, $op === 'duplicar' ? 'Copia de ' . $d['codigo'] : $datos['nombre'], 1, $cuenta, $en);
    return $sale([$codigo]);
  }

  if ($op === 'orden') {
    $persona = k_ficha($db, $d['persona_id'] ?? null)['id']; $frec = $d['frecuencia'] ?? ''; $cs = $d['codigos'] ?? null;
    if (!in_array($frec, K_FREC, true) || !is_array($cs) || count($cs) > 200) throw new KError(400, ['error' => 'formato', 'campo' => 'codigos']);
    $pon = $db->prepare('UPDATE kpi_metricas SET orden = ? WHERE codigo = ? AND persona_id = ? AND frecuencia = ?'); $i = 0;
    foreach ($cs as $c) { if (!is_string($c) || !preg_match(K_RE_CODIGO, $c)) throw new KError(400, ['error' => 'formato', 'campo' => 'codigos']); $pon->execute([++$i, $c, $persona, $frec]); }
    return ['metricas' => array_map('k_fila_metrica', k_filas($db, 'SELECT * FROM kpi_metricas WHERE persona_id = ? AND frecuencia = ? ORDER BY orden, codigo', [$persona, $frec]))];
  }

  if ($op === 'estado') {
    $f = k_metrica($db, $d['codigo'] ?? null); $fila = k_fila_metrica($f); $a = $d['a'] ?? '';
    k_rev($d, $f, $fila);
    if ($a === 'aprobar') {
      if ((int) $f['archivada'] === 1) throw new KError(409, ['error' => 'archivada']);
      if ($f['estado'] === 'aprobada') throw new KError(409, ['error' => 'estado']);
      k_no_propia($db, $cuenta, $f['persona_id']);
      k_aprobar($db, $f, $cuenta, $en);
    } elseif ($a === 'cambiar') {
      if ($f['estado'] === 'aprobada') throw new KError(409, ['error' => 'bloqueada']);
      $com = f_texto($d['comentario'] ?? '', 600);
      if (strlen($com) < 3) throw new KError(400, ['error' => 'comentario']);
      $db->prepare("UPDATE kpi_metricas SET estado = 'por_cambiar', comentario = ?, rev = rev + 1, en = ?, por = ? WHERE codigo = ?")->execute([$com, $en, $cuenta['id'], $f['codigo']]);
      k_hist($db, 'metrica', $f['codigo'], 'estado', $f['estado'], 'por_cambiar', (int) $f['version'], $cuenta, $en);
      k_hist($db, 'metrica', $f['codigo'], 'comentario', $f['comentario'], $com, (int) $f['version'], $cuenta, $en);
    } elseif ($a === 'reabrir') {
      if ($f['estado'] !== 'aprobada') throw new KError(409, ['error' => 'estado']);
      $db->prepare("UPDATE kpi_metricas SET estado = 'borrador', version = version + 1, aprobada_por = NULL, aprobada_en = NULL, rev = rev + 1, en = ?, por = ? WHERE codigo = ?")->execute([$en, $cuenta['id'], $f['codigo']]);
      k_hist($db, 'metrica', $f['codigo'], 'estado', 'aprobada', 'borrador', (int) $f['version'] + 1, $cuenta, $en);
    } else throw new KError(400, ['error' => 'formato', 'campo' => 'a']);
    return $sale([$f['codigo']]);
  }

  if ($op === 'aprobar_persona') {
    $persona = k_ficha($db, $d['persona_id'] ?? null)['id'];
    k_no_propia($db, $cuenta, $persona);
    $suma = k_suma_mensual($db, $persona);
    if (abs($suma - 100) > 0.001) throw new KError(400, ['error' => 'suma', 'suma' => $suma]);
    $cs = [];
    foreach (k_filas($db, "SELECT * FROM kpi_metricas WHERE persona_id = ? AND archivada = 0 AND estado <> 'aprobada'", [$persona]) as $f) { k_aprobar($db, $f, $cuenta, $en); $cs[] = $f['codigo']; }
    return $sale($cs);
  }

  if ($op === 'ficha') {
    $f = k_ficha($db, $d['id'] ?? null); $fila = k_fila_ficha($f);
    k_rev($d, $f, $fila);
    $antes = json_decode((string) $f['datos'], true) ?: [];
    $datos = k_limpia_ficha(is_array($d['cambios'] ?? null) ? $d['cambios'] : [], $antes);
    if ($datos['revisor_id'] !== null) k_ficha($db, $datos['revisor_id']);
    if ($datos['miembro'] !== null && $datos['miembro'] !== ($antes['miembro'] ?? null)) {
      if (!k_una($db, "SELECT 1 AS x FROM docs WHERE col = 'team' AND borrado = 0 AND id = ?", [$datos['miembro']])) throw new KError(400, ['error' => 'formato', 'campo' => 'miembro']);
      foreach (k_filas($db, 'SELECT id, datos FROM kpi_fichas WHERE id <> ?', [$f['id']]) as $o) { $od = json_decode((string) $o['datos'], true) ?: []; if (($od['miembro'] ?? null) === $datos['miembro']) throw new KError(409, ['error' => 'ocupada', 'ficha' => $o['id']]); }
    }
    $n = 0;
    foreach ($datos as $k => $v) if (k_json($v) !== k_json($antes[$k] ?? null)) { k_hist($db, 'ficha', $f['id'], $k, $antes[$k] ?? null, $v, null, $cuenta, $en); $n++; }
    if ($n) $db->prepare('UPDATE kpi_fichas SET datos = ?, rev = rev + 1, en = ?, por = ? WHERE id = ?')->execute([k_json($datos), $en, $cuenta['id'], $f['id']]);
    return ['fichas' => [k_fila_ficha(k_ficha($db, $f['id']))], 'propias' => k_propias($db, $cuenta)];
  }

  if ($op === 'config') {
    $k = $d['k'] ?? '';
    if ($k === 'ajustes') {
      $a = k_ajustes($db);
      if (k_ent($d['rev'] ?? null, 0, 100000000) !== $a['rev']) throw new KError(409, ['error' => 'conflicto', 'actual' => $a]);
      $v = is_array($d['v'] ?? null) ? $d['v'] : [];
      $nuevo = ['aprobar_propias' => !empty($v['aprobar_propias']), 'vista_publicada' => $a['vista_publicada']];
      if ($nuevo['aprobar_propias'] !== $a['aprobar_propias']) k_hist($db, 'config', 'ajustes', 'aprobar_propias', $a['aprobar_propias'], $nuevo['aprobar_propias'], null, $cuenta, $en);
      $db->prepare('INSERT INTO kpi_config(k, v, rev, en, por) VALUES(?, ?, 1, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, rev = rev + 1, en = excluded.en, por = excluded.por')->execute(['ajustes', k_json($nuevo), $en, $cuenta['id']]);
      return ['ajustes' => k_ajustes($db)];
    }
    if (!in_array($k, K_SECCIONES, true)) throw new KError(400, ['error' => 'formato', 'campo' => 'k']);
    $f = k_una($db, 'SELECT v, rev FROM kpi_config WHERE k = ?', [$k]);
    $antes = $f ? json_decode((string) $f['v'], true) : null; $rev = $f ? (int) $f['rev'] : 0;
    if (k_ent($d['rev'] ?? null, 0, 100000000) !== $rev) throw new KError(409, ['error' => 'conflicto', 'actual' => ['v' => $antes, 'rev' => $rev]]);
    $v = k_limpia_seccion($d['v'] ?? null);
    if (k_json($v) !== k_json($antes)) {
      k_hist($db, 'config', $k, $k, $antes, $v, null, $cuenta, $en);
      $db->prepare('INSERT INTO kpi_config(k, v, rev, en, por) VALUES(?, ?, 1, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, rev = rev + 1, en = excluded.en, por = excluded.por')->execute([$k, k_json($v), $en, $cuenta['id']]);
      $rev++;
    }
    return ['config' => [$k => ['v' => $v, 'rev' => $rev]]];
  }

  throw new KError(400, ['error' => 'formato', 'campo' => 'op']);
}
function k_guardar(array $cuenta, array $d): array {
  $db = k_db();
  $db->exec('BEGIN IMMEDIATE');
  try { $r = k_op($db, $cuenta, $d); $db->exec('COMMIT'); return [200, $r]; }
  catch (KError $e) { $db->exec('ROLLBACK'); return [$e->http, $e->datos]; }
  catch (Throwable $e) { $db->exec('ROLLBACK'); throw $e; }
}

/* ---------- carga inicial ----------
   Recibe las fichas, las métricas y la configuración del borrador. Usa el código como identificador:
   repetirla no duplica nada ni pisa lo que alguien ya editó (lo que existe, se deja como está). */
function k_llano(string $s): string {
  $s = strtr($s, ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n', 'Á' => 'a', 'É' => 'e', 'Í' => 'i', 'Ó' => 'o', 'Ú' => 'u', 'Ü' => 'u', 'Ñ' => 'n']);
  return trim((string) preg_replace('/[^a-z0-9]+/', ' ', strtolower($s)));
}
/* Liga cada ficha con alguien del equipo solo cuando no hay duda: mismo nombre, o un nombre contenido en el otro, y sin más candidatos. */
function k_vincular(array $fichas, array $equipo): array {
  $cand = []; $inv = [];
  foreach ($fichas as $fid => $fn) {
    $a = array_filter(explode(' ', k_llano($fn)));
    foreach ($equipo as $tid => $tn) {
      $b = array_filter(explode(' ', k_llano($tn)));
      if (!$a || !$b) continue;
      $corto = count($a) <= count($b) ? $a : $b; $largo = count($a) <= count($b) ? $b : $a;
      if (!array_diff($corto, $largo)) { $cand[$fid][] = $tid; $inv[$tid][] = $fid; }
    }
  }
  $out = [];
  foreach ($cand as $fid => $ts) if (count($ts) === 1 && count($inv[$ts[0]]) === 1) $out[$fid] = $ts[0];
  return $out;
}
function k_cargar(array $cuenta, array $d): array {
  $db = k_db();
  $ps = $d['personas'] ?? null; $ms = $d['metricas'] ?? null; $cf = $d['configuracion'] ?? null;
  if (!is_array($ps) || !is_array($ms) || !is_array($cf) || !$ps || count($ps) > 80 || count($ms) > 1500) return [400, ['error' => 'formato', 'campo' => 'archivos']];
  $db->exec('BEGIN IMMEDIATE');
  try {
    $en = time(); $nf = 0; $nm = 0; $nc = 0;
    $ya = array_column(k_filas($db, 'SELECT id FROM kpi_fichas'), 'id');
    $ocupados = [];
    foreach (k_filas($db, 'SELECT datos FROM kpi_fichas') as $f) { $x = json_decode((string) $f['datos'], true) ?: []; if (!empty($x['miembro'])) $ocupados[] = $x['miembro']; }
    $equipo = [];
    foreach (k_filas($db, "SELECT id, json_extract(datos, '$.name') AS n FROM docs WHERE col = 'team' AND borrado = 0") as $t) if (is_string($t['n']) && !in_array($t['id'], $ocupados, true)) $equipo[$t['id']] = $t['n'];
    $nuevas = [];
    foreach ($ps as $p) { if (is_array($p) && is_string($p['id'] ?? null) && !in_array($p['id'], $ya, true) && is_string($p['nombre'] ?? null)) $nuevas[$p['id']] = $p['nombre']; }
    $liga = k_vincular($nuevas, $equipo);
    $pon = $db->prepare('INSERT OR IGNORE INTO kpi_fichas(id, datos, orden, rev, en, por) VALUES(?, ?, ?, 1, ?, ?)'); $i = 0;
    foreach ($ps as $p) {
      $i++;
      if (!is_array($p) || !is_string($p['id'] ?? null) || !preg_match(K_RE_FICHA, $p['id'])) throw new KError(400, ['error' => 'formato', 'campo' => 'personas', 'en' => $i]);
      $datos = k_limpia_ficha(['nombre' => $p['nombre'] ?? '', 'cargo' => $p['cargo'] ?? '', 'area' => $p['area'] ?? '', 'objetivo_clave' => $p['objetivo_clave'] ?? '', 'revisor_id' => $p['revisor_id'] ?? null, 'miembro' => $liga[$p['id']] ?? null]);
      $pon->execute([$p['id'], k_json($datos), $i, $en, $cuenta['id']]); $nf += $pon->rowCount();
    }
    $fichas = array_column(k_filas($db, 'SELECT id FROM kpi_fichas'), 'id');
    $pon = $db->prepare("INSERT OR IGNORE INTO kpi_metricas(codigo, persona_id, frecuencia, orden, estado, version, rev, archivada, datos, creada, en, por) VALUES(?, ?, ?, ?, 'borrador', 1, 1, 0, ?, ?, ?, ?)"); $i = 0;
    foreach ($ms as $m) {
      $i++;
      $cod = is_array($m) ? ($m['codigo'] ?? null) : null;
      if (!is_string($cod) || !preg_match(K_RE_CODIGO, $cod)) throw new KError(400, ['error' => 'formato', 'campo' => 'codigo', 'en' => $i]);
      if (!in_array($m['persona_id'] ?? null, $fichas, true)) throw new KError(400, ['error' => 'formato', 'campo' => 'persona_id', 'en' => $cod]);
      if (!in_array($m['frecuencia'] ?? null, K_FREC, true)) throw new KError(400, ['error' => 'formato', 'campo' => 'frecuencia', 'en' => $cod]);
      try { $datos = k_limpia_metrica($m); } catch (KError $e) { throw new KError(400, $e->datos + ['en' => $cod]); }
      $pon->execute([$cod, $m['persona_id'], $m['frecuencia'], k_ent($m['orden'] ?? null, 0, 9999) ?? $i, k_json($datos), $en, $en, $cuenta['id']]); $nm += $pon->rowCount();
    }
    $pon = $db->prepare('INSERT OR IGNORE INTO kpi_config(k, v, rev, en, por) VALUES(?, ?, 1, ?, ?)');
    foreach (K_SECCIONES as $k) if (array_key_exists($k, $cf)) { $pon->execute([$k, k_json(k_limpia_seccion($cf[$k])), $en, $cuenta['id']]); $nc += $pon->rowCount(); }
    foreach (K_FIJAS as $k) if (array_key_exists($k, $cf)) { $v = k_json($cf[$k]); if (strlen($v) <= 4000) { $pon->execute([$k, $v, $en, $cuenta['id']]); $nc += $pon->rowCount(); } }
    $pon->execute(['ajustes', k_json(['aprobar_propias' => false, 'vista_publicada' => false]), $en, $cuenta['id']]);
    if ($nf || $nm || $nc) k_hist($db, 'config', 'carga', 'carga', null, ['fichas' => $nf, 'metricas' => $nm, 'secciones' => $nc], null, $cuenta, $en);
    $tf = (int) k_una($db, 'SELECT COUNT(*) AS n FROM kpi_fichas')['n']; $tm = (int) k_una($db, 'SELECT COUNT(*) AS n FROM kpi_metricas')['n'];
    $db->exec('COMMIT');
    return [200, ['fichas' => ['nuevas' => $nf, 'total' => $tf], 'metricas' => ['nuevas' => $nm, 'total' => $tm], 'secciones' => $nc]];
  } catch (KError $e) { $db->exec('ROLLBACK'); return [$e->http, $e->datos]; }
  catch (Throwable $e) { $db->exec('ROLLBACK'); throw $e; }
}
