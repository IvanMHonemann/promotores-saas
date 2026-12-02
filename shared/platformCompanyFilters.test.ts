import { describe, expect, it } from "vitest";
import {
  ACTIVE_USERS_HREF,
  COMPANY_FILTER_HREFS,
  companyNeedsAttention,
  isActiveCompany,
  isLiveCompany,
  matchesCompanyListFilter,
  parseCompanyListFilter,
  parseUserListFilter,
} from "./platformCompanyFilters";

const now = Date.parse("2026-12-02T15:00:00-03:00");

describe("filtros dos cartões da plataforma", () => {
  it("lê o parâmetro de URL", () => {
    expect(parseCompanyListFilter(null)).toBe("todas");
    expect(parseCompanyListFilter("todas")).toBe("todas");
    expect(parseCompanyListFilter("ativas")).toBe("ativas");
    expect(parseCompanyListFilter("atencao")).toBe("atencao");
    expect(parseCompanyListFilter("lixo")).toBe("todas");
    expect(parseUserListFilter("ativos")).toBe("ativos");
    expect(parseUserListFilter(undefined)).toBe("todos");
  });

  it("exclui empresas arquivadas de todos os recortes", () => {
    const archived = { active: true, archivedAt: "2026-11-01", subscriptionStatus: "overdue" };
    expect(isLiveCompany(archived)).toBe(false);
    expect(isActiveCompany(archived)).toBe(false);
    expect(companyNeedsAttention(archived, now)).toBe(false);
    expect(matchesCompanyListFilter(archived, "todas", now)).toBe(false);
  });

  it("ativa é só empresa viva com active=true", () => {
    expect(isActiveCompany({ active: true })).toBe(true);
    expect(isActiveCompany({ active: false })).toBe(false);
  });

  it("atenção usa o mesmo critério do cartão: bloqueada, status crítico ou validade vencida", () => {
    expect(companyNeedsAttention({ active: false }, now)).toBe(true);
    expect(companyNeedsAttention({ active: true, subscriptionStatus: "overdue" }, now)).toBe(true);
    expect(companyNeedsAttention({ active: true, subscriptionStatus: "pending" }, now)).toBe(true);
    expect(companyNeedsAttention({ active: true, subscriptionStatus: "suspended" }, now)).toBe(true);
    expect(companyNeedsAttention({ active: true, subscriptionStatus: "expired" }, now)).toBe(true);
    expect(companyNeedsAttention({ active: true, subscriptionStatus: "active", expiresAt: "2026-12-01T12:00:00-03:00" }, now)).toBe(true);
    expect(companyNeedsAttention({ active: true, subscriptionStatus: "active", expiresAt: "2026-12-31T12:00:00-03:00" }, now)).toBe(false);
    expect(companyNeedsAttention({ active: true, subscriptionStatus: "trial" }, now)).toBe(false);
  });

  it("aponta para as telas existentes via parâmetro de URL", () => {
    expect(COMPANY_FILTER_HREFS.todas).toBe("/admin/empresas?filtro=todas");
    expect(COMPANY_FILTER_HREFS.ativas).toBe("/admin/empresas?filtro=ativas");
    expect(COMPANY_FILTER_HREFS.atencao).toBe("/admin/empresas?filtro=atencao");
    expect(ACTIVE_USERS_HREF).toBe("/admin/usuarios?filtro=ativos");
  });
});
