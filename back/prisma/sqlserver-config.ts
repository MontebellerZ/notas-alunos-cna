export function parseSqlServerConfig(url: string, idleTimeout = "300000") {
  const endpoint = /^sqlserver:\/\/([^;:]+)(?::([^;]*))?(?:;|$)/.exec(url);
  if (!endpoint || !endpoint[1].trim()) {
    throw new Error("DATABASE_URL: informe o servidor no formato sqlserver://host:porta");
  }

  const portText = endpoint[2]?.trim() ?? "1433";
  const port = Number(portText);
  if (!/^\d+$/.test(portText) || port < 1 || port > 65535) {
    throw new Error("DATABASE_URL: porta SQL Server invalida");
  }

  const parameter = /\s*([^;=]+)=(?:\s*\{([^{}]*)\}\s*|(?!\s*\{)([^;]*))(?:;|$)/y;
  const values = new Map<string, string>();
  for (let position = endpoint[0].length; position < url.length;) {
    if (url[position] === ";") {
      position++;
      continue;
    }
    parameter.lastIndex = position;
    const match = parameter.exec(url);
    const key = match?.[1].trim().toLowerCase();
    if (!match || !key) throw new Error("DATABASE_URL: parametro SQL Server malformado");
    if (values.has(key)) throw new Error("DATABASE_URL: parametro SQL Server duplicado");
    values.set(key, match[2] ?? match[3].trim());
    position = parameter.lastIndex;
  }

  function required(key: string, ...aliases: string[]) {
    const value = [key, ...aliases].map((name) => values.get(name)).find((entry) => entry !== undefined);
    if (!value) throw new Error(`DATABASE_URL: parametro obrigatorio ausente: ${key}`);
    return value;
  }

  const idleTimeoutMillis = Number(idleTimeout);
  if (!/^\d+$/.test(idleTimeout) || !Number.isSafeInteger(idleTimeoutMillis) || idleTimeoutMillis < 1) {
    throw new Error("SQL_POOL_IDLE_TIMEOUT_MS: informe um inteiro positivo");
  }

  return {
    server: endpoint[1].trim(),
    port,
    database: required("database", "initial catalog"),
    user: required("user", "username", "uid", "userid"),
    password: required("password", "pwd"),
    options: {
      encrypt: (values.get("encrypt") ?? "true").toLowerCase() === "true",
      trustServerCertificate: values.get("trustservercertificate")?.toLowerCase() === "true",
    },
    pool: { min: 2, max: 10, idleTimeoutMillis },
  };
}
