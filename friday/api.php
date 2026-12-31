<?php
/* Pra2media Friday · rutas del servidor. Todas responden JSON y solo atienden a la propia página de Friday.
   ?a=yo · codigo · entrar · salir · sync · escribir · cuentas · perfiles · push_clave · push_alta · push_baja · push_prueba
   · kpis · kpis_historial · kpis_cargar · kpis_guardar (solo administradores) */
require __DIR__ . '/_servidor.php';

f_cabeceras();
$a = (string) ($_GET['a'] ?? '');

try {
  switch ($a) {

    /* Quién soy. Sin sesión responde cuenta nula (no un error: es lo normal en la primera visita). */
    case 'yo': {
      f_solo_friday(false);
      $c = f_sesion();
      if (!$c) f_json(200, ['cuenta' => null, 'acceso' => false]);
      f_json(200, ['cuenta' => f_publica($c), 'acceso' => f_acceso($c)]);
    }

    /* Pedir un código de acceso por correo. Responde igual exista o no la cuenta. */
    case 'codigo': {
      f_solo_friday(true);
      $d = f_cuerpo(2000);
      $correo = f_correo($d['correo'] ?? '');
      if ($correo === '') f_json(400, ['error' => 'correo']);
      if (!f_limite('ip-codigo|' . f_ip(), 12, 3600) || !f_limite('codigo|' . $correo, 4, 900)) f_json(429, ['error' => 'espera']);
      $c = f_cuenta_por_correo($correo);
      if ($c) f_enviar_codigo($correo, f_nuevo_codigo($correo));
      else usleep(random_int(250000, 650000));
      f_json(200, ['ok' => true]);
    }

    /* Entrar con correo y código. */
    case 'entrar': {
      f_solo_friday(true);
      $d = f_cuerpo(2000);
      $correo = f_correo($d['correo'] ?? '');
      $codigo = preg_replace('/\D+/', '', (string) ($d['codigo'] ?? ''));
      if ($correo === '' || strlen($codigo) !== 6) f_json(400, ['error' => 'formato']);
      // Pocos intentos por IP y por correo: un código de 6 dígitos no se puede adivinar probando
      if (!f_limite('ip-entrar|' . f_ip(), 30, 3600) || !f_limite('entrar|' . $correo, 10, 3600) || !f_limite('entrar-dia|' . $correo, 30, 86400)) f_json(429, ['error' => 'espera']);
      $c = f_cuenta_por_correo($correo);
      if (!$c || !f_codigo_vale($correo, $codigo)) f_json(401, ['error' => 'codigo']);
      f_limite_borra('entrar|' . $correo); f_limite_borra('entrar-dia|' . $correo); f_limite_borra('codigo|' . $correo);
      f_abrir_sesion($c);
      f_json(200, ['cuenta' => f_publica($c), 'acceso' => f_acceso($c)]);
    }

    case 'salir': {
      f_solo_friday(true);
      // Al cerrar sesión, este dispositivo deja de recibir los avisos de esa cuenta
      $c = f_sesion();
      $d = json_decode((string) file_get_contents('php://input', false, null, 0, 4000), true);
      if ($c && is_array($d) && is_string($d['push'] ?? null) && $d['push'] !== '') f_push_tabla()->prepare('DELETE FROM push WHERE endpoint = ? AND cuenta = ?')->execute([$d['push'], $c['id']]);
      f_cerrar_sesion();
      f_json(200, ['ok' => true]);
    }

    /* Cambios desde la versión ?v= */
    case 'sync': {
      f_solo_friday(false);
      $c = f_sesion();
      if (!$c) f_json(401, ['error' => 'sin_sesion']);
      if (!f_acceso($c)) f_json(403, ['error' => 'sin_acceso']);
      f_json(200, f_delta((int) ($_GET['v'] ?? 0)));
    }

    /* Guardar una tanda de cambios y recibir lo nuevo desde ?v */
    case 'escribir': {
      f_solo_friday(true);
      $c = f_sesion();
      if (!$c) f_json(401, ['error' => 'sin_sesion']);
      if (!f_acceso($c)) f_json(403, ['error' => 'sin_acceso']);
      $raw = file_get_contents('php://input');
      if ($raw === false || strlen($raw) > 4 * 1024 * 1024) f_json(413, ['error' => 'muy_grande']);
      $d = json_decode($raw);   // como objetos: un {} vacío debe seguir siendo {}
      $ops = is_object($d) ? ($d->ops ?? null) : null;
      if (!is_array($ops) || count($ops) > F_OPS_MAX) f_json(400, ['error' => 'formato']);
      $avisos = [];
      $rechazadas = f_escribir($c, $ops, $avisos);
      $r = f_delta((int) ($d->v ?? 0));
      // Lo que no se aceptó vuelve con el valor que tiene el servidor, para que el navegador lo corrija
      if ($rechazadas && !$r['completo']) {
        $ya = [];
        foreach ($r['docs'] as $x) $ya[$x[0] . '/' . $x[1]] = 1;
        foreach ($rechazadas as $x) {
          if (!in_array($x['c'], F_COLS, true) || isset($ya[$x['c'] . '/' . $x['i']])) continue;
          $s = f_db()->prepare('SELECT datos FROM docs WHERE col = ? AND id = ? AND borrado = 0'); $s->execute([$x['c'], $x['i']]);
          $actual = $s->fetchColumn();
          $r['docs'][] = [$x['c'], $x['i'], $actual === false ? null : json_decode((string) $actual)];
          $ya[$x['c'] . '/' . $x['i']] = 1;
        }
      }
      $r['rechazadas'] = $rechazadas;
      // Los avisos nuevos van también al teléfono y por correo. El guardado ya quedó hecho: un fallo aquí no lo deshace.
      if ($avisos) { try { f_avisos_push($c, $avisos); } catch (Throwable $e) { error_log('Friday avisos al teléfono: ' . $e->getMessage()); } }
      if ($avisos) { try { f_avisos_correo($c, $avisos); } catch (Throwable $e) { error_log('Friday avisos: ' . $e->getMessage()); } }
      f_mantenimiento();
      f_json(200, $r);
    }

    /* Buscar cuentas para vincularlas a alguien del equipo (solo administradores). */
    case 'cuentas': {
      f_solo_friday(false);
      $c = f_sesion();
      if (!$c) f_json(401, ['error' => 'sin_sesion']);
      if ((int) $c['admin'] !== 1) f_json(403, ['error' => 'permiso']);
      $q = strtolower(f_texto($_GET['q'] ?? '', 120));
      $like = '%' . strtr($q, ['\\' => '\\\\', '%' => '\\%', '_' => '\\_']) . '%';
      $s = f_db()->prepare("SELECT id, nombre, correo FROM cuentas WHERE lower(nombre) LIKE ? ESCAPE '\\' OR correo LIKE ? ESCAPE '\\' ORDER BY nombre, correo LIMIT 8");
      $s->execute([$like, $like]);
      $hits = [];
      foreach ($s as $f) $hits[] = ['id' => $f['id'], 'name' => $f['nombre'] !== '' ? $f['nombre'] : $f['correo'], 'email' => $f['correo']];
      $correo = f_correo($q);
      f_json(200, ['cuentas' => $hits, 'invitar' => $correo !== '' && !f_cuenta_por_correo($correo) ? $correo : null]);
    }

    /* Historial de eliminados: solo las cuentas administradoras lo ven, recuperan o borran para siempre. */
    case 'papelera': {
      f_solo_friday(false);
      $c = f_sesion();
      if (!$c) f_json(401, ['error' => 'sin_sesion']);
      if ((int) $c['admin'] !== 1) f_json(403, ['error' => 'permiso']);
      f_json(200, ['lotes' => f_papelera_lista(), 'dias' => F_PAPELERA_DIAS]);
    }
    case 'recuperar':
    case 'papelera_borrar': {
      f_solo_friday(true);
      $c = f_sesion();
      if (!$c) f_json(401, ['error' => 'sin_sesion']);
      if ((int) $c['admin'] !== 1) f_json(403, ['error' => 'permiso']);
      $d = f_cuerpo(400);
      $lote = $d['lote'] ?? null;
      if (!is_string($lote) || !preg_match('/^[a-f0-9]{16}$/', $lote)) f_json(400, ['error' => 'formato']);
      if ($a === 'papelera_borrar') f_json(200, ['borrados' => f_papelera_borrar($lote)]);
      $r = f_papelera_recuperar($c, $lote);
      if (!$r['existia']) f_json(404, ['error' => 'no_esta']);
      f_json(200, $r);
    }

    /* Nombre y correo de las cuentas vinculadas. */
    case 'perfiles': {
      f_solo_friday(true);
      $c = f_sesion();
      if (!$c) f_json(401, ['error' => 'sin_sesion']);
      if (!f_acceso($c)) f_json(403, ['error' => 'sin_acceso']);
      $d = f_cuerpo(20000);
      $ids = array_slice(array_values(array_filter((array) ($d['ids'] ?? []), 'is_string')), 0, 200);
      $out = []; $admin = (int) $c['admin'] === 1;   // el correo solo lo ve quien administra
      $s = f_db()->prepare('SELECT id, nombre, correo FROM cuentas WHERE id = ?');
      foreach ($ids as $id) {
        $s->execute([$id]);
        $f = $s->fetch();
        if ($f) $out[$f['id']] = ['name' => $f['nombre'] !== '' ? $f['nombre'] : ($admin ? $f['correo'] : 'Cuenta vinculada'), 'email' => $admin ? $f['correo'] : ''];
      }
      f_json(200, ['perfiles' => $out ?: new stdClass()]);
    }

    /* Avisos al teléfono. La clave pública con la que el navegador se suscribe (null si el servidor no puede enviarlos). */
    case 'push_clave': {
      f_solo_friday(false);
      $c = f_sesion();
      if (!$c) f_json(401, ['error' => 'sin_sesion']);
      if (!f_acceso($c)) f_json(403, ['error' => 'sin_acceso']);
      $k = f_push_claves();
      f_json(200, ['clave' => $k ? $k['pub'] : null]);
    }

    /* Este dispositivo quiere recibir los avisos de la cuenta. */
    case 'push_alta': {
      f_solo_friday(true);
      $c = f_sesion();
      if (!$c) f_json(401, ['error' => 'sin_sesion']);
      if (!f_acceso($c)) f_json(403, ['error' => 'sin_acceso']);
      $d = f_cuerpo(4000);
      if (!f_limite('push-alta|' . $c['id'], 40, 3600)) f_json(429, ['error' => 'espera']);
      if (!f_push_claves()) f_json(503, ['error' => 'sin_push']);
      if (!f_push_alta($c, $d['endpoint'] ?? null, $d['p256dh'] ?? null, $d['auth'] ?? null)) f_json(400, ['error' => 'formato']);
      f_json(200, ['ok' => true]);
    }

    /* Este dispositivo deja de recibirlos. */
    case 'push_baja': {
      f_solo_friday(true);
      $c = f_sesion();
      if (!$c) f_json(401, ['error' => 'sin_sesion']);
      $d = f_cuerpo(4000);
      if (is_string($d['endpoint'] ?? null) && $d['endpoint'] !== '') f_push_tabla()->prepare('DELETE FROM push WHERE endpoint = ?')->execute([$d['endpoint']]);
      f_json(200, ['ok' => true]);
    }

    /* Un aviso de prueba a los dispositivos de quien lo pide. */
    case 'push_prueba': {
      f_solo_friday(true);
      $c = f_sesion();
      if (!$c) f_json(401, ['error' => 'sin_sesion']);
      if (!f_acceso($c)) f_json(403, ['error' => 'sin_acceso']);
      f_cuerpo(200);
      if (!f_limite('push-prueba|' . $c['id'], 8, 3600)) f_json(429, ['error' => 'espera']);
      $k = f_push_claves();
      if (!$k) f_json(503, ['error' => 'sin_push']);
      $n = f_push_a_cuenta($c['id'], ['t' => 'Pra2media Friday', 'b' => 'Así te llegan los avisos de Friday', 'u' => f_origen() . '/friday/', 'g' => 'prueba'], $k, microtime(true) + 8);
      f_json(200, ['enviados' => $n]);
    }

    /* Panel de KPIs: lo leen y lo cambian solo las cuentas administradoras. El permiso se comprueba aquí, en cada lectura y cada escritura. */
    case 'kpis':
    case 'kpis_historial': {
      f_solo_friday(false);
      $c = f_sesion();
      if (!$c) f_json(401, ['error' => 'sin_sesion']);
      if ((int) $c['admin'] !== 1) f_json(403, ['error' => 'permiso']);
      require __DIR__ . '/_kpis.php';
      if ($a === 'kpis') f_json(200, k_todo($c));
      f_json(200, ['historial' => k_historial((string) ($_GET['tipo'] ?? 'metrica'), (string) ($_GET['ref'] ?? ''))]);
    }
    case 'kpis_cargar':
    case 'kpis_guardar': {
      f_solo_friday(true);
      $c = f_sesion();
      if (!$c) f_json(401, ['error' => 'sin_sesion']);
      if ((int) $c['admin'] !== 1) f_json(403, ['error' => 'permiso']);
      require __DIR__ . '/_kpis.php';
      $d = f_cuerpo(K_CUERPO_MAX);
      $r = $a === 'kpis_cargar' ? k_cargar($c, $d) : k_guardar($c, $d);
      f_json($r[0], $r[1]);
    }

    default:
      f_json(404, ['error' => 'ruta']);
  }
} catch (Throwable $e) {
  error_log('Friday: ' . $e->getMessage());
  f_json(500, ['error' => 'servidor']);
}
