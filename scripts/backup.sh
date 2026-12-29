#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p backups

timestamp=$(date +%Y%m%d-%H%M%S)

for spec in "postgres finflow_users" "postgres-finance finflow_finance" "postgres-finance finflow_notifications"; do
  set -- $spec
  service=$1
  database=$2
  file="backups/${database}-${timestamp}.dump"
  echo "Backup de ${database}..."
  docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T "$service" \
    pg_dump -U postgres -Fc "$database" > "$file"
done

find backups -name '*.dump' -mtime +14 -delete

echo "Backup concluido em backups/ (${timestamp})"
