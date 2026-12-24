const assert = require("node:assert/strict");
const { test } = require("node:test");
const errorMiddleware = require("../dist/src/api/middleware/error.middleware").default;

function response(headersSent = false) {
  return {
    headersSent,
    type(contentType) {
      this.contentType = contentType;
      return this;
    },
    status(code) {
      this.code = code;
      return this;
    },
    send(message) {
      this.message = message;
      return this;
    },
  };
}

test("erros HTTP de terceiros nao expõem detalhes internos", () => {
  const res = response();
  errorMiddleware({ statusCode: 400, message: "detalhe interno" }, {}, res, () => {});
  assert.equal(res.code, 400);
  assert.equal(res.message, "Requisição inválida");
  assert.equal(res.contentType, "text/plain");
});

test("erros inesperados sao registrados e respondidos com 500 generico", (t) => {
  const log = t.mock.method(console, "error", () => {});
  const err = new Error("detalhe interno");
  const res = response();
  errorMiddleware(err, {}, res, () => {});
  assert.equal(res.code, 500);
  assert.equal(res.message, "Erro inesperado");
  assert.equal(log.mock.calls[0].arguments[0], err);
});

test("erros apos envio dos headers sao encaminhados", () => {
  const err = new Error("falha");
  const res = response(true);
  let forwarded;
  errorMiddleware(err, {}, res, (value) => { forwarded = value; });
  assert.equal(forwarded, err);
  assert.equal(res.code, undefined);
});
