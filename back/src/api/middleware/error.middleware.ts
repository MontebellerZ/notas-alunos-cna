import { ErrorRequestHandler } from "express";
import { HttpError } from "../errors/errors";

const errorMiddleware: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  res.type("text/plain");

  if (err instanceof HttpError) {
    res.status(err.code).send(err.message);
    return;
  }

  if (typeof err === "object" && err !== null) {
    const statuses = [
      "status" in err ? err.status : undefined,
      "statusCode" in err ? err.statusCode : undefined,
    ];
    const status = statuses.find(
      (value) => typeof value === "number" && Number.isInteger(value) && value >= 400 && value <= 499,
    );

    if (typeof status === "number") {
      const message = status === 404
        ? "Recurso não encontrado"
        : status === 413
          ? "Corpo da requisição muito grande"
          : "Requisição inválida";
      res.status(status).send(message);
      return;
    }
  }

  console.error(err);
  res.status(500).send("Erro inesperado");
};

export default errorMiddleware;
