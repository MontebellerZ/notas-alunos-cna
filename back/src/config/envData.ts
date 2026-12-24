import "dotenv/config";

const getEnv = {
  CNA_URL: process.env.CNA_URL,
  API_PORT: process.env.API_PORT,
  JWT_SECRET: process.env.JWT_SECRET,
  DATABASE_URL: process.env.DATABASE_URL,
};

const naoEncontrados = Object.entries(getEnv)
  .filter(([_, v]) => !v)
  .map(([k, _]) => k);

if (naoEncontrados.length) {
  throw new Error(`Valores não definidos no .env: ${naoEncontrados.join(", ")}`);
}

const envData = {
  cnaUrl: getEnv.CNA_URL!,
  apiPort: getEnv.API_PORT!,
  jwtSecret: getEnv.JWT_SECRET!,
  databaseUrl: getEnv.DATABASE_URL!,
};

export default envData;
