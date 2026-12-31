#!/usr/bin/env bash
# Prueba el servidor de Pra2media Friday (cuentas, permisos y sincronización) con PHP y un Brevo simulado.
set -euo pipefail
RAIZ=$(pwd); TMP=$(mktemp -d); PRIV="$TMP/privado"; mkdir -p "$PRIV"; CORREOS="$TMP/correos.jsonl"; : > "$CORREOS"; PUSHES="$TMP/pushes.jsonl"; : > "$PUSHES"
HASH=$(php -r 'echo password_hash("clave-correcta", PASSWORD_BCRYPT);')
ADMIN_USUARIOS="prueba:$HASH" BREVO_API_KEY="clave-de-prueba" php .github/scripts/config-admin.php "$PRIV/admin-config.php"
python3 .github/scripts/brevo-simulado.py 8903 "$CORREOS" "$PUSHES" & SIM=$!
AILAB_ORIGEN="http://127.0.0.1:8902" AILAB_PRIVADO_DIR="$PRIV" BREVO_BASE="http://127.0.0.1:8903/v3" FRIDAY_PUSH_PRUEBA="http://127.0.0.1:8903/push/" php -d opcache.enable=0 -d opcache.enable_cli=0 -S 127.0.0.1:8902 -t "$RAIZ" >"$TMP/php.log" 2>&1 & SRV=$!
trap 'kill $SIM $SRV 2>/dev/null; cat "$TMP/php.log"' EXIT
sleep 1
F=http://127.0.0.1:8902/friday/api.php; A=http://127.0.0.1:8902/admin
O="Origin: http://127.0.0.1:8902"; XF="X-Friday: 1"; CT="Content-Type: application/json"
N=0; ok() { N=$((N+1)); echo "✓ $1"; }
get()   { curl -s -b "$1" -c "$1" -H "$XF" "$F?a=$2"; }
getc()  { curl -s -o /dev/null -w '%{http_code}' -b "$1" -c "$1" -H "$XF" "$F?a=$2"; }
post()  { curl -s -b "$1" -c "$1" -H "$XF" -H "$O" -H "$CT" -d "$3" "$F?a=$2"; }
postc() { curl -s -o /dev/null -w '%{http_code}' -b "$1" -c "$1" -H "$XF" -H "$O" -H "$CT" -d "$3" "$F?a=$2"; }
codigo_de() { python3 -c 'import json,sys,re; l=[json.loads(x) for x in open(sys.argv[1]) if x.strip()]; l=[x for x in l if x["para"]==sys.argv[2]]; print(re.search(r"(\d{6})$", l[-1]["asunto"]).group(1))' "$CORREOS" "$1"; }
tiene() { grep -c -- "$1" >/dev/null; }   # lee toda la respuesta (grep -q corta la conexión de curl)
correos() { grep -c . "$CORREOS" || true; }
py() { python3 -c "import json,sys; d=json.load(sys.stdin); $1"; }
entrar() { postc "$1" codigo "{\"correo\":\"$2\"}" >/dev/null; post "$1" entrar "{\"correo\":\"$2\",\"codigo\":\"$(codigo_de "$2")\"}"; }
JA="$TMP/admin.txt"; JB="$TMP/ana.txt"; JC="$TMP/sin.txt"; JP="$TMP/panel.txt"; NADA="$TMP/nada.txt"

# --- sin sesión, nada sale ---
get "$NADA" yo | py 'assert d=={"cuenta":None,"acceso":False}, d' && ok "sin sesión no dice quién eres"
test "$(getc "$NADA" 'sync&v=0')" = 401 && ok "sin sesión no entrega datos"
test "$(curl -s -o /dev/null -w '%{http_code}' "$F?a=yo")" = 403 && ok "rechaza llamadas que no vienen de Friday"
test "$(curl -s -o /dev/null -w '%{http_code}' -H "$XF" -H "Origin: https://otro.com" -H "$CT" -d '{"correo":"a@b.co"}' "$F?a=codigo")" = 403 && ok "rechaza otros sitios"
test "$(postc "$NADA" escribir '{"v":0,"ops":[]}')" = 401 && ok "sin sesión no guarda"
test -z "$(curl -s http://127.0.0.1:8902/friday/_servidor.php)" && ok "archivo interno sin salida"
test "$(postc "$NADA" codigo '{"correo":"nadie@example.com"}')" = 200 && test "$(correos)" = 0 && ok "no envía códigos a correos que no son del equipo"
test "$(postc "$NADA" codigo '{"correo":"no-es-correo"}')" = 400 && ok "valida el correo"

# --- el panel crea la primera cuenta ---
csrf() { grep -o 'name="csrf" value="[^"]*"' | head -1 | sed 's/.*value="//;s/"//'; }
test "$(curl -s -o /dev/null -w '%{http_code}' "$A/friday.php")" = 303 && ok "el panel de cuentas exige sesión"
T=$(curl -s -c "$JP" -b "$JP" "$A/" | csrf)
curl -s -c "$JP" -b "$JP" -o /dev/null --data-urlencode "csrf=$T" -d accion=entrar -d usuario=prueba -d clave=clave-correcta "$A/"
T=$(curl -s -c "$JP" -b "$JP" "$A/friday.php" | csrf)
panel() { curl -s -L -c "$JP" -b "$JP" --data-urlencode "csrf=$T" "$@" "$A/friday.php"; }
panel -d accion=crear -d nombre=Jefa --data-urlencode "correo=Jefa@Example.com" -d admin=on | tiene 'Cuenta creada' && ok "el panel crea la cuenta administradora"
panel -d accion=crear -d nombre=Otra --data-urlencode "correo=jefa@example.com" | tiene 'Ya existe una cuenta' && ok "no duplica cuentas"
test "$(curl -s -o /dev/null -w '%{http_code}' -c "$JP" -b "$JP" -d csrf=malo -d accion=crear -d nombre=X -d correo=x@example.com "$A/friday.php")" = 303 && ! curl -s -b "$JP" "$A/friday.php" | tiene 'x@example.com' && ok "el panel exige token CSRF"

# --- ingreso con código ---
test "$(postc "$JA" codigo '{"correo":"jefa@example.com"}')" = 200 && test "$(correos)" = 1 && ok "envía el código por correo"
grep -q '"de": "contacto@pra2media.com"' "$CORREOS" && ok "usa el remitente validado"
test "$(postc "$JA" entrar '{"correo":"jefa@example.com","codigo":"000000"}')" = 401 && ok "rechaza un código incorrecto"
post "$JA" entrar "{\"correo\":\"jefa@example.com\",\"codigo\":\"$(codigo_de jefa@example.com)\"}" | py 'assert d["cuenta"]["admin"] is True and d["acceso"] is True and d["cuenta"]["correo"]=="jefa@example.com", d' && ok "entra con el código correcto"
grep -q 'HttpOnly' "$JA" && ok "la sesión va en una cookie que el navegador no deja leer"
get "$JA" yo | py 'assert d["cuenta"]["nombre"]=="Jefa" and d["acceso"], d' && ok "recuerda la sesión"
UA=$(get "$JA" yo | py 'print(d["cuenta"]["id"])')
get "$JA" 'sync&v=0' | py 'assert d["completo"] is True and d["docs"]==[] and d["v"]==0, d' && ok "empieza sin datos"

# --- guardar ---
R=$(post "$JA" escribir '{"v":0,"ops":[{"c":"team","i":"m1","o":"set","d":{"id":"m1","name":"Jefa","area":"Digital","role":"jefe","uid":"'"$UA"'"}},{"c":"team","i":"m2","o":"set","d":{"name":"Ana Ñandú","area":"Creativos","role":"miembro","uid":"inv:ana@example.com"}},{"c":"cards","i":"t1","o":"set","d":{"t":"Diseño «uno»","fired":{},"tags":[],"n":1.5,"due":"2026-12-31"}}]}')
echo "$R" | py 'assert d["rechazadas"]==[] and d["v"]==1 and len(d["docs"])==3, d' && ok "guarda una tanda de cambios"
echo "$R" | tiene '"fired":{}' && echo "$R" | tiene '"tags":\[\]' && ok "conserva {} y [] tal como llegaron"
echo "$R" | py 'm=[x for x in d["docs"] if x[1]=="m2"][0][2]; assert m["uid"].startswith("c") and "id" not in m and m["name"]=="Ana Ñandú", m' && ok "crea la cuenta de la persona invitada"

# --- segunda persona ---
entrar "$JB" ana@example.com | py 'assert d["acceso"] is True and d["cuenta"]["admin"] is False, d' && ok "la persona invitada entra con su correo"
UB=$(get "$JB" yo | py 'print(d["cuenta"]["id"])')
get "$JB" 'sync&v=0' | py 'assert d["completo"] and len(d["docs"])==3 and d["v"]==1, d' && ok "recibe los datos al entrar"
post "$JB" escribir '{"v":1,"ops":[{"c":"cards","i":"t2","o":"set","d":{"t":"Tarea de Ana"}}]}' | py 'assert d["rechazadas"]==[] and d["v"]==2 and d["completo"] is False, d' && ok "la segunda persona guarda"
get "$JA" 'sync&v=1' | py 'assert d["completo"] is False and d["docs"]==[["cards","t2",{"t":"Tarea de Ana"}]] and d["v"]==2, d' && ok "la primera recibe solo lo nuevo"
get "$JA" 'sync&v=2' | py 'assert d["docs"]==[] and d["v"]==2, d' && ok "sin cambios no manda nada"
post "$JA" escribir '{"v":2,"ops":[{"c":"cards","i":"t1","o":"del"}]}' | py 'assert d["v"]==3, d' >/dev/null
get "$JB" 'sync&v=2' | py 'assert d["docs"]==[["cards","t1",None]], d' && ok "los borrados también se sincronizan"

# --- permisos ---
post "$JB" escribir '{"v":3,"ops":[{"c":"team","i":"m1","o":"del"},{"c":"team","i":"m1","o":"set","d":{"name":"Hackeada","area":"X","role":"jefe"}},{"c":"team","i":"m2","o":"set","d":{"name":"Ana","area":"Creativos","role":"jefe","uid":"'"$UB"'"}},{"c":"team","i":"m9","o":"set","d":{"name":"Nueva","area":"X","role":"jefe","uid":"'"$UB"'"}}]}' \
  | py 'assert [x["m"] for x in d["rechazadas"]]==["permiso"]*4 and d["v"]==3, d; assert [x for x in d["docs"] if x[1]=="m1"][0][2]["name"]=="Jefa", d' && ok "quien no administra no cambia el equipo ni su rol"
post "$JB" escribir '{"v":3,"ops":[{"c":"team","i":"m2","o":"set","d":{"name":"Ana Ñandú","area":"Creativos","role":"miembro","uid":"'"$UB"'","welcomed":1,"focus":{"card":"t2","mins":25}}}]}' | py 'assert d["rechazadas"]==[] and d["v"]==4, d' && ok "pero sí su propia ficha"
python3 -c 'import json; print(json.dumps({"v":4,"ops":[{"c":"otra","i":"x","o":"set","d":{}},{"c":"cards","i":"../x","o":"set","d":{}},{"c":"cards","i":"t3","o":"set","d":[1,2]},{"c":"cards","i":"t4","o":"set","d":{"t":"x"*270000}},{"c":"team","i":"m3","o":"set","d":{"name":"Z","area":"X","role":"miembro","uid":"cuenta-que-no-existe"}}]}))' > "$TMP/grande.json"
post "$JA" escribir "@$TMP/grande.json" \
  | py 'assert [x["m"] for x in d["rechazadas"]]==["invalido","invalido","invalido","muy_grande","cuenta"] and d["v"]==4, d' && ok "valida colección, identificador, formato y tamaño"
test "$(postc "$JA" escribir 'no es json')" = 400 && ok "rechaza cuerpos que no son JSON"
test "$(getc "$JB" 'cuentas&q=jefa')" = 403 && ok "solo quien administra busca cuentas"
get "$JA" 'cuentas&q=ana' | py 'assert [c["email"] for c in d["cuentas"]]==["ana@example.com"] and d["invitar"] is None, d' && ok "busca cuentas por nombre o correo"
get "$JA" 'cuentas&q=nuevo%40example.com' | py 'assert d["cuentas"]==[] and d["invitar"]=="nuevo@example.com", d' && ok "ofrece dar acceso a un correo nuevo"
post "$JA" perfiles '{"ids":["'"$UB"'","x"]}' | py 'assert list(d["perfiles"].values())==[{"name":"Ana Ñandú","email":"ana@example.com"}], d' && ok "quien administra ve el correo de cada cuenta"
post "$JB" perfiles '{"ids":["'"$UA"'"]}' | py 'assert list(d["perfiles"].values())==[{"name":"Jefa","email":""}], d' && ok "los demás no ven correos"

# --- una cuenta solo se vincula a una persona ---
post "$JA" escribir '{"v":4,"ops":[{"c":"team","i":"m5","o":"set","d":{"name":"Ana (nueva ficha)","area":"Digital","role":"miembro","uid":"'"$UB"'"}}]}' | py 'm={x[1]:x[2] for x in d["docs"]}; assert "uid" not in m["m2"] and m["m5"]["uid"], d' && ok "al vincular una cuenta se suelta de su ficha anterior"

# --- cuenta sin vincular ---
panel -d accion=crear -d nombre=Sin --data-urlencode "correo=sin@example.com" | tiene 'Cuenta creada'
entrar "$JC" sin@example.com | py 'assert d["acceso"] is False, d' && ok "una cuenta sin vincular entra pero sin acceso"
test "$(getc "$JC" 'sync&v=0')" = 403 && test "$(postc "$JC" escribir '{"v":0,"ops":[{"c":"cards","i":"z","o":"set","d":{}}]}')" = 403 && ok "y no lee ni guarda datos"

# --- un código se agota a los 5 intentos ---
postc "$TMP/x.txt" codigo '{"correo":"sin@example.com"}' >/dev/null; BUENO=$(codigo_de sin@example.com)
MALO=$(python3 -c 'import sys; print("%06d" % ((int(sys.argv[1])+1) % 1000000))' "$BUENO")
for i in 1 2 3 4 5; do postc "$TMP/x.txt" entrar "{\"correo\":\"sin@example.com\",\"codigo\":\"$MALO\"}" >/dev/null; done
test "$(postc "$TMP/x.txt" entrar "{\"correo\":\"sin@example.com\",\"codigo\":\"$BUENO\"}")" = 401 && ok "tras 5 intentos fallidos el código deja de servir"

# --- código dado desde el panel ---
C=$(panel -d accion=codigo --data-urlencode "id=$UB" | grep -o 'class="codigo">[0-9 ]*' | tr -dc 0-9)
test "$(postc "$TMP/y.txt" entrar "{\"correo\":\"ana@example.com\",\"codigo\":\"$C\"}")" = 200 && ok "el panel da un código cuando el correo no llega"
test "$(postc "$TMP/y.txt" entrar "{\"correo\":\"ana@example.com\",\"codigo\":\"$C\"}")" = 401 && ok "cada código sirve una sola vez"

# --- salir y eliminar ---
test "$(postc "$TMP/y.txt" salir '{}')" = 200 && get "$TMP/y.txt" yo | py 'assert d["cuenta"] is None, d' && test "$(getc "$TMP/y.txt" 'sync&v=0')" = 401 && ok "cierra sesión"
panel -d accion=admin -d valor=0 --data-urlencode "id=$UA" | tiene 'Debe quedar al menos un administrador' && ok "no deja a Friday sin administrador"
panel -d accion=eliminar --data-urlencode "id=$UB" | tiene 'Se eliminó la cuenta'
get "$JB" yo | py 'assert d["cuenta"] is None, d' && test "$(getc "$JB" 'sync&v=0')" = 401 && ok "eliminar una cuenta cierra sus sesiones"
get "$JA" 'sync&v=5' | py 'assert [x[1] for x in d["docs"]]==["m5"] and "uid" not in d["docs"][0][2], d' && ok "y la desvincula del equipo"
ANTES=$(correos)
test "$(postc "$TMP/z.txt" codigo '{"correo":"ana@example.com"}')" = 200 && test "$(correos)" = "$ANTES" && ok "una cuenta eliminada ya no recibe códigos"

# --- copia de seguridad y archivos ---
ls "$PRIV"/friday/copias/friday-*.sqlite >/dev/null && ok "guarda la copia diaria"
test -f "$PRIV/friday/.htaccess" && ok "protege la carpeta de datos"
curl -s -b "$JP" "$A/friday.php" | tiene 'jefa@example.com' && ok "el panel lista las cuentas"

# --- tableros estilo monday ---
LARGO=$(printf 'x%.0s' $(seq 1500))
R=$(post "$JA" escribir '{"v":0,"ops":[{"c":"mw","i":"w1","o":"set","d":{"name":"ÁREA","tree":[{"b":"b1"}]}},{"c":"mb","i":"b1","o":"set","d":{"ws":"w1","name":"Tablero","cols":[]}},{"c":"mi","i":"i1","o":"set","d":{"b":"b1","n":"'"$LARGO"'","v":{}}},{"c":"mu","i":"u1","o":"set","d":{"i":"i1","text":"nota"}},{"c":"otra","i":"x","o":"set","d":{"a":1}}]}')
echo "$R" | py 'assert [x["c"] for x in d["rechazadas"]]==["otra"], d["rechazadas"]' && ok "guarda espacios, tableros, elementos y actualizaciones"
get "$JA" 'sync&v=0' | py 'c=sorted({x[0] for x in d["docs"]}); assert {"mw","mb","mi","mu"} <= set(c), c' && ok "y los entrega al sincronizar"
curl -s -D "$TMP/h.txt" -o "$TMP/gz.bin" -b "$JA" -H "$XF" -H 'Accept-Encoding: gzip' "$F?a=sync&v=0"
grep -qi '^content-encoding: gzip' "$TMP/h.txt" && python3 -c 'import gzip,json,sys; d=json.loads(gzip.open(sys.argv[1]).read()); assert d["completo"] and any(x[1]=="i1" for x in d["docs"]), d' "$TMP/gz.bin" && ok "comprime las respuestas grandes"
curl -s -D "$TMP/h2.txt" -o /dev/null -b "$JA" -H "$XF" "$F?a=yo"; ! grep -qi '^content-encoding' "$TMP/h2.txt" && ok "y deja sin comprimir las pequeñas"

# --- avisos por correo ---
ultimo() { tail -1 "$CORREOS"; }
post "$JA" escribir '{"v":0,"ops":[{"c":"team","i":"m7","o":"set","d":{"name":"Beto Ruiz","area":"Digital","role":"miembro","uid":"inv:beto@example.com"}}]}' >/dev/null
JD="$TMP/beto.txt"; entrar "$JD" beto@example.com >/dev/null
UD=$(get "$JD" yo | py 'print(d["cuenta"]["id"])')
C0=$(correos)
post "$JA" escribir '{"v":0,"ops":[{"c":"notes","i":"n1","o":"set","d":{"to":"m7","txt":"Te asignaron «Banner <b>uno</b>»","card":"t2","at":1,"read":false,"by":"m1"}}]}' | py 'assert d["rechazadas"]==[], d'
test "$(correos)" = $((C0+1)) && ultimo | py 'assert d["para"]=="beto@example.com" and d["de"]=="contacto@pra2media.com" and d["asunto"]=="Te asignaron «Banner <b>uno</b>»" and d["tags"]==["friday-aviso"], d' && ok "un aviso nuevo llega también por correo"
ultimo | py 'h=d["html"]; assert "&lt;b&gt;uno&lt;/b&gt;" in h and "<b>uno" not in h and "/friday/#aviso/n1" in h and "Hola, Beto:" in h and "De parte de Jefa" in h, h' && ok "el correo escapa el texto y enlaza al aviso"
post "$JD" escribir '{"v":0,"ops":[{"c":"notes","i":"n1","o":"set","d":{"to":"m7","txt":"Te asignaron «Banner <b>uno</b>»","card":"t2","at":1,"read":true,"by":"m1"}}]}' >/dev/null
test "$(correos)" = $((C0+1)) && ok "marcar un aviso como leído no envía otro correo"
post "$JA" escribir '{"v":0,"ops":[{"c":"notes","i":"n2","o":"set","d":{"to":"m1","txt":"Nota propia","at":2,"read":false,"by":"m1"}}]}' >/dev/null
test "$(correos)" = $((C0+1)) && ok "no le escribe a quien causó el aviso"
post "$JA" escribir '{"v":0,"ops":[{"c":"notes","i":"n3","o":"set","d":{"to":"m1","txt":"«Banner» vence hoy","at":3,"read":false}}]}' >/dev/null
test "$(correos)" = $((C0+2)) && ultimo | py 'assert d["para"]=="jefa@example.com" and "De parte de" not in d["html"], d' && ok "un aviso automático sí llega, sin remitente personal"
post "$JA" escribir '{"v":0,"ops":[{"c":"notes","i":"n4","o":"set","d":{"to":"m2","txt":"Para alguien sin cuenta","at":4,"read":false,"by":"m1"}},{"c":"notes","i":"n5","o":"set","d":{"to":"no-existe","txt":"Para nadie","at":4,"read":false,"by":"m1"}},{"c":"notes","i":"n6","o":"set","d":{"to":"m7","txt":"","at":4,"read":false,"by":"m1"}}]}' | py 'assert d["rechazadas"]==[], d'
test "$(correos)" = $((C0+2)) && ok "sin cuenta, sin destinatario o sin texto no hay correo, pero el aviso se guarda"
python3 -c 'import json; print(json.dumps({"v":0,"ops":[{"c":"notes","i":"t%d"%i,"o":"set","d":{"to":"m7","txt":"Aviso %d"%i,"at":i,"read":False,"by":"m1"}} for i in range(8)]}))' > "$TMP/tanda.json"
post "$JA" escribir "@$TMP/tanda.json" | py 'assert d["rechazadas"]==[], d'
test "$(correos)" = $((C0+8)) && ok "como mucho seis correos por cada guardado"
V0=$(get "$JA" 'sync&v=0' | py 'print(d["v"])')
post "$JA" escribir '{"v":0,"ops":[{"c":"notes","i":"n7","o":"set","d":{"to":"m7","txt":"BREVO-CAIDO","at":5,"read":false,"by":"m1"}}]}' | py 'import sys; assert d["rechazadas"]==[] and d["v"]=='"$V0"'+1 and any(x[1]=="n7" for x in d["docs"]), d'
test "$(correos)" = $((C0+8)) && curl -s -b "$JP" "$A/friday.php" | tiene 'El último aviso no se pudo enviar' && ok "si el correo falla, el aviso se guarda igual y el panel lo avisa"
post "$JD" escribir '{"v":0,"ops":[{"c":"team","i":"m7","o":"set","d":{"name":"Beto Ruiz","area":"Digital","role":"miembro","uid":"'"$UD"'","mail":false}}]}' | py 'assert d["rechazadas"]==[], d'
post "$JA" escribir '{"v":0,"ops":[{"c":"notes","i":"n8","o":"set","d":{"to":"m7","txt":"Con los correos apagados","at":6,"read":false,"by":"m1"}}]}' >/dev/null
test "$(correos)" = $((C0+8)) && ok "quien apaga los correos deja de recibirlos"
post "$JD" escribir '{"v":0,"ops":[{"c":"team","i":"m7","o":"set","d":{"name":"Beto Ruiz","area":"Digital","role":"miembro","uid":"'"$UD"'","mail":true}}]}' >/dev/null
post "$JA" escribir '{"v":0,"ops":[{"c":"notes","i":"n9","o":"set","d":{"to":"m7","txt":"Con los correos encendidos","at":7,"read":false,"by":"m1"}}]}' >/dev/null
test "$(correos)" = $((C0+9)) && ! curl -s -b "$JP" "$A/friday.php" | tiene 'El último aviso no se pudo enviar' && ok "y vuelve a recibirlos al encenderlos"

# --- avisos al teléfono (push) ---
pushes() { grep -c . "$PUSHES" || true; }
AILAB_PRIVADO_DIR="$TMP/otro" php .github/scripts/push-prueba.php rfc && ok "cifra igual que el ejemplo del estándar"
CLAVE=$(get "$JD" push_clave | py 'print(d["clave"])')
test "${#CLAVE}" = 87 && test "$(get "$JA" push_clave | py 'print(d["clave"])')" = "$CLAVE" && test "$(getc "$NADA" push_clave)" = 401 && ok "da siempre la misma clave pública y solo con sesión"
read -r P256 AUTH < <(AILAB_PRIVADO_DIR="$TMP/otro" php .github/scripts/push-prueba.php llaves "$TMP")
EP="http://127.0.0.1:8903/push/telefono-de-beto"
alta() { postc "$1" push_alta "{\"endpoint\":\"$2\",\"p256dh\":\"$3\",\"auth\":\"$4\"}"; }
test "$(alta "$JD" "https://sitio-cualquiera.example.com/x" "$P256" "$AUTH")" = 400 && test "$(alta "$JD" "http://127.0.0.1:8902/friday/api.php" "$P256" "$AUTH")" = 400 && test "$(alta "$JD" "$EP" "abc" "$AUTH")" = 400 && test "$(alta "$NADA" "$EP" "$P256" "$AUTH")" = 401 && ok "solo guarda dispositivos de los servicios de avisos y con sesión"
test "$(alta "$JD" "$EP" "$P256" "$AUTH")" = 200 && test "$(alta "$JD" "$EP" "$P256" "$AUTH")" = 200 && curl -s -b "$JP" "$A/friday.php" | tiene '1 dispositivo los tiene activados' && ok "guarda el dispositivo una sola vez"
P0=$(pushes)
post "$JA" escribir '{"v":0,"ops":[{"c":"notes","i":"p1","o":"set","d":{"to":"m7","txt":"Te asignaron «Afiche de enero»","card":"t2","at":8,"read":false,"by":"m1"}}]}' | py 'assert d["rechazadas"]==[], d'
test "$(pushes)" = $((P0+1)) && php .github/scripts/push-prueba.php abrir "$PUSHES" "$TMP" "$CLAVE" "http://127.0.0.1:8903" | py 'assert d=={"t":"Pra2media Friday","b":"Te asignaron «Afiche de enero»","u":"http://127.0.0.1:8902/friday/#aviso/p1","g":"p1"}, d' && ok "el aviso llega al teléfono cifrado y firmado"
post "$JD" escribir '{"v":0,"ops":[{"c":"notes","i":"p1","o":"set","d":{"to":"m7","txt":"Te asignaron «Afiche de enero»","card":"t2","at":8,"read":true,"by":"m1"}},{"c":"notes","i":"p2","o":"set","d":{"to":"m7","txt":"Nota propia","at":9,"read":false,"by":"m7"}}]}' >/dev/null
test "$(pushes)" = $((P0+1)) && ok "ni leer un aviso ni causarlo uno mismo avisa al teléfono"
post "$JD" escribir '{"v":0,"ops":[{"c":"notes","i":"p3","o":"set","d":{"to":"m7","txt":"«Afiche» vence hoy","at":10,"read":false}}]}' >/dev/null
test "$(pushes)" = $((P0+2)) && ok "un aviso automático sí llega al teléfono"
test "$(alta "$JD" "http://127.0.0.1:8903/push/caducado-viejo" "$P256" "$AUTH")" = 200
post "$JA" escribir '{"v":0,"ops":[{"c":"notes","i":"p4","o":"set","d":{"to":"m7","txt":"Con un dispositivo que ya no existe","at":11,"read":false,"by":"m1"}}]}' | py 'assert d["rechazadas"]==[], d'
test "$(pushes)" = $((P0+4)) && curl -s -b "$JP" "$A/friday.php" | tiene '1 dispositivo los tiene activados' && ok "olvida el dispositivo que el servicio da por desaparecido"
post "$JD" push_prueba '{}' | py 'assert d=={"enviados":1}, d' && php .github/scripts/push-prueba.php abrir "$PUSHES" "$TMP" "$CLAVE" "http://127.0.0.1:8903" | py 'assert d["b"]=="Así te llegan los avisos de Friday" and d["u"].endswith("/friday/"), d' && ok "envía un aviso de prueba a los dispositivos propios"
test "$(postc "$JD" push_baja "{\"endpoint\":\"$EP\"}")" = 200 && P1=$(pushes)
post "$JA" escribir '{"v":0,"ops":[{"c":"notes","i":"p5","o":"set","d":{"to":"m7","txt":"Con los avisos apagados","at":12,"read":false,"by":"m1"}}]}' >/dev/null
test "$(pushes)" = "$P1" && post "$JD" push_prueba '{}' | py 'assert d=={"enviados":0}, d' && ok "al apagarlos el teléfono deja de recibirlos"
test "$(alta "$JD" "$EP" "$P256" "$AUTH")" = 200 && test "$(postc "$JD" salir "{\"push\":\"$EP\"}")" = 200 && curl -s -b "$JP" "$A/friday.php" | tiene '0 dispositivos los tienen activados' && ok "cerrar sesión apaga los avisos de ese dispositivo"

# --- historial de eliminados ---
entrar "$JD" beto@example.com >/dev/null
# Las pruebas anteriores ya eliminaron cosas: se parte de un historial vacío para que cada caso vea solo lo suyo
for L0 in $(get "$JA" papelera | py 'print(" ".join(x["lote"] for x in d["lotes"]))'); do test "$(postc "$JA" papelera_borrar "{\"lote\":\"$L0\"}")" = 200; done
get "$JA" papelera | py 'assert d["lotes"]==[], d'
test "$(getc "$NADA" papelera)" = 401 && test "$(getc "$JD" papelera)" = 403 && test "$(postc "$JD" recuperar '{"lote":"0123456789abcdef"}')" = 403 && test "$(postc "$JD" papelera_borrar '{"lote":"0123456789abcdef"}')" = 403 && ok "el historial de eliminados es solo para administradores"
post "$JA" escribir '{"v":0,"ops":[{"c":"mw","i":"wz","o":"set","d":{"name":"Espacio","tree":[{"b":"bz0"},{"f":"Carpeta","id":"fz","kids":["bz1"]}]}},{"c":"mb","i":"bz0","o":"set","d":{"ws":"wz","name":"Queda","groups":[]}},{"c":"mb","i":"bz1","o":"set","d":{"ws":"wz","name":"Campañas demo","groups":[],"set":{}}},{"c":"mi","i":"iz1","o":"set","d":{"b":"bz1","n":"Café Aurora","v":{}}},{"c":"mi","i":"iz2","o":"set","d":{"b":"bz1","n":"Pieza","p":"iz1","v":{}}}]}' | py 'assert d["rechazadas"]==[], d'
# Beto, que no administra, elimina el tablero como lo hace Friday: en varias tandas y sacándolo de la lista
post "$JD" escribir '{"v":0,"ops":[{"c":"mi","i":"iz1","o":"del"},{"c":"mi","i":"iz2","o":"del"},{"c":"mi","i":"no-existe","o":"del"}]}' | py 'assert d["rechazadas"]==[], d'
post "$JD" escribir '{"v":0,"ops":[{"c":"mw","i":"wz","o":"set","d":{"name":"Espacio","tree":[{"b":"bz0"},{"f":"Carpeta","id":"fz","kids":[]}]}},{"c":"mb","i":"bz1","o":"del"},{"c":"notes","i":"p5","o":"del"}]}' | py 'assert d["rechazadas"]==[], d'
get "$JA" 'sync&v=0' | py 'ids={x[1] for x in d["docs"]}; assert not ids & {"bz1","iz1","iz2"}, ids'
L=$(get "$JA" papelera)
LOTE=$(echo "$L" | py 'l=[x for x in d["lotes"] if any(m["t"]=="Campañas demo" for m in x["muestra"])]; assert len(l)==1, d; print(l[0]["lote"])')
echo "$L" | py 'x=[x for x in d["lotes"] if x["lote"]=="'"$LOTE"'"][0]; assert d["dias"]==90 and x["total"]==3 and "Beto" in x["por"] and x["en"]>0 and x["muestra"][0]=={"c":"mb","t":"Campañas demo","b":None} and {"c":"mi","t":"Café Aurora","b":"bz1"} in x["muestra"] and not any(m["t"]=="Pieza" for m in x["muestra"]) and sorted((c["c"],c["b"],c["n"]) for c in x["cuenta"])==[("mb",None,1),("mi","bz1",2)], x' && ok "guarda junto el tablero eliminado con sus elementos, y quién lo eliminó"
test "$(postc "$JA" recuperar '{"lote":"zzzz"}')" = 400 && test "$(postc "$JA" recuperar '{"lote":"0123456789abcdef"}')" = 404 && ok "valida el lote que se pide recuperar"
post "$JA" recuperar "{\"lote\":\"$LOTE\"}" | py 'assert d["recuperados"]==3 and d["omitidos"]==0 and d["tableros"]==1, d'
R=$(get "$JA" 'sync&v=0')
echo "$R" | py 'm={x[1]:x[2] for x in d["docs"]}; assert m["bz1"]["name"]=="Campañas demo" and m["iz1"]["n"]=="Café Aurora" and m["iz2"]["p"]=="iz1" and m["wz"]["tree"]==[{"b":"bz0"},{"f":"Carpeta","id":"fz","kids":[]},{"b":"bz1"}] and "p5" not in m, m' && echo "$R" | tiene '"set":{}' && ok "al recuperar vuelven el tablero, sus elementos y su lugar en la lista"
get "$JA" papelera | py 'assert not any(x["lote"]=="'"$LOTE"'" for x in d["lotes"]), d' && test "$(postc "$JA" recuperar "{\"lote\":\"$LOTE\"}")" = 404 && ok "lo recuperado sale del historial"
# lo que ya existe otra vez no se pisa
post "$JA" escribir '{"v":0,"ops":[{"c":"cards","i":"tz1","o":"set","d":{"t":"Afiche viejo"}},{"c":"clients","i":"cz1","o":"set","d":{"name":"Óptica Lumen"}}]}' >/dev/null
post "$JD" escribir '{"v":0,"ops":[{"c":"cards","i":"tz1","o":"del"},{"c":"clients","i":"cz1","o":"del"}]}' >/dev/null
post "$JA" escribir '{"v":0,"ops":[{"c":"cards","i":"tz1","o":"set","d":{"t":"Afiche nuevo"}}]}' >/dev/null
LOTE=$(get "$JA" papelera | py 'x=d["lotes"][0]; assert x["muestra"][0]=={"c":"cards","t":"Afiche viejo","b":None} and x["total"]==2, x; print(x["lote"])')
post "$JA" recuperar "{\"lote\":\"$LOTE\"}" | py 'assert d["recuperados"]==1 and d["omitidos"]==1, d'
get "$JA" 'sync&v=0' | py 'm={x[1]:x[2] for x in d["docs"]}; assert m["tz1"]["t"]=="Afiche nuevo" and m["cz1"]["name"]=="Óptica Lumen", m' && ok "recuperar no pisa lo que ya existe otra vez"
# una persona eliminada vuelve sin acceso; y un administrador puede borrar del historial para siempre
post "$JA" escribir '{"v":0,"ops":[{"c":"team","i":"mz","o":"set","d":{"name":"Persona Demo","area":"Digital","role":"miembro","uid":"inv:demo-z@example.com"}}]}' | py 'assert d["rechazadas"]==[], d'
post "$JA" escribir '{"v":0,"ops":[{"c":"team","i":"mz","o":"del"}]}' >/dev/null
LOTE=$(get "$JA" papelera | py 'x=d["lotes"][0]; assert x["muestra"][0]["t"]=="Persona Demo" and "Jefa" in x["por"], x; print(x["lote"])')
post "$JA" recuperar "{\"lote\":\"$LOTE\"}" | py 'assert d["recuperados"]==1, d'
get "$JA" 'sync&v=0' | py 'm={x[1]:x[2] for x in d["docs"]}; assert m["mz"]["name"]=="Persona Demo" and "uid" not in m["mz"], m["mz"]' && ok "una persona recuperada vuelve sin acceso"
post "$JD" escribir '{"v":0,"ops":[{"c":"mi","i":"iz2","o":"del"}]}' >/dev/null
LOTE=$(get "$JA" papelera | py 'x=d["lotes"][0]; assert x["cuenta"]==[{"c":"mi","b":"bz1","bn":"Campañas demo","n":1}] and x["muestra"]==[], x; print(x["lote"])')
post "$JA" papelera_borrar "{\"lote\":\"$LOTE\"}" | py 'assert d=={"borrados":1}, d' && get "$JA" papelera | py 'assert not any(x["lote"]=="'"$LOTE"'" for x in d["lotes"]), d' && test "$(postc "$JA" recuperar "{\"lote\":\"$LOTE\"}")" = 404 && ok "un administrador puede borrar del historial para siempre"

ESPERADOS=$(grep -cE '&& ok "[[:alpha:]]' "$0")
if [ "$N" != "$ESPERADOS" ]; then echo "✗ Pasaron $N de $ESPERADOS pruebas"; exit 1; fi
echo "Friday OK ($N pruebas)"
