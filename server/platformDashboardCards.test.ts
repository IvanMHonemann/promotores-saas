import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COMPANY_FILTER_HREFS, ACTIVE_USERS_HREF, companyNeedsAttention } from "../shared/platformCompanyFilters";

const root = path.resolve(import.meta.dirname, "..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

describe("cartões clicáveis da visão central", () => {
  it("o painel aponta cada cartão para a lista com o filtro correspondente", () => {
    const dash = read("client/src/pages/platform/PlatformDashboard.tsx");
    expect(dash).toContain("companyNeedsAttention");
    expect(dash).toContain("isActiveCompany");
    expect(dash).toContain(`href: COMPANY_FILTER_HREFS.todas`);
    expect(dash).toContain(`href: COMPANY_FILTER_HREFS.ativas`);
    expect(dash).toContain(`href: COMPANY_FILTER_HREFS.atencao`);
    expect(dash).toContain("href: ACTIVE_USERS_HREF");
    expect(dash).toContain("aria-label={`${label}: ${value}. ${detail}`}");
    expect(dash).toContain("focus-visible:outline");
    const start = dash.indexOf("{stats.map");
    const block = dash.slice(start, start + 1200);
    expect(block).toContain("<a");
    expect(block).toContain("href={href}");
  });

  it("a lista de empresas lê o filtro da URL com o mesmo critério da contagem", () => {
    const page = read("client/src/pages/platform/PlatformCompaniesPage.tsx");
    expect(page).toContain("parseCompanyListFilter");
    expect(page).toContain('new URLSearchParams(window.location.search).get("filtro")');
    expect(page).toContain("matchesCompanyListFilter");
    expect(page).toContain('value="atencao"');
    expect(COMPANY_FILTER_HREFS.atencao).toBe("/admin/empresas?filtro=atencao");
    const now = Date.parse("2026-12-02T15:00:00-03:00");
    expect(companyNeedsAttention({ active: true, subscriptionStatus: "overdue" }, now)).toBe(true);
  });

  it("a lista de usuários lê filtro=ativos e só conta usuários ativos de empresas vivas", () => {
    const page = read("client/src/pages/platform/PlatformUsersPage.tsx");
    expect(page).toContain("parseUserListFilter");
    expect(page).toContain('get("filtro")');
    expect(page).toContain('statusFilter !== "ativos" || (u.active && liveCompanyIds.has(u.companyId))');
    expect(ACTIVE_USERS_HREF).toBe("/admin/usuarios?filtro=ativos");
  });
});
