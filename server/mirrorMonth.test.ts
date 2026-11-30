import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { currentMonthSP, monthLabelPT } from "../client/src/lib/downloadBase64";

const sp = (iso: string) => new Date(iso);

describe("mês do espelho a conferir", () => {
  it("no último dia do mês ainda pede o mês civil anterior em Brasília, não o mês em andamento", () => {
    // 30/11/2026 13:21 em Brasília = 16:21 UTC
    const now = sp("2026-11-30T16:21:00.000Z");
    expect(currentMonthSP(0, now)).toBe("2026-11");
    expect(currentMonthSP(-1, now)).toBe("2026-10");
  });
  it("no começo do mês seguinte pede o mês que acabou de fechar", () => {
    // 01/12/2026 00:30 em Brasília = 03:30 UTC
    const now = sp("2026-12-01T03:30:00.000Z");
    expect(currentMonthSP(0, now)).toBe("2026-12");
    expect(currentMonthSP(-1, now)).toBe("2026-11");
  });
  it("rótulo em português a partir de AAAA-MM, sem fuso do aparelho", () => {
    expect(monthLabelPT("2026-10")).toBe("outubro de 2026");
    expect(monthLabelPT("2026-11")).toBe("novembro de 2026");
  });
  it("o aviso do painel usa o mês anterior em Brasília e não calcula o mês pelo relógio local", () => {
    const src = readFileSync(new URL("../client/src/pages/promoter/PromoterDashboard.tsx", import.meta.url), "utf8");
    expect(src).toContain("currentMonthSP(-1)");
    expect(src).toContain("monthLabelPT(month)");
    expect(src).toContain("`/meu-espelho?mes=${month}`");
    expect(src).not.toContain("nearEnd");
    expect(src).not.toContain("now.getDate()");
    expect(src).not.toContain("now.getMonth()");
  });
  it("a tela do espelho abre o mês da URL ou o mês anterior, e a confirmação vem antes do resumo", () => {
    const src = readFileSync(new URL("../client/src/pages/promoter/MyMirrorPage.tsx", import.meta.url), "utf8");
    expect(src).toContain('search).get("mes")');
    const confirmAt = src.indexOf("Confirmar ou contestar (obrigatório)");
    const summaryAt = src.indexOf("{data.employer.name");
    expect(confirmAt).toBeGreaterThan(0);
    expect(summaryAt).toBeGreaterThan(confirmAt);
    expect(src).not.toContain("marcações do mês acima");
  });
});
