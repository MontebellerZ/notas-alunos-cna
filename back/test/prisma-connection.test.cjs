const assert = require("node:assert/strict");
const { test, mock } = require("node:test");
const sql = require(require.resolve("mssql", {
  paths: [require.resolve("@prisma/adapter-mssql")],
}));

test("Prisma configura a conexao SQL Server a partir de DATABASE_URL", async (t) => {
  process.env.DATABASE_URL =
    "sqlserver://sqlserver:1433;database=notas;user=teste;password=senha-ficticia;encrypt=true;trustServerCertificate=true";

  const connect = mock.method(sql.ConnectionPool.prototype, "connect", async function () {
    return this;
  });
  mock.method(sql.ConnectionPool.prototype, "close", async function () {});
  t.after(() => mock.restoreAll());

  const prisma = require("../dist/prisma").default;
  try {
    await prisma.$connect();
    assert.equal(connect.mock.callCount(), 1);
    const config = connect.mock.calls[0].this.config;
    assert.equal(config.server, "sqlserver");
    assert.equal(config.database, "notas");
    assert.equal(config.user, "teste");
  } finally {
    await prisma.$disconnect();
  }
});
