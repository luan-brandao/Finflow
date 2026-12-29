#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

timestamp="${1:-}"
if [ -z "$timestamp" ]; then
  echo "Uso: ./scripts/restore.sh <timestamp>  (ex.: 20261229-181816)"
  ls backups/ 2>/dev/null || true
  exit 1
fi

for spec in "postgres finflow_users" "postgres-finance finflow_finance" "postgres-finance finflow_notifications"; do
  set -- $spec
  file="backups/$2-${timestamp}.dump"
  if [ ! -f "$file" ]; then
    echo "Arquivo nao encontrado: $file"
    exit 1
  fi
done

read -r -p "Restaurar o backup ${timestamp} apaga os dados atuais dos tres bancos. Continuar? [s/N] " answer
case "$answer" in
  s|S) ;;
  *) echo "Cancelado."; exit 0 ;;
esac

for spec in "postgres finflow_users" "postgres-finance finflow_finance" "postgres-finance finflow_notifications"; do
  set -- $spec
  service=$1
  database=$2
  echo "Restaurando ${database}..."
  docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T "$service" \
    pg_restore -U postgres --clean --if-exists -d "$database" < "backups/${database}-${timestamp}.dump"
done

echo "Restauracao concluida (${timestamp})."
