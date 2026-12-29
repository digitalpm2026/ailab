#!/usr/bin/env bash
# Prueba el panel /admin con PHP y un Brevo simulado. Falla si algo no responde como debe.
set -euo pipefail
RAIZ=$(pwd); TMP=$(mktemp -d); PRIV="$TMP/privado"; mkdir -p "$PRIV"
HASH=$(php -r 'echo password_hash("clave-correcta", PASSWORD_BCRYPT);')
ADMIN_USUARIOS="prueba:$HASH" BREVO_API_KEY="clave-de-prueba" php .github/scripts/config-admin.php "$PRIV/admin-config.php"
python3 .github/scripts/brevo-simulado.py 8901 & SIM=$!
AILAB_ORIGEN="http://127.0.0.1:8900" AILAB_PRIVADO_DIR="$PRIV" BREVO_BASE="http://127.0.0.1:8901/v3" php -d opcache.enable=0 -d opcache.enable_cli=0 -S 127.0.0.1:8900 -t "$RAIZ" >"$TMP/php.log" 2>&1 & SRV=$!
trap 'kill $SIM $SRV 2>/dev/null; cat "$TMP/php.log"' EXIT
sleep 1
B=http://127.0.0.1:8900/admin; J="$TMP/cookies"
csrf() { grep -o 'name="csrf" value="[^"]*"' | head -1 | sed 's/.*value="//;s/"//'; }
N=0; ok() { N=$((N+1)); echo "✓ $1"; }

# Sin sesión, la API no entrega datos
test "$(curl -s -o /dev/null -w '%{http_code}' "$B/api.php?accion=listas")" = 401 && ok "API cerrada sin sesión"

# Contraseña incorrecta
T=$(curl -s -c "$J" -b "$J" "$B/" | csrf)
curl -s -c "$J" -b "$J" --data-urlencode "csrf=$T" -d accion=entrar -d usuario=prueba -d clave=mala "$B/" | grep -q 'Usuario o contraseña incorrectos' && ok "rechaza clave incorrecta"

# Acceso correcto
T=$(curl -s -c "$J" -b "$J" "$B/" | csrf)
curl -s -c "$J" -b "$J" -o /dev/null --data-urlencode "csrf=$T" -d accion=entrar -d usuario=Prueba -d clave=clave-correcta "$B/"
P=$(curl -s -c "$J" -b "$J" "$B/")
echo "$P" | grep -q 'id="panel"' && ok "entra con la clave correcta"
X=$(echo "$P" | grep -o 'data-csrf="[^"]*"' | sed 's/.*="//;s/"//')

test "$(curl -s -o /dev/null -w '%{http_code}' -b "$J" "$B/api.php?accion=listas")" = 403 && ok "API exige token CSRF"
curl -s -b "$J" -H "X-CSRF: $X" "$B/api.php?accion=listas" | python3 -c 'import json,sys; d=json.load(sys.stdin); assert d["predeterminada"]==7 and len(d["listas"])==2, d' && ok "listas (elige la de AI Lab)"
curl -s -b "$J" -H "X-CSRF: $X" "$B/api.php?accion=suscriptores&lista=7" | python3 -c 'import json,sys; c=json.load(sys.stdin)["contactos"]; assert len(c)==639 and sum(x["baja"] for x in c)>0, len(c)' && ok "suscriptores con paginación (639)"
curl -s -b "$J" -H "X-CSRF: $X" "$B/api.php?accion=envios" | python3 -c 'import json,sys; e=json.load(sys.stdin)["envios"][0]; assert e["clics"]==61 and e["rebotes"]==10 and e["listas"]==[7], e' && ok "métricas de envíos"

# Medición del sitio y encuesta (rutas públicas)
O="Origin: http://127.0.0.1:8900"; UA="User-Agent: Mozilla/5.0 (prueba)"
M=http://127.0.0.1:8900/api
test "$(curl -s -o /dev/null -w '%{http_code}' -H "$UA" -H "Origin: https://otro.com" -d '{"t":"vista","p":"/"}' "$M/m.php")" = 403 && ok "medición rechaza otros sitios"
test "$(curl -s -o /dev/null -w '%{http_code}' -H "$O" -H "User-Agent: Googlebot" -d '{"t":"vista","p":"/"}' "$M/m.php")" = 204 && ok "ignora robots"
for i in 1 2 3; do curl -s -o /dev/null -H "$O" -H "$UA" -d '{"t":"vista","p":"/analisis-x.html","ti":"Artículo X","us":"brevo","uc":"ailab_semanal_01","d":"m"}' "$M/m.php"; done
curl -s -o /dev/null -H "$O" -H "$UA" -d '{"t":"vista","p":"/","r":"linkedin.com","d":"e"}' "$M/m.php"
curl -s -o /dev/null -H "$O" -H "$UA" -d '{"t":"clic","p":"/","et":"Suscribirse gratis","h":"#suscribirse","s":"inicio"}' "$M/m.php"
curl -s -o /dev/null -H "$O" -H "$UA" -d '{"t":"lectura","p":"/analisis-x.html","pr":40,"sg":30}' "$M/m.php"
curl -s -o /dev/null -H "$O" -H "$UA" -d '{"t":"lectura","p":"/analisis-x.html","pr":90,"sg":95}' "$M/m.php"
test "$(curl -s -o /dev/null -w '%{http_code}' -H "$O" -H "$UA" -d '{"id":"abc12345","ed":"01","util":"mucho","paso":"voto"}' "$M/encuesta.php")" = 200 && ok "encuesta guarda el voto"
curl -s -o /dev/null -H "$O" -H "$UA" -d '{"id":"abc12345","ed":"01","util":"algo","paso":"completa","nps":9,"temas":["casos","x"],"com":"Muy útil <b>"}' "$M/encuesta.php"
curl -s -o /dev/null -H "$O" -H "$UA" -d '{"id":"zzz99999","ed":"01","util":"poco","paso":"voto"}' "$M/encuesta.php"
test "$(curl -s -o /dev/null -w '%{http_code}' -H "$O" -H "$UA" -d '{"id":"q","util":"mucho"}' "$M/encuesta.php")" = 400 && ok "encuesta valida los datos"
test "$(curl -s -o /dev/null -w '%{http_code}' "$M/_base.php")" != 500 && ok "archivo interno sin salida"
curl -s -b "$J" -H "X-CSRF: $X" "$B/api.php?accion=sitio&dias=7" | python3 -c '
import json,sys; d=json.load(sys.stdin)
assert d["vistas"]==4 and d["clics"]==1, d
a=[p for p in d["paginas"] if p["p"]=="/analisis-x.html"][0]
assert a["vistas"]==3 and a["lectura"]==90 and a["segundos"]==95 and a["titulo"]=="Artículo X", a
assert d["fuentes"]["brevo"]==3 and d["fuentes"]["linkedin.com"]==1 and d["campanas"]["ailab_semanal_01"]==3, d["fuentes"]
assert d["dispositivos"]=={"m":3,"e":1} and d["clics_top"][0]["etiqueta"]=="Suscribirse gratis"' && ok "panel: datos del sitio"
curl -s -b "$J" -H "X-CSRF: $X" "$B/api.php?accion=encuesta&dias=30" | python3 -c '
import json,sys; d=json.load(sys.stdin)
assert d["respuestas"]==2 and d["completas"]==1 and d["util"]=={"mucho":0,"algo":1,"poco":1}, d
assert d["nps"]["puntaje"]==100 and d["temas"]=={"casos":1} and d["comentarios"][0]["texto"]=="Muy útil <b>", d' && ok "panel: encuesta"
curl -s -b "$J" -H "X-CSRF: $X" "$B/api.php?accion=enlaces&campana=3" | python3 -c '
import json,sys; e=json.load(sys.stdin)["enlaces"]; assert e[0]["clics"]==40 and e[1]["clics"]==12, e' && ok "panel: clics por enlace del correo"

# Cerrar sesión
curl -s -c "$J" -b "$J" -o /dev/null --data-urlencode "csrf=$X" -d accion=salir "$B/"
test "$(curl -s -o /dev/null -w '%{http_code}' -b "$J" -H "X-CSRF: $X" "$B/api.php?accion=listas")" = 401 && ok "cierra sesión"

# Clave de Brevo inválida → error claro
sed -i.bak "s/clave-de-prueba/otra/" "$PRIV/admin-config.php"
T=$(curl -s -c "$J" -b "$J" "$B/" | csrf)
curl -s -c "$J" -b "$J" -o /dev/null --data-urlencode "csrf=$T" -d accion=entrar -d usuario=prueba -d clave=clave-correcta "$B/"
X=$(curl -s -c "$J" -b "$J" "$B/" | grep -o 'data-csrf="[^"]*"' | sed 's/.*="//;s/"//')
curl -s -b "$J" -H "X-CSRF: $X" "$B/api.php?accion=listas" | grep -q '"brevo_key"' && ok "avisa si la clave de Brevo no sirve"
# --- Contratos: quién puede entrar al generador (lista en la carpeta privada) ---
C="$B/contratos.php"; LISTA="$PRIV/contratos-acceso/lista.json"
test "$(curl -s -o /dev/null -w '%{http_code}' "$C")" = 303 && ok "la lista de contratos exige sesión"
test "$(curl -s -o /dev/null -w '%{http_code}' -d accion=agregar -d nombre=X --data-urlencode "correo=x@example.com" "$C")" = 303 && test ! -f "$LISTA" && ok "sin sesión no se autoriza a nadie"
curl -s -b "$J" "$C" | grep -q 'Todavía nadie puede entrar' && ok "la lista de contratos empieza vacía"
T=$(curl -s -c "$J" -b "$J" "$C" | csrf)
lista() { curl -s -L -c "$J" -b "$J" --data-urlencode "csrf=$T" "$@" "$C"; }
lista -d accion=agregar -d nombre=Ana --data-urlencode "correo=Ana@Example.com" | grep -q 'ya puede entrar al generador' && ok "autoriza a una persona"
python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); assert [p["correo"] for p in d]==["ana@example.com"] and d[0]["nombre"]=="Ana" and d[0]["por"]=="prueba", d' "$LISTA" && ok "guarda la lista con el correo en minúsculas"
test -f "$PRIV/contratos-acceso/.htaccess" && ok "protege la carpeta de la lista"
lista -d accion=agregar -d nombre=Otra --data-urlencode "correo=ana@example.com" | grep -q 'Ya está en la lista' && ok "no repite personas en la lista"
lista -d accion=agregar -d nombre=Mal -d correo=no-es-correo | grep -q 'Escriba un correo válido' && ok "valida el correo de la lista"
curl -s -L -c "$J" -b "$J" -d csrf=malo -d accion=agregar -d nombre=X --data-urlencode "correo=x@example.com" "$C" | grep -q 'estuvo abierta mucho tiempo' && ! grep -q 'x@example.com' "$LISTA" && ok "la lista rechaza formularios falsos"
lista -d accion=agregar -d 'nombre=<b>Luis</b>' --data-urlencode "correo=luis@example.com" >/dev/null; curl -s -b "$J" "$C" | grep -q '&lt;b&gt;Luis&lt;/b&gt;' && ok "muestra los nombres como texto"
lista -d accion=quitar --data-urlencode "correo=ana@example.com" | grep -q 'Ya no puede entrar' && ! grep -q 'ana@example.com' "$LISTA" && grep -q 'luis@example.com' "$LISTA" && ok "quita el acceso a una persona"
lista -d accion=quitar --data-urlencode "correo=ana@example.com" | grep -q 'ya no estaba en la lista' && ok "quitar dos veces no rompe nada"
ESPERADOS=$(grep -cE '&& ok "[[:alpha:]]' "$0")
if [ "$N" != "$ESPERADOS" ]; then echo "✗ Pasaron $N de $ESPERADOS pruebas"; exit 1; fi
echo "Panel OK ($N pruebas)"
