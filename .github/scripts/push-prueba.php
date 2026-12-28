<?php
/* Ayudante de las pruebas de los avisos al teléfono de Friday (no se publica en el sitio).
   php push-prueba.php rfc                         → comprueba el cifrado contra el ejemplo del estándar (RFC 8291)
   php push-prueba.php llaves DIR                  → crea las claves de un «teléfono» de prueba; imprime «p256dh auth»
   php push-prueba.php abrir ARCHIVO DIR CLAVE AUD → descifra el último aviso recibido por el servicio simulado,
                                                     revisa la firma y las cabeceras, e imprime el texto (JSON) */
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/../../friday/_servidor.php';

function falla(string $m): void { fwrite(STDERR, "push-prueba: $m\n"); exit(1); }
$limpio = static function (string $s): string { return f_b64u_de(preg_replace('/\s+/', '', $s)); };

switch ($argv[1] ?? '') {
  case 'rfc': {
    $as_pub = $limpio('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
    $c = f_push_cifrar(
      'When I grow up, I want to be a watermelon',
      $limpio('BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'),
      $limpio('BTBZMqHH6r4Tts7J_aSIgg'),
      $limpio('DGv6ra1nlYgDCS1FRnbzlw'),
      f_push_pem_priv($limpio('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'), $as_pub),
      $as_pub
    );
    $esperado = 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml'
              . 'mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT'
              . 'pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN';
    if ($c === null || f_b64u($c) !== $esperado) falla('el cifrado no coincide con el ejemplo del RFC 8291: ' . ($c === null ? 'null' : f_b64u($c)));
    exit(0);
  }

  case 'llaves': {
    $par = f_push_par();
    if (!$par) falla('no se pudo crear la clave');
    file_put_contents($argv[2] . '/ua.pem', $par['pem']);
    file_put_contents($argv[2] . '/ua.pub', $par['pub']);
    $auth = random_bytes(16);
    file_put_contents($argv[2] . '/ua.auth', $auth);
    echo f_b64u($par['pub']) . ' ' . f_b64u($auth) . "\n";
    exit(0);
  }

  case 'abrir': {
    [, , $archivo, $dir, $clave, $aud] = $argv;
    $lineas = array_values(array_filter(array_map('trim', file($archivo))));
    if (!$lineas) falla('el servicio simulado no recibió nada');
    $p = json_decode(end($lineas), true);
    $cab = $p['cabeceras'];
    if (($cab['content-encoding'] ?? '') !== 'aes128gcm' || ($cab['ttl'] ?? '') !== '86400' || ($cab['content-type'] ?? '') !== 'application/octet-stream') falla('cabeceras: ' . json_encode($cab));
    if (!preg_match('/^vapid t=([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+), k=([A-Za-z0-9_-]+)$/', $cab['authorization'] ?? '', $m)) falla('autorización: ' . ($cab['authorization'] ?? ''));
    if ($m[4] !== $clave) falla('la clave pública de la firma no es la de Friday');
    // La firma: r y s seguidos → DER, y se comprueba con la clave pública
    $firma = f_b64u_de($m[3]);
    if (strlen($firma) !== 64) falla('la firma no mide 64 bytes');
    $entero = static function (string $x): string { $x = ltrim($x, "\0"); if ($x === '' || (ord($x[0]) & 0x80)) $x = "\0" . $x; return "\x02" . chr(strlen($x)) . $x; };
    $rs = $entero(substr($firma, 0, 32)) . $entero(substr($firma, 32));
    if (openssl_verify($m[1] . '.' . $m[2], "\x30" . chr(strlen($rs)) . $rs, f_push_pem_pub(f_b64u_de($clave)), OPENSSL_ALGO_SHA256) !== 1) falla('la firma no es válida');
    $datos = json_decode(f_b64u_de($m[2]), true);
    if (json_decode(f_b64u_de($m[1]), true) !== ['typ' => 'JWT', 'alg' => 'ES256']) falla('cabecera de la firma');
    if (($datos['aud'] ?? '') !== $aud || ($datos['exp'] ?? 0) <= time() || $datos['exp'] > time() + 86400 || !preg_match('#^https?://#', $datos['sub'] ?? '')) falla('datos de la firma: ' . json_encode($datos));
    // El cuerpo: sal(16) · tamaño(4) · largo de la clave(1) · clave del servidor(65) · texto cifrado y sello
    $b = base64_decode($p['cuerpo']);
    $sal = substr($b, 0, 16); $as_pub = substr($b, 21, 65); $resto = substr($b, 86);
    if (substr($b, 16, 5) !== pack('N', 4096) . chr(65) || strlen($resto) < 18) falla('formato del cuerpo');
    $ua_pub = file_get_contents($dir . '/ua.pub'); $auth = file_get_contents($dir . '/ua.auth');
    $ecdh = openssl_pkey_derive(openssl_pkey_get_public(f_push_pem_pub($as_pub)), openssl_pkey_get_private(file_get_contents($dir . '/ua.pem')));
    if (!is_string($ecdh)) falla('no se pudo derivar el secreto');
    $ecdh = str_pad($ecdh, 32, "\0", STR_PAD_LEFT);
    $ikm = hash_hmac('sha256', "WebPush: info\0" . $ua_pub . $as_pub . "\x01", hash_hmac('sha256', $ecdh, $auth, true), true);
    $prk = hash_hmac('sha256', $ikm, $sal, true);
    $cek = substr(hash_hmac('sha256', "Content-Encoding: aes128gcm\0\x01", $prk, true), 0, 16);
    $nonce = substr(hash_hmac('sha256', "Content-Encoding: nonce\0\x01", $prk, true), 0, 12);
    $claro = openssl_decrypt(substr($resto, 0, -16), 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, substr($resto, -16));
    if (!is_string($claro) || substr($claro, -1) !== "\x02") falla('no se pudo descifrar');
    echo substr($claro, 0, -1) . "\n";
    exit(0);
  }

  default:
    falla('uso: rfc | llaves DIR | abrir ARCHIVO DIR CLAVE AUD');
}
