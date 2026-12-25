const assert = require("node:assert/strict");
const Module = require("node:module");
const { before, after, test } = require("node:test");
const express = require("express");

process.env.DATABASE_URL = "sqlserver://localhost:1433;database=test;user=sa;password=fake;encrypt=true;trustServerCertificate=true";
process.env.JWT_SECRET = "fake-secret";
process.env.CNA_URL = "https://example.invalid";
process.env.API_PORT = "8080";

const prisma = { $queryRaw: async () => [] };
const prismaPath = require.resolve("../dist/prisma");
const prismaModule = new Module(prismaPath);
prismaModule.filename = prismaPath;
prismaModule.loaded = true;
prismaModule.exports = { __esModule: true, default: prisma };
require.cache[prismaPath] = prismaModule;
const routes = require("../dist/src/api/routes").default;
const app = express();
app.use(routes);

let server;
let baseUrl;
before(async () => {
  server = await new Promise((resolve) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

async function checkHealth(path, status, body) {
  const response = await fetch(`${baseUrl}${path}`, { signal: AbortSignal.timeout(5000) });
  assert.equal(response.status, status);
  assert.match(response.headers.get("content-type"), /^application\/json/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { status: body });
}

test("liveness nao consulta o banco; readiness consulta", async (t) => {
  const query = t.mock.method(prisma, "$queryRaw", async () => []);
  await checkHealth("/health", 200, "ok");
  assert.equal(query.mock.callCount(), 0);
  await checkHealth("/health/db", 200, "ok");
  assert.equal(query.mock.callCount(), 1);
});

test("erro do banco retorna 503 e nao vaza detalhes no log", async (t) => {
  t.mock.method(prisma, "$queryRaw", async () => { throw new Error(process.env.DATABASE_URL); });
  const log = t.mock.method(console, "warn", () => {});
  await checkHealth("/health/db", 503, "fail");
  assert.equal(log.mock.callCount(), 1);
  assert.ok(!JSON.stringify(log.mock.calls[0].arguments).includes(process.env.DATABASE_URL));
});

test("consulta pendente expira em tres segundos", async (t) => {
  t.mock.method(prisma, "$queryRaw", () => new Promise(() => {}));
  const log = t.mock.method(console, "warn", () => {});
  const start = performance.now();
  await checkHealth("/health/db", 503, "fail");
  const elapsed = performance.now() - start;
  assert.ok(elapsed >= 2900 && elapsed < 5000, `Tempo de resposta: ${elapsed} ms`);
  assert.equal(log.mock.callCount(), 1);
});
