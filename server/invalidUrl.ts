/**
 * Pedidos com URL mal codificada (ex.: GET /%c0, típico de scanner).
 * O Express lança URIError ao decodificar o parâmetro; sem tratamento o
 * cliente ainda recebe 400, mas o stack vai para o log e o erro para o Sentry.
 */
import type { ErrorRequestHandler, RequestHandler } from "express";

export function isUrlParamDecodeError(err: unknown): boolean {
  if (err == null || typeof err !== "object") return false;
  const e = err as { name?: string; message?: string; status?: number; statusCode?: number };
  const message = typeof e.message === "string" ? e.message : "";
  if (!/Failed to decode param/i.test(message)) return false;
  if (err instanceof URIError || e.name === "URIError") return true;
  return e.status === 400 || e.statusCode === 400;
}

/** Evento do Sentry cuja exceção é o URIError de decode de parâmetro de rota. */
export function isUrlParamDecodeSentryEvent(event: {
  exception?: { values?: Array<{ type?: string; value?: string }> };
}): boolean {
  const values = event.exception?.values ?? [];
  return values.some((v) => {
    const value = v.value || "";
    const type = v.type || "";
    return /Failed to decode param/i.test(value) && (type === "URIError" || type === "" || /URIError/i.test(type));
  });
}

/** Recusa o pedido antes do roteamento se o caminho ou a query não forem UTF-8 válido. */
export function rejectInvalidUrlEncoding(): RequestHandler {
  return (req, res, next) => {
    try {
      decodeURIComponent(req.originalUrl || req.url || "");
      next();
    } catch (err) {
      if (err instanceof URIError) {
        if (!res.headersSent) {
          res.status(400).type("text/plain").send("Bad Request");
        }
        return;
      }
      next(err);
    }
  };
}

/** Responde 400 sem stack se o Express lançar URIError ao decodificar parâmetro. */
export function invalidUrlErrorHandler(): ErrorRequestHandler {
  return (err, _req, res, next) => {
    if (!isUrlParamDecodeError(err)) return next(err);
    if (res.headersSent) return;
    res.status(400).type("text/plain").send("Bad Request");
  };
}
