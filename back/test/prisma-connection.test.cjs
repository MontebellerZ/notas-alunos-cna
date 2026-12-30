const assert = require("node:assert/strict");
const { test } = require("node:test");
const sql = require(require.resolve("mssql", {
  paths: [require.resolve("@prisma/adapter-mssql")],
}));
const { parseSqlServerConfig } = require("../dist/prisma/sqlserver-config");
const databaseUrl =
  "sqlserver://sqlserver:1433;database=notas;user=teste;password=senha-ficticia;encrypt=true;trustServerCertificate=true";

test("interpreta o formato atual de DATABASE_URL", () => {
  assert.deepEqual(parseSqlServerConfig(databaseUrl), {
    server: "sqlserver", port: 1433, database: "notas", user: "teste", password: "senha-ficticia",
    options: { encrypt: true, trustServerCertificate: true },
    pool: { min: 2, max: 10, idleTimeoutMillis: 300000 },
  });
});

test("aceita aliases, porta padrao e valores com ponto e virgula e igual entre chaves", () => {
  for (const alias of ["uid", "userid", "username"]) {
    const config = parseSqlServerConfig(
      `sqlserver://sqlserver; Initial Catalog = {notas;ci};${alias}={teste};PWD= { senha;a=b };Encrypt=FALSE;TrustServerCertificate={True}`,
      "1000",
    );
    assert.equal(config.port, 1433);
    assert.equal(config.database, "notas;ci");
    assert.equal(config.user, "teste");
    assert.equal(config.password, " senha;a=b ");
    assert.deepEqual(config.options, { encrypt: false, trustServerCertificate: true });
    assert.equal(config.pool.idleTimeoutMillis, 1000);
  }
});

test("rejeita campos obrigatorios ausentes sem expor a senha", () => {
  assert.throws(() => parseSqlServerConfig(databaseUrl.replace("sqlserver:1433", "")), /DATABASE_URL: informe o servidor/);
  for (const key of ["database", "user", "password"]) {
    const incomplete = databaseUrl.replace(new RegExp(`;${key}=[^;]+`), "");
    assert.throws(() => parseSqlServerConfig(incomplete), {
      message: `DATABASE_URL: parametro obrigatorio ausente: ${key}`,
    });
  }
});

test("rejeita porta, valor entre chaves e timeout invalidos sem expor a URL", () => {
  assert.throws(() => parseSqlServerConfig(databaseUrl.replace(":1433", ":1433x")), /porta SQL Server invalida/);
  assert.throws(() => parseSqlServerConfig(databaseUrl.replace("password=", "password={")), {
    message: "DATABASE_URL: parametro SQL Server malformado",
  });
  assert.throws(() => parseSqlServerConfig(databaseUrl, "0"), /SQL_POOL_IDLE_TIMEOUT_MS/);
});

test("Prisma abre duas conexoes antes de devolver o pool aquecido", async (t) => {
  process.env.DATABASE_URL = databaseUrl;

  const connect = t.mock.method(sql.ConnectionPool.prototype, "connect", async function () {
    return this;
  });
  t.mock.method(sql.ConnectionPool.prototype, "close", async function () {});
  const events = [];
  t.mock.method(sql.Transaction.prototype, "begin", async () => events.push("begin"));
  t.mock.method(sql.Transaction.prototype, "rollback", async () => events.push("rollback"));

  const prisma = require("../dist/prisma").default;
  try {
    await prisma.$connect();
    assert.equal(connect.mock.callCount(), 1);
    assert.deepEqual(connect.mock.calls[0].this.config.pool, { min: 2, max: 10, idleTimeoutMillis: 300000 });
    assert.deepEqual(events, ["begin", "begin", "rollback", "rollback"]);
  } finally {
    await prisma.$disconnect();
  }
});
