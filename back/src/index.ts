import express from "express";
import envData from "./config/envData";
import routes from "./api/routes";
import cors from "cors";
import prisma from "../prisma";
import StoragePaths from "./config/storagePaths";
import errorMiddleware from "./api/middleware/error.middleware";

const app = express();

app.use(cors());

app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ extended: true, limit: "20mb" }));
app.use(StoragePaths.uploadsRoute, express.static(StoragePaths.getUploadsRootDir(), { fallthrough: false }));

app.use(routes);
app.use((_req, res) => res.type("text/plain").status(404).send("Rota não encontrada"));
app.use(errorMiddleware);

void prisma.$connect().catch(() => console.warn("Nao foi possivel aquecer o pool SQL Server na inicializacao."));
app.listen(envData.apiPort, () => console.info(`Rodando na porta ${envData.apiPort}`));
