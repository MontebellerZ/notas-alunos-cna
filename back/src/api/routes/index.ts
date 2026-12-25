import { Request, Response, Router } from "express";
import usuarioRoutes from "./usuario.route";
import turmaRoutes from "./turma.route";
import alunoRoutes from "./aluno.route";
import atividadeRoutes from "./atividade.route";
import atividadeItemRoutes from "./atividadeItem.route";
import notaRoutes from "./nota.route";
import notaItemRoutes from "./notaItem.route";
import dashboardRoutes from "./dashboard.route";
import { authMiddleware } from "../middleware/auth.middleware";
import prisma from "../../../prisma";

const routes = Router();

// Rotas públicas
routes.get("/health", (_req: Request, res: Response) => {
  res.set("Cache-Control", "no-store").status(200).json({ status: "ok" });
});

routes.get("/health/db", async (_req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  const timeoutError = new Error("Tempo limite do health check do banco excedido");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(timeoutError), 3000);
      }),
    ]);
    res.status(200).json({ status: "ok" });
  } catch (error) {
    console.warn(error === timeoutError
      ? "Tempo limite do health check do banco excedido"
      : "Falha no health check do banco");
    res.status(503).json({ status: "fail" });
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
});

routes.use("/usuario", usuarioRoutes);

// Rotas protegidas
routes.use(authMiddleware);
routes.use("/turma", turmaRoutes);
routes.use("/aluno", alunoRoutes);
routes.use("/atividade", atividadeRoutes);
routes.use("/atividade-item", atividadeItemRoutes);
routes.use("/nota", notaRoutes);
routes.use("/nota-item", notaItemRoutes);
routes.use("/dashboard", dashboardRoutes);

export default routes;
