#!/usr/bin/env bash
# NeuroBridge · respaldo cifrado de la base de datos.
#
# Saca un volcado de PostgreSQL del contenedor `neurobridge-db` y lo cifra con GPG (AES-256, con
# comprobación de integridad). El archivo cifrado no se puede leer sin RESPALDO_CLAVE.
#
# Uso (Git Bash, desde la raíz del proyecto):
#   bash ops/backup/respaldo_cifrado.sh                    # crea un respaldo y borra los viejos
#   bash ops/backup/respaldo_cifrado.sh verificar ARCHIVO  # comprueba que se descifra y que está completo
#   bash ops/backup/respaldo_cifrado.sh restaurar ARCHIVO  # REEMPLAZA la base por la del respaldo (pide confirmación)
#
# Variables (del entorno o del .env de la raíz):
#   RESPALDO_CLAVE   frase para cifrar. Obligatoria. Guárdala fuera del equipo.
#   RESPALDO_DIAS    días que se conservan los respaldos (por defecto 14).
#   RESPALDO_DIR     carpeta de salida (por defecto ops/backup/respaldos, ignorada por Git).
#   POSTGRES_USER, POSTGRES_DB, y NB_CONTENEDOR (por defecto neurobridge-db).
#
# IMPORTANTE: la condición del niño y las notas van cifradas con CONDICION_KEY / CIFRADO_KEY.
# Sin el .env original, un respaldo restaurado no puede descifrarlas. Guarda una copia del .env
# en un lugar seguro y distinto del respaldo.
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="$RAIZ/.env"

leer() {  # leer NOMBRE [por_defecto]: primero el entorno, luego el .env
  local nombre="$1" defecto="${2:-}" valor="${!1:-}"
  if [[ -z "$valor" && -f "$ENV_FILE" ]]; then
    valor="$(grep -E "^${nombre}=" "$ENV_FILE" | tail -n1 | cut -d= -f2- | tr -d '\r' || true)"
    valor="${valor%\"}"; valor="${valor#\"}"
  fi
  printf '%s' "${valor:-$defecto}"
}

fallo() { echo "ERROR: $*" >&2; exit 1; }

CONTENEDOR="$(leer NB_CONTENEDOR neurobridge-db)"
PG_USER="$(leer POSTGRES_USER neurobridge)"
PG_DB="$(leer POSTGRES_DB neurobridge)"
DIAS="$(leer RESPALDO_DIAS 14)"
DIR="$(leer RESPALDO_DIR "$RAIZ/ops/backup/respaldos")"
CLAVE="$(leer RESPALDO_CLAVE)"

command -v docker >/dev/null || fallo "no se encuentra docker"
command -v gpg >/dev/null || fallo "no se encuentra gpg (viene con Git Bash)"
[[ -n "$CLAVE" ]] || fallo "falta RESPALDO_CLAVE en el .env o en el entorno"
[[ ${#CLAVE} -ge 16 ]] || fallo "RESPALDO_CLAVE debe tener al menos 16 caracteres"
[[ "$DIAS" =~ ^[0-9]+$ ]] || fallo "RESPALDO_DIAS debe ser un número"
docker inspect -f '{{.State.Running}}' "$CONTENEDOR" 2>/dev/null | grep -q true \
  || fallo "el contenedor $CONTENEDOR no está corriendo (docker compose up -d db)"

cifrar()    { gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
                  --symmetric --cipher-algo AES256 --s2k-digest-algo SHA512 --s2k-count 65011712 \
                  --compress-algo none "$@" 3<<<"$CLAVE"; }
descifrar() { gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt "$@" 3<<<"$CLAVE"; }

crear() {
  mkdir -p "$DIR"
  chmod 700 "$DIR" 2>/dev/null || true
  local fecha destino tmp
  fecha="$(date +%Y%m%d_%H%M%S)"
  destino="$DIR/neurobridge_${fecha}.dump.gpg"
  tmp="$destino.parcial"
  trap 'rm -f "$tmp"' EXIT

  echo "Respaldando $PG_DB desde $CONTENEDOR..."
  # Formato custom (-Fc): comprimido y restaurable tabla por tabla con pg_restore.
  docker exec "$CONTENEDOR" pg_dump -U "$PG_USER" -d "$PG_DB" -Fc --no-owner --no-privileges \
    | cifrar --output "$tmp"
  [[ -s "$tmp" ]] || fallo "el respaldo quedó vacío"
  mv "$tmp" "$destino"
  trap - EXIT
  sha256sum "$destino" > "$destino.sha256"
  echo "Listo: $destino ($(du -h "$destino" | cut -f1))"

  # Conservar solo los últimos RESPALDO_DIAS días
  find "$DIR" -maxdepth 1 -name 'neurobridge_*.dump.gpg*' -type f -mtime +"$DIAS" -print -delete \
    | sed 's/^/Borrado por antiguo: /'
}

verificar() {
  local archivo="${1:-}"
  [[ -f "$archivo" ]] || fallo "no existe el archivo: $archivo"
  if [[ -f "$archivo.sha256" ]]; then
    (cd "$(dirname "$archivo")" && sha256sum -c --quiet "$(basename "$archivo").sha256") \
      || fallo "la suma SHA-256 no coincide: el archivo está dañado"
  fi
  local tablas
  tablas="$(descifrar "$archivo" | docker exec -i "$CONTENEDOR" pg_restore --list | grep -c ' TABLE DATA ' || true)"
  [[ "$tablas" -gt 0 ]] || fallo "no se pudo leer el respaldo (¿clave equivocada?)"
  echo "Correcto: se descifra y contiene $tablas tablas con datos."
}

restaurar() {
  local archivo="${1:-}"
  verificar "$archivo"
  echo
  echo "ATENCIÓN: se BORRARÁ el contenido actual de la base '$PG_DB' y se reemplazará por el respaldo."
  echo "Antes de seguir, conviene crear un respaldo del estado actual (corre este script sin argumentos)."
  read -r -p "Escribe RESTAURAR para continuar: " ok
  [[ "$ok" == "RESTAURAR" ]] || { echo "Cancelado."; exit 0; }
  descifrar "$archivo" \
    | docker exec -i "$CONTENEDOR" pg_restore -U "$PG_USER" -d "$PG_DB" --clean --if-exists --no-owner --single-transaction
  echo "Restaurado. Arranca el backend con el MISMO .env del respaldo para que las notas se puedan leer."
}

case "${1:-crear}" in
  crear)     crear ;;
  verificar) verificar "${2:-}" ;;
  restaurar) restaurar "${2:-}" ;;
  *)         fallo "uso: $0 [crear | verificar ARCHIVO | restaurar ARCHIVO]" ;;
esac
