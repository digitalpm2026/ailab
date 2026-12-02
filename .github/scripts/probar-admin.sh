#!/usr/bin/env bash
# Prueba el panel /admin con PHP y un Brevo simulado. Falla si algo no responde como debe.
set -euo pipefail
RAIZ=$(pwd); TMP=$(mktemp -d); PRIV="$TMP/privado"; mkdir -p "$PRIV"
HASH=$(php -r 'echo password_hash("clave-correcta", PASSWORD_BCRYPT);')
ADMIN_USUARIOS="prueba:$HASH" BREVO_API_KEY="clave-de-prueba" php .github/scripts/config-admin.php "$PRIV/admin-config.php"
python3 .github/scripts/brevo-simulado.py 8901 & SIM=$!
AILAB_PRIVADO_DIR="$PRIV" BREVO_BASE="http://127.0.0.1:8901/v3" php -S 127.0.0.1:8900 -t "$RAIZ" >"$TMP/php.log" 2>&1 & SRV=$!
trap 'kill $SIM $SRV 2>/dev/null; cat "$TMP/php.log"' EXIT
sleep 1
B=http://127.0.0.1:8900/admin; J="$TMP/cookies"
csrf() { grep -o 'name="csrf" value="[^"]*"' | head -1 | sed 's/.*value="//;s/"//'; }
ok() { echo "✓ $1"; }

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

# Cerrar sesión
curl -s -c "$J" -b "$J" -o /dev/null --data-urlencode "csrf=$X" -d accion=salir "$B/"
test "$(curl -s -o /dev/null -w '%{http_code}' -b "$J" -H "X-CSRF: $X" "$B/api.php?accion=listas")" = 401 && ok "cierra sesión"

# Clave de Brevo inválida → error claro
sed -i.bak "s/clave-de-prueba/otra/" "$PRIV/admin-config.php"
T=$(curl -s -c "$J" -b "$J" "$B/" | csrf)
curl -s -c "$J" -b "$J" -o /dev/null --data-urlencode "csrf=$T" -d accion=entrar -d usuario=prueba -d clave=clave-correcta "$B/"
X=$(curl -s -c "$J" -b "$J" "$B/" | grep -o 'data-csrf="[^"]*"' | sed 's/.*="//;s/"//')
curl -s -b "$J" -H "X-CSRF: $X" "$B/api.php?accion=listas" | grep -q '"brevo_key"' && ok "avisa si la clave de Brevo no sirve"
echo "Panel OK"
