import { PrismaMssql } from "@prisma/adapter-mssql";
import { PrismaClient } from "@prisma/client";
import { parseSqlServerConfig } from "./sqlserver-config";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL nao configurada");

class WarmPrismaMssql extends PrismaMssql {
  override async connect() {
    const adapter = await super.connect();
    try {
      // Tarn's minimum only retains connections; hold the first while opening the second.
      const first = await adapter.startTransaction();
      try {
        const second = await adapter.startTransaction();
        await second.rollback();
      } finally {
        await first.rollback();
      }
      return adapter;
    } catch (error) {
      await adapter.dispose();
      throw error;
    }
  }
}

const adapter = new WarmPrismaMssql(parseSqlServerConfig(databaseUrl, process.env.SQL_POOL_IDLE_TIMEOUT_MS));
const prisma = new PrismaClient({ adapter });

export default prisma;
