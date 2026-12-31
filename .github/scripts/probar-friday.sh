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

# --- KPIs del equipo: solo administradores (datos ficticios) ---
test "$(php -r 'require "friday/_kpis.php"; $c = [[2,3,1,1,10,3,"No cumplida",6.67],[0,0,1,1,10,0,"Cumplida",10],[17,20,9,10,35,18,"No cumplida",33.06],[18,20,9,10,35,18,"Cumplida",35],[4,5,9,10,35,5,"No cumplida",28],[4,4,4,4,20,4,"Cumplida",20],[3,4,4,4,20,4,"No cumplida",15],[3,4,3,4,50,3,"Cumplida",50],[0,1,1,1,25,1,"No cumplida",0],[20,20,17,20,30,17,"Cumplida",30],[38,40,19,20,15,38,"Cumplida",15],[null,null,1,1,10,null,"Pendiente",null]]; $n = 0; foreach ($c as $x) { $r = k_calcular($x[0], $x[1], $x[2], $x[3], $x[4]); if ($r["exigidos"] === $x[5] && $r["estado"] === $x[6] && ($x[7] === null ? $r["puntos"] === null : abs($r["puntos"] - $x[7]) < 0.0001)) $n++; else fwrite(STDERR, json_encode([$x, $r]) . "\n"); } echo $n;')" = 12 && ok "la regla de cálculo acierta sus 12 casos"
python3 - "$TMP/kpis.json" <<'PYK'
import json, sys
def m(cod, per, frec, orden, nombre, pts, **k):
    d = {"codigo": cod, "persona_id": per, "frecuencia": frec, "orden": orden, "nombre": nombre, "que_debe_cumplir": "Cumplir con " + nombre.lower(), "tipo_calculo": "cumplidos_de_total", "que_se_cuenta": "Entregas", "que_forma_el_total": "Entregas del periodo",
         "meta_cumplir": 9, "meta_de_cada": 10, "total_fijo": None, "meta_texto": "texto viejo", "puntos": pts, "se_registra": "al_cierre", "fecha_limite_texto": "texto viejo", "vencimiento": {"tipo": "ultimo_dia_habil_del_mes"},
         "codigo_origen": None, "revisor_id": "LUC", "estado": "aprobada", "version": 7, "nota": None}
    d.update(k); return d
ms = [m("KAR-M01", "KAR", "mensual", 1, "Entregas a tiempo", 60),
      m("KAR-M02", "KAR", "mensual", 2, "Correos del mes", 40, meta_cumplir=4, meta_de_cada=4, total_fijo=4, vencimiento={"tipo": "dia_del_mes", "dia": 5, "mes": "mes_siguiente"}),
      m("KAR-T01", "KAR", "trimestral", 1, "Proceso documentado", 100, tipo_calculo="si_o_no", vencimiento={"tipo": "ultimo_dia_habil_del_trimestre"}),
      m("KAR-A01", "KAR", "anual", 1, "Entregas del año", 33.3, tipo_calculo="suma_de_otra_metrica", codigo_origen="KAR-M01", meta_cumplir=1, meta_de_cada=1, meta_texto="Todas", vencimiento={"tipo": "fecha_del_anio", "dia": 15, "mes_numero": 12}),
      m("LUC-M01", "LUC", "mensual", 1, "Respuestas en plazo", 50, revisor_id="KAR", se_registra="cada_semana", fecha_limite_texto="5 días hábiles", vencimiento={"tipo": "cada_semana", "dia": "viernes"}),
      m("LUC-M02", "LUC", "mensual", 2, "Plan semanal", 30, revisor_id="KAR", meta_cumplir=1, meta_de_cada=1, fecha_limite_texto="", vencimiento={"tipo": "cada_semana", "dia": "miercoles"}),
      m("PAS-M01", "PAS", "mensual", 1, "Bitácora", 100, vencimiento={"tipo": "fin_de_pasantia", "respaldo": {"dia": 30, "mes_numero": 6}})]
ps = [{"id": "KAR", "nombre": "Karla Zeta", "cargo": "Directora de prueba", "area": "Digital", "objetivo_clave": "Entregar a tiempo.", "revisor_id": "LUC", "administrador": True, "cuenta_usuario": None},
      {"id": "LUC", "nombre": "Lucas Yepes Mora", "cargo": "Analista de prueba", "area": "Creativa", "objetivo_clave": "Responder en plazo.", "revisor_id": "KAR", "administrador": False, "cuenta_usuario": None},
      {"id": "PAS", "nombre": "Pasante por asignar", "cargo": "Pasante", "area": "Creativa", "objetivo_clave": "", "revisor_id": "LUC", "administrador": False, "cuenta_usuario": None}]
cf = {"estado": "borrador", "anio": 2027, "reglas": ["Regla uno", "Regla dos"], "niveles": [{"Nivel": "Alto", "Desde": "90"}], "glosario": [{"Término": "Meta", "Significado": "Lo que se debe cumplir"}], "otra_cosa": "no se guarda"}
json.dump({"personas": ps, "metricas": ms, "configuracion": cf}, open(sys.argv[1], "w"))
PYK
get "$JD" yo | py 'assert d["acceso"] is True and d["cuenta"]["admin"] is False, d'   # una cuenta con acceso a Friday que no administra
kg() { post "$JA" kpis_guardar "$1"; }
kgc() { postc "$JA" kpis_guardar "$1"; }
krev() { get "$JA" kpis | py 'print([m["rev"] for m in d["metricas"] if m["codigo"]=="'"$1"'"][0])'; }
KB=0; for J in "$NADA" "$JD" "$JC"; do E=403; if [ "$J" = "$NADA" ]; then E=401; fi
  test "$(getc "$J" kpis)" = $E && test "$(getc "$J" 'kpis_historial&tipo=metrica&ref=KAR-M01')" = $E && test "$(postc "$J" kpis_cargar "@$TMP/kpis.json")" = $E && test "$(postc "$J" kpis_guardar '{"op":"editar","codigo":"KAR-M01","rev":1,"cambios":{"puntos":1}}')" = $E || KB=1
done; test $KB = 0 && ok "los KPIs rechazan a quien no tiene sesión y a quien no administra, al leer y al guardar"
test "$(curl -s -o /dev/null -w '%{http_code}' -b "$JA" "$F?a=kpis")" = 403 && test "$(curl -s -o /dev/null -w '%{http_code}' -b "$JA" -H "$XF" -H "Origin: https://otro.com" -H "$CT" -d '{"op":"x"}' "$F?a=kpis_guardar")" = 403 && ok "los KPIs solo responden a Friday"
post "$JA" escribir '{"v":0,"ops":[{"c":"team","i":"kz1","o":"set","d":{"name":"Karla Zeta","area":"Digital","role":"jefe","uid":"'"$UA"'"}},{"c":"team","i":"kz2","o":"set","d":{"name":"Lucas Yepes","area":"Creativos","role":"miembro"}}]}' | py 'assert d["rechazadas"]==[], d'
get "$JA" kpis | py 'assert d["cargado"] is False and d["fichas"]==[] and d["metricas"]==[] and d["propias"]==[], d' && ok "los KPIs empiezan vacíos"
post "$JA" kpis_cargar "@$TMP/kpis.json" | py 'assert d=={"fichas":{"nuevas":3,"total":3},"metricas":{"nuevas":7,"total":7},"secciones":5}, d' && ok "carga las fichas y las métricas del borrador"
get "$JA" kpis | py 'm={x["codigo"]:x for x in d["metricas"]}; f={x["id"]:x for x in d["fichas"]}
assert all(x["estado"]=="borrador" and x["version"]==1 and x["rev"]==1 and not x["archivada"] for x in m.values()), m
assert [m[c]["meta_texto"] for c in ("KAR-M01","KAR-M02","KAR-T01","KAR-A01","LUC-M02")]==["9 de cada 10","4 de 4","1 de 1","Todas","Todos"], m
assert [m[c]["fecha_limite_texto"] for c in sorted(m)]==["15 de diciembre","Fin de mes","Día 5","Fin de trimestre","5 días hábiles","Cada miércoles","Último día de la pasantía o 30 de junio"], [m[c]["fecha_limite_texto"] for c in sorted(m)]
assert m["KAR-A01"]["puntos"]==33.3 and m["KAR-A01"]["codigo_origen"]=="KAR-M01" and m["KAR-M01"]["codigo_origen"] is None
assert [f[i]["miembro"] for i in ("KAR","LUC","PAS")]==["kz1","kz2",None] and "administrador" not in f["KAR"] and d["propias"]==["KAR"], f
assert d["config"]["reglas"]=={"v":["Regla uno","Regla dos"],"rev":1} and d["config"]["anio"]["v"]==2027 and "otra_cosa" not in d["config"] and d["ajustes"]=={"aprobar_propias":False,"vista_publicada":False,"rev":1}, d["config"]' && ok "todo entra como borrador, con la meta y la fecha límite escritas en números y cada ficha ligada a su persona"
! get "$JD" 'sync&v=0' | tiene 'KAR-M01' && ! get "$JA" 'sync&v=0' | tiene 'KAR-M01' && ok "los KPIs no viajan en la sincronización de nadie"
kg '{"op":"aprobar_persona","persona_id":"LUC"}' | py 'assert d=={"error":"suma","suma":80}, d' && ok "no aprueba todas si las del mes no suman 100"
kg '{"op":"editar","codigo":"LUC-M01","rev":1,"cambios":{"codigo":"XXX-M09","meta_cumplir":3,"meta_de_cada":4,"total_fijo":8,"puntos":70,"vencimiento":{"tipo":"dia_del_mes","dia":7,"mes":"mes_siguiente"},"meta_texto":"cualquier cosa","fecha_limite_texto":"cualquier cosa"}}' \
  | py 'm=d["metricas"][0]; assert (m["codigo"],m["meta_texto"],m["fecha_limite_texto"],m["puntos"],m["rev"],m["estado"])==("LUC-M01","6 de 8","Día 7",70,2,"borrador"), m' && ok "guarda la meta, la fecha límite y los puntos, y reescribe sus textos"
get "$JA" 'kpis_historial&tipo=metrica&ref=LUC-M01' | py 'h={x["campo"]:x for x in d["historial"]}
assert (h["puntos"]["antes"],h["puntos"]["despues"])==(50,70) and (h["meta_texto"]["antes"],h["meta_texto"]["despues"])==("9 de cada 10","6 de 8") and (h["fecha_limite_texto"]["antes"],h["fecha_limite_texto"]["despues"])==("5 días hábiles","Día 7"), h
assert h["vencimiento"]["despues"]=={"tipo":"dia_del_mes","dia":7,"mes":"mes_siguiente"} and all("Jefa" in x["por"] and x["en"]>0 and x["version"]==1 for x in h.values()), h' && ok "el historial dice quién cambió qué, con el valor anterior y el nuevo"
post "$JA" kpis_cargar "@$TMP/kpis.json" | py 'assert d=={"fichas":{"nuevas":0,"total":3},"metricas":{"nuevas":0,"total":7},"secciones":0}, d' && get "$JA" kpis | py 'm={x["codigo"]:x for x in d["metricas"]}; assert len(m)==7 and (m["LUC-M01"]["puntos"],m["LUC-M01"]["meta_texto"],m["LUC-M01"]["rev"])==(70,"6 de 8",2), m["LUC-M01"]' && ok "repetir la carga no duplica ni pisa lo editado"
test "$(kgc '{"op":"editar","codigo":"LUC-M01","rev":1,"cambios":{"puntos":1}}')" = 409 && kg '{"op":"editar","codigo":"LUC-M01","rev":1,"cambios":{"puntos":1}}' | py 'assert d["error"]=="conflicto" and d["actual"]["puntos"]==70 and d["actual"]["rev"]==2, d' && ok "avisa si otra persona cambió la métrica mientras tanto"
kg '{"op":"editar","codigo":"LUC-M01","rev":2,"cambios":{"puntos":150}}' | py 'assert d=={"error":"formato","campo":"puntos"}, d' && kg '{"op":"editar","codigo":"LUC-M01","rev":2,"cambios":{"meta_cumplir":5,"meta_de_cada":4}}' | py 'assert d=={"error":"formato","campo":"meta_de_cada"}, d' \
  && kg '{"op":"editar","codigo":"LUC-M01","rev":2,"cambios":{"vencimiento":{"tipo":"fecha_del_anio","dia":31,"mes_numero":2}}}' | py 'assert d=={"error":"formato","campo":"vencimiento"}, d' && test "$(kgc '{"op":"editar","codigo":"NOE-M01","rev":1,"cambios":{}}')" = 404 && test "$(krev LUC-M01)" = 2 && ok "valida puntos, meta y fecha, y no guarda nada si algo no vale"
test "$(kgc '{"op":"estado","codigo":"LUC-M01","rev":2,"a":"cambiar","comentario":" "}')" = 400 && kg '{"op":"estado","codigo":"LUC-M01","rev":2,"a":"cambiar","comentario":"Aclarar qué cuenta"}' | py 'm=d["metricas"][0]; assert (m["estado"],m["comentario"],m["rev"])==("por_cambiar","Aclarar qué cuenta",3), m' && ok "pedir un cambio exige comentario"
kg '{"op":"estado","codigo":"LUC-M02","rev":1,"a":"aprobar"}' | py 'm=d["metricas"][0]; assert m["estado"]=="aprobada" and "Jefa" in m["aprobada_por"] and m["aprobada_en"]>0 and m["version"]==1, m' && ok "aprueba una métrica y guarda quién y cuándo"
kg '{"op":"editar","codigo":"LUC-M02","rev":2,"cambios":{"puntos":5}}' | py 'assert d=={"error":"bloqueada"}, d' && test "$(kgc '{"op":"estado","codigo":"LUC-M02","rev":2,"a":"cambiar","comentario":"No debería"}')" = 409 && get "$JA" kpis | py 'm=[x for x in d["metricas"] if x["codigo"]=="LUC-M02"][0]; assert m["puntos"]==30 and m["estado"]=="aprobada", m' && ok "una métrica aprobada no se edita"
kg '{"op":"estado","codigo":"LUC-M02","rev":2,"a":"reabrir"}' | py 'm=d["metricas"][0]; assert (m["estado"],m["version"],m["aprobada_por"],m["aprobada_en"])==("borrador",2,None,None), m' && kg '{"op":"editar","codigo":"LUC-M02","rev":3,"cambios":{"nota":"Ajustada tras reabrir"}}' | py 'assert d["metricas"][0]["nota"]=="Ajustada tras reabrir", d' && ok "reabrir la devuelve a borrador con una versión nueva"
test "$(kgc '{"op":"estado","codigo":"KAR-M01","rev":1,"a":"aprobar"}')" = 403 && kg '{"op":"aprobar_persona","persona_id":"KAR"}' | py 'assert d=={"error":"propia"}, d' && get "$JA" kpis | py 'assert all(x["estado"]=="borrador" for x in d["metricas"] if x["persona_id"]=="KAR"), d' && ok "nadie aprueba sus propias métricas"
kg '{"op":"config","k":"ajustes","rev":1,"v":{"aprobar_propias":true}}' | py 'assert d["ajustes"]=={"aprobar_propias":True,"vista_publicada":False,"rev":2}, d' && kg '{"op":"estado","codigo":"KAR-M01","rev":1,"a":"aprobar"}' | py 'assert d["metricas"][0]["estado"]=="aprobada", d' \
  && test "$(kgc '{"op":"config","k":"ajustes","rev":1,"v":{"aprobar_propias":false}}')" = 409 && kg '{"op":"config","k":"ajustes","rev":2,"v":{"aprobar_propias":false}}' | py 'assert d["ajustes"]["aprobar_propias"] is False, d' && test "$(kgc '{"op":"estado","codigo":"KAR-M02","rev":1,"a":"aprobar"}')" = 403 && ok "salvo que el ajuste lo permita"
kg '{"op":"aprobar_persona","persona_id":"LUC"}' | py 'assert sorted(m["codigo"] for m in d["metricas"])==["LUC-M01","LUC-M02"] and all(m["estado"]=="aprobada" and m["comentario"] is None for m in d["metricas"]), d' && ok "aprueba todas las de una persona cuando el mes suma 100"
kg '{"op":"nueva","persona_id":"PAS","frecuencia":"mensual","datos":{"nombre":"Reporte semanal","puntos":0}}' | py 'm=d["metricas"][0]; assert (m["codigo"],m["estado"],m["meta_texto"],m["fecha_limite_texto"],m["orden"])==("PAS-M02","borrador","Todos","Fin de mes",2), m' \
  && kg '{"op":"duplicar","codigo":"KAR-T01"}' | py 'm=d["metricas"][0]; assert (m["codigo"],m["nombre"],m["estado"],m["meta_texto"])==("KAR-T02","Proceso documentado (copia)","borrador","1 de 1"), m' && ok "agrega y duplica métricas con un código nuevo"
kg '{"op":"orden","persona_id":"KAR","frecuencia":"mensual","codigos":["KAR-M02","KAR-M01"]}' | py 'assert [m["codigo"] for m in d["metricas"]]==["KAR-M02","KAR-M01"], d' \
  && kg '{"op":"editar","codigo":"KAR-T02","rev":1,"cambios":{"persona_id":"PAS","frecuencia":"anual"}}' | py 'm=d["metricas"][0]; assert (m["persona_id"],m["frecuencia"],m["codigo"],m["orden"])==("PAS","anual","KAR-T02",1), m' \
  && kg '{"op":"editar","codigo":"PAS-M02","rev":1,"cambios":{"archivada":true}}' | py 'assert d["metricas"][0]["archivada"] is True, d' && test "$(kgc '{"op":"estado","codigo":"PAS-M02","rev":2,"a":"aprobar"}')" = 409 \
  && kg '{"op":"editar","codigo":"PAS-M02","rev":2,"cambios":{"archivada":false}}' | py 'assert d["metricas"][0]["archivada"] is False, d' && get "$JA" kpis | py 'assert len(d["metricas"])==9, len(d["metricas"])' && ok "reordena, mueve a otra persona y archiva sin borrar"
kg '{"op":"ficha","id":"LUC","rev":1,"cambios":{"cargo":"Analista sénior","miembro":"kz1"}}' | py 'assert d=={"error":"ocupada","ficha":"KAR"}, d' && test "$(kgc '{"op":"ficha","id":"LUC","rev":1,"cambios":{"miembro":"no-existe"}}')" = 400 \
  && kg '{"op":"ficha","id":"PAS","rev":1,"cambios":{"nombre":"Pasante Demo","revisor_id":"KAR"}}' | py 'f=d["fichas"][0]; assert (f["nombre"],f["revisor_id"],f["rev"],f["miembro"])==("Pasante Demo","KAR",2,None), f' && test "$(kgc '{"op":"ficha","id":"PAS","rev":1,"cambios":{"cargo":"x"}}')" = 409 && ok "edita la ficha y no liga dos fichas a la misma persona"
kg '{"op":"config","k":"reglas","rev":1,"v":["Regla uno","Regla nueva",""]}' | py 'assert d=={"config":{"reglas":{"v":["Regla uno","Regla nueva"],"rev":2}}}, d' && test "$(kgc '{"op":"config","k":"reglas","rev":1,"v":["Otra"]}')" = 409 && test "$(kgc '{"op":"config","k":"anio","rev":1,"v":[2030]}')" = 400 \
  && kg '{"op":"config","k":"niveles","rev":1,"v":[{"Nivel":"Alto","Desde":"95"}]}' | py 'assert d["config"]["niveles"]=={"v":[{"Nivel":"Alto","Desde":"95"}],"rev":2}, d' && ok "edita las reglas y los niveles de la agencia"
KB=0; for J in "$JD" "$JC"; do test "$(getc "$J" kpis)" = 403 && test "$(getc "$J" 'kpis_historial&tipo=metrica&ref=LUC-M01')" = 403 || KB=1; done; test $KB = 0 && ! get "$JD" 'sync&v=0' | tiene 'Regla nueva' && ok "y con datos cargados siguen sin salir para quien no administra"

ESPERADOS=$(grep -cE '&& ok "[[:alpha:]]' "$0")
if [ "$N" != "$ESPERADOS" ]; then echo "✗ Pasaron $N de $ESPERADOS pruebas"; exit 1; fi
echo "Friday OK ($N pruebas)"
