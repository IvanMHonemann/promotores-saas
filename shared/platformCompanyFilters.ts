/**
 * Filtros do painel da plataforma (visão central).
 * A contagem dos cartões e a lista aberta precisam usar a mesma regra.
 */
export type CompanyListFilter = "todas" | "ativas" | "atencao";
export type UserListFilter = "todos" | "ativos";

export const COMPANY_FILTERS = ["todas", "ativas", "atencao"] as const;
export const ATTENTION_SUBSCRIPTION_STATUSES = ["overdue", "pending", "suspended", "expired"] as const;

const ATTENTION_STATUS_SET = new Set<string>(ATTENTION_SUBSCRIPTION_STATUSES);

export const COMPANY_FILTER_HREFS = {
  todas: "/admin/empresas?filtro=todas",
  ativas: "/admin/empresas?filtro=ativas",
  atencao: "/admin/empresas?filtro=atencao",
} as const;

export const ACTIVE_USERS_HREF = "/admin/usuarios?filtro=ativos";

export function parseCompanyListFilter(raw: string | null | undefined): CompanyListFilter {
  if (raw === "ativas" || raw === "atencao") return raw;
  return "todas";
}

export function parseUserListFilter(raw: string | null | undefined): UserListFilter {
  return raw === "ativos" ? "ativos" : "todos";
}

type CompanyLike = {
  active?: boolean | null;
  archivedAt?: string | Date | null;
  subscriptionStatus?: string | null;
  expiresAt?: string | Date | null;
};

export function isLiveCompany(company: CompanyLike): boolean {
  return !company.archivedAt;
}

export function isActiveCompany(company: CompanyLike): boolean {
  return isLiveCompany(company) && Boolean(company.active);
}

/** Mesmo critério do cartão "Precisam de atenção": bloqueada, vencida, em atraso ou status crítico. */
export function companyNeedsAttention(company: CompanyLike, now = Date.now()): boolean {
  if (!isLiveCompany(company)) return false;
  if (!company.active) return true;
  if (ATTENTION_STATUS_SET.has(company.subscriptionStatus ?? "")) return true;
  if (company.expiresAt && new Date(company.expiresAt).getTime() < now) return true;
  return false;
}

export function matchesCompanyListFilter(company: CompanyLike, filter: CompanyListFilter, now = Date.now()): boolean {
  if (filter === "ativas") return isActiveCompany(company);
  if (filter === "atencao") return companyNeedsAttention(company, now);
  return isLiveCompany(company);
}
