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
app_password='CiOnly-App-Password-658!'
export DATABASE_URL="sqlserver://sqlserver:1433;database=notas_cna_ci;user=sa;password=${MSSQL_SA_PASSWORD};encrypt=true;trustServerCertificate=true"
export JWT_SECRET='ci-only-fake-jwt-secret'
export CNA_URL='https://example.invalid'
export API_PORT=8080
export UPLOADS_DIR=/data/uploads

if [[ -n "${GITHUB_ACTIONS:-}" ]]; then
  echo "::add-mask::$MSSQL_SA_PASSWORD"
  echo "::add-mask::$app_password"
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

docker exec "$sql_id" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa \
  -P "$MSSQL_SA_PASSWORD" -C -b -Q "CREATE LOGIN notas_cna_ci_app WITH PASSWORD = '${app_password}'"
docker exec "$sql_id" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa \
  -P "$MSSQL_SA_PASSWORD" -C -b -d notas_cna_ci -Q "CREATE USER notas_cna_ci_app FOR LOGIN notas_cna_ci_app"
export DATABASE_URL="sqlserver://sqlserver:1433;database=notas_cna_ci;user=notas_cna_ci_app;password=${app_password};encrypt=true;trustServerCertificate=true"
if [[ -n "${GITHUB_ACTIONS:-}" ]]; then echo "::add-mask::$DATABASE_URL"; fi

api_id=$(docker run -d --network "$network_id" -e DATABASE_URL -e JWT_SECRET \
  -e CNA_URL -e API_PORT -e UPLOADS_DIR -e SQL_POOL_IDLE_TIMEOUT_MS=1000 "$image")

app_sessions() {
  docker exec "$sql_id" /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa \
    -P "$MSSQL_SA_PASSWORD" -C -b -h -1 -W -Q "
      SET NOCOUNT ON;
      SELECT COALESCE(STRING_AGG(CONCAT(session_id, ':', CONVERT(varchar(23), login_time, 121)), ',')
        WITHIN GROUP (ORDER BY session_id), '')
      FROM sys.dm_exec_sessions
      WHERE original_login_name = 'notas_cna_ci_app' AND is_user_process = 1 AND status = 'sleeping';"
}

# Verify startup opens two sessions without relying on health requests to warm the pool.
for (( attempt=1; attempt<=60; attempt++ )); do
  sessions_before=$(app_sessions)
  IFS=, read -r -a sessions <<< "$sessions_before"
  if (( ${#sessions[@]} >= 2 )); then break; fi
  sleep 2
done
if (( ${#sessions[@]} < 2 )); then
  echo "A API nao abriu duas sessoes SQL Server ociosas na inicializacao." >&2
  exit 1
fi

sleep 35
sessions_after=$(app_sessions)
if [[ "$sessions_after" != "$sessions_before" ]]; then
  echo "A API nao manteve as sessoes SQL Server apos 35 s: antes=[$sessions_before], depois=[$sessions_after]." >&2
  exit 1
fi
echo "Pool SQL Server preservou as mesmas sessoes apos 35 s ocioso: $sessions_after."

ready=false
for (( attempt=1; attempt<=60; attempt++ )); do
  if docker exec "$api_id" node -e \
    'fetch("http://127.0.0.1:8080/health/db", { signal: AbortSignal.timeout(4000) }).then(async r => { if (r.status !== 200 || await r.text() !== "{\"status\":\"ok\"}") process.exit(1); }).catch(() => process.exit(1))' \
    >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 2
done
if [[ "$ready" != true ]]; then
  echo "API nao respondeu 200 OK em /health/db." >&2
  exit 1
fi

echo "Migration aplicada e /health/db respondeu 200 OK."

check_http() {
  local method="$1" path="$2" expected="$3" body="${4:-}" authorization="${5:-}" expected_body="${6:-}" timeout="${7:-30000}"
  docker exec "$api_id" node -e '
    const [method, path, expected, body, authorization, expectedBody, timeout] = process.argv.slice(1);
    const headers = {};
    if (body) headers["Content-Type"] = "application/json";
    if (authorization) headers.Authorization = authorization;
    const requestBody = body === "__oversized__"
      ? JSON.stringify({ data: "x".repeat(21 * 1024 * 1024) })
      : body || undefined;
    const start = performance.now();
    fetch(`http://127.0.0.1:8080${path}`, {
      method, headers, body: requestBody, signal: AbortSignal.timeout(Number(timeout)),
    }).then(async response => {
      const text = await response.text();
      if (response.status !== Number(expected)) {
        console.error(`${method} ${path}: status ${response.status}, esperado ${expected}`);
        process.exitCode = 1;
      } else if ((response.headers.get("content-type") || "").startsWith("text/html")) {
        console.error(`${method} ${path}: resposta HTML inesperada`);
        process.exitCode = 1;
      } else if (expectedBody && text !== expectedBody) {
        console.error(`${method} ${path}: mensagem inesperada`);
        process.exitCode = 1;
      } else if (path.startsWith("/health") &&
        (!(response.headers.get("content-type") || "").startsWith("application/json") ||
         response.headers.get("cache-control") !== "no-store")) {
        console.error(`${method} ${path}: headers inesperados`);
        process.exitCode = 1;
      } else if (performance.now() - start > Number(timeout)) {
        console.error(`${method} ${path}: tempo limite excedido`);
        process.exitCode = 1;
      } else {
        console.log(`${method} ${path}: ${response.status}`);
      }
    }).catch(error => {
      console.error(`${method} ${path}: ${error.message}`);
      process.exitCode = 1;
    });
  ' "$method" "$path" "$expected" "$body" "$authorization" "$expected_body" "$timeout"
}

check_http GET /health 200 "" "" '{"status":"ok"}'
check_http GET /health/db 200 "" "" '{"status":"ok"}'
check_http GET /turma 401 "" "" "Token não informado."
check_http GET /turma 401 "" "Bearer invalido" "Token inválido ou expirado."
check_http GET /uploads/nao-existe.png 404 "" "" "Recurso não encontrado"
check_http POST /usuario/login 400 "{" "" "Requisição inválida"
check_http POST /usuario/login 413 "__oversized__" "" "Corpo da requisição muito grande"

token=$(docker exec "$api_id" node -e \
  'console.log(require("jsonwebtoken").sign({ id: 1, email: "ci@example.invalid" }, process.env.JWT_SECRET))')
if [[ -n "${GITHUB_ACTIONS:-}" ]]; then echo "::add-mask::$token"; fi
check_http GET /nao-existe 404 "" "Bearer $token" "Rota não encontrada"

docker stop "$sql_id" >/dev/null
check_http GET /health 200 "" "" '{"status":"ok"}'
check_http GET /health/db 503 "" "" '{"status":"fail"}' 5000
