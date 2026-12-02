<?php
/* Arma htdocs/ailab-privado/admin-config.php a partir de los secretos de GitHub.
   Uso (en GitHub Actions): php config-admin.php <archivo-de-salida>
   ADMIN_USUARIOS: una línea por persona, tal como la entrega
   «htpasswd -nBC 12 nombre» (nombre:$2y$12$…). */
$usuarios = [];
foreach (preg_split('/\R/', trim((string) getenv('ADMIN_USUARIOS'))) as $linea) {
  $linea = trim($linea);
  if ($linea === '' || strpos($linea, ':') === false) continue;
  [$nombre, $hash] = explode(':', $linea, 2);
  $nombre = strtolower(trim($nombre));
  if (!preg_match('/^[a-z0-9._-]{2,40}$/', $nombre) || !preg_match('/^\$2[aby]\$\d\d\$.{53}$/', $hash)) {
    fwrite(STDERR, "Línea de ADMIN_USUARIOS ignorada (formato no válido).\n");
    continue;
  }
  $usuarios[$nombre] = $hash;
}
$config = [
  'brevo_api_key' => trim((string) getenv('BREVO_API_KEY')),
  'usuarios' => $usuarios,
  'lista_id' => ((int) getenv('BREVO_LISTA_ID')) ?: null,
];
file_put_contents($argv[1], "<?php\n// Generado por el despliegue. No editar a mano.\nreturn " . var_export($config, true) . ";\n");
echo 'Panel: ' . count($usuarios) . " usuario(s), clave de Brevo " . ($config['brevo_api_key'] ? 'presente' : 'ausente') . ".\n";
