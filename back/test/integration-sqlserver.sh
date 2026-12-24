#!/usr/bin/env bash
set -euo pipefail

image="${1:?Informe a imagem da API}"
suffix="$$-${RANDOM}"
network_id=""
sql_id=""
api_id=""

cleanup() {
  local status=$?
  if (( status != 0 )); then
    if [[ -n "$sql_id" ]]; then
      echo "Logs do SQL Server:"
      docker logs "$sql_id" || true
    fi
    if [[ -n "$api_id" ]]; then
      echo "Logs da API:"
      docker logs "$api_id" || true
    fi
  fi
  if [[ -n "$api_id" ]]; then docker rm -f "$api_id" >/dev/null || true; fi
  if [[ -n "$sql_id" ]]; then docker rm -f "$sql_id" >/dev/null || true; fi
  if [[ -n "$network_id" ]]; then docker network rm "$network_id" >/dev/null || true; fi
}
trap cleanup EXIT

export MSSQL_SA_PASSWORD='CiOnly-Strong-Password-987!'
export DATABASE_URL="sqlserver://sqlserver:1433;database=notas_cna_ci;user=sa;password=${MSSQL_SA_PASSWORD};encrypt=true;trustServerCertificate=true"
export JWT_SECRET='ci-only-fake-jwt-secret'
export CNA_URL='https://example.invalid'
export API_PORT=8080
export UPLOADS_DIR=/data/uploads

if [[ -n "${GITHUB_ACTIONS:-}" ]]; then
  echo "::add-mask::$MSSQL_SA_PASSWORD"
  echo "::add-mask::$JWT_SECRET"
  echo "::add-mask::$DATABASE_URL"
fi

network_id=$(docker network create "notas-cna-ci-${suffix}")
sql_id=$(docker run -d --network "$network_id" --network-alias sqlserver \
  -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD mcr.microsoft.com/mssql/server:2025-latest)

ready=false
for (( attempt=1; attempt<=120; attempt++ )); do
  if docker exec "$sql_id" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa \
    -P "$MSSQL_SA_PASSWORD" -C -b -Q "SELECT 1" >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 5
done
if [[ "$ready" != true ]]; then
  echo "SQL Server nao ficou pronto." >&2
  exit 1
fi

docker exec "$sql_id" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa \
  -P "$MSSQL_SA_PASSWORD" -C -b -Q "CREATE DATABASE notas_cna_ci"

docker run --rm --network "$network_id" -e DATABASE_URL \
  --entrypoint node_modules/.bin/prisma "$image" migrate deploy

api_id=$(docker run -d --network "$network_id" -e DATABASE_URL -e JWT_SECRET \
  -e CNA_URL -e API_PORT -e UPLOADS_DIR "$image")

ready=false
for (( attempt=1; attempt<=60; attempt++ )); do
  if docker exec "$api_id" node -e \
    'fetch("http://127.0.0.1:8080/health", { signal: AbortSignal.timeout(2000) }).then(async r => { if (r.status !== 200 || await r.text() !== "OK") process.exit(1); }).catch(() => process.exit(1))' \
    >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 2
done
if [[ "$ready" != true ]]; then
  echo "API nao respondeu 200 OK em /health." >&2
  exit 1
fi

echo "Migration aplicada e /health respondeu 200 OK."
