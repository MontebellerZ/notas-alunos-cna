import { PrismaMssql } from "@prisma/adapter-mssql";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL nao configurada");

const adapter = new PrismaMssql({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

export default prisma;
