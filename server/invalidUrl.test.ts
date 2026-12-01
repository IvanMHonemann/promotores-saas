import express from "express";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  invalidUrlErrorHandler,
  isUrlParamDecodeError,
  isUrlParamDecodeSentryEvent,
  rejectInvalidUrlEncoding,
} from "./invalidUrl";

async function withServer(app: express.Express, run: (base: string) => Promise<void>) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { port } = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
}

function request(base: string, path: string): Promise<{ status: number; body: string; headers: http.IncomingHttpHeaders }> {
  const url = new URL(base);
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path,
        method: "GET",
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({
            status: res.statusCode || 0,
            body: Buffer.concat(chunks).toString("utf8"),
            headers: res.headers,
          }),
        );
      },
    );
    req.on("error", reject);
    req.end();
  });
}

describe("isUrlParamDecodeError", () => {
  it("reconhece o URIError do Express ao decodificar parâmetro", () => {
    const err = new URIError("Failed to decode param '/%c0'");
    (err as URIError & { status: number; statusCode: number }).status = 400;
    (err as URIError & { status: number; statusCode: number }).statusCode = 400;
    expect(isUrlParamDecodeError(err)).toBe(true);
  });

  it("não esconde outros erros", () => {
    expect(isUrlParamDecodeError(new Error("falha no backup"))).toBe(false);
    expect(isUrlParamDecodeError(new URIError("invalid URI"))).toBe(false);
    const other400 = Object.assign(new Error("payload inválido"), { status: 400 });
    expect(isUrlParamDecodeError(other400)).toBe(false);
  });
});

describe("isUrlParamDecodeSentryEvent", () => {
  it("identifica o evento do Sentry desse URIError", () => {
    expect(
      isUrlParamDecodeSentryEvent({
        exception: { values: [{ type: "URIError", value: "Failed to decode param '/%c0'" }] },
      }),
    ).toBe(true);
  });

  it("não identifica erros reais da aplicação", () => {
    expect(
      isUrlParamDecodeSentryEvent({
        exception: { values: [{ type: "TypeError", value: "Cannot read properties of undefined" }] },
      }),
    ).toBe(false);
  });
});

describe("GET /%c0", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("responde 400 sem stack quando a URL é recusada no início", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const app = express();
    app.use(rejectInvalidUrlEncoding());
    app.get("/healthz", (_req, res) => res.status(200).json({ ok: true }));
    app.use(invalidUrlErrorHandler());

    await withServer(app, async (base) => {
      const bad = await request(base, "/%c0");
      expect(bad.status).toBe(400);
      expect(bad.body).toBe("Bad Request");
      expect(bad.body).not.toMatch(/URIError|decode_param|layer\.js|stack|Failed to decode/i);

      const ok = await request(base, "/healthz");
      expect(ok.status).toBe(200);
      expect(ok.body).toContain('"ok":true');

      const accent = await request(base, "/%C3%A9");
      // Sem rota, Express responde 404 — o importante é não ser 400 por causa do acento.
      expect(accent.status).not.toBe(400);
    });

    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("responde 400 sem stack quando o Express lança URIError no parâmetro da rota", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const app = express();
    app.use("*", (_req, res) => res.status(200).send("spa"));
    app.use(invalidUrlErrorHandler());

    await withServer(app, async (base) => {
      const bad = await request(base, "/%c0");
      expect(bad.status).toBe(400);
      expect(bad.body).toBe("Bad Request");
      expect(bad.body).not.toMatch(/URIError|decode_param|layer\.js|at decodeURIComponent|Failed to decode/i);

      const ok = await request(base, "/painel");
      expect(ok.status).toBe(200);
      expect(ok.body).toBe("spa");
    });

    expect(errorSpy).not.toHaveBeenCalled();
  });
});
