import { useEffect, useState } from "react";
import { daysUntil, todayInZone } from "@shared/expiry";
import { situationLabel } from "@shared/products";
import { AlertTriangle, Camera, ClipboardList, Clock3, FileSignature, Loader2, MapPin, PackagePlus } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cacheGet, cacheSet, isOnline } from "@/lib/offlineCache";
import { useOfflineQuery } from "@/lib/useOfflineQuery";
import { VisitCheckIn } from "@/components/VisitCheckIn";
import { useOutboxItems } from "@/hooks/useOutbox";
import { applyQueuedPunches, applyQueuedVisits } from "@/lib/offlineOverlay";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { getCurrentPosition } from "./geolocation";
import { PunchPanel, localDayKey } from "@/components/PunchPanel";
import PromoterGuide from "@/components/PromoterGuide";
import { canManageFieldVisits } from "@/lib/visitAccess";

const visitStatus: Record<string, string> = {
  pending: "Pendente",
  in_progress: "Em andamento",
  completed: "Concluída",
};

function formatVisitClock(iso: string | Date | null | undefined) {
  if (!iso) return null;
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}


function MonthlyMirrorNotice() {
  const now = new Date();
  const day = now.getDate();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const nearEnd = day >= lastDay - 2;
  const earlyMonth = day <= 5;
  if (!nearEnd && !earlyMonth) return null;

  const target = new Date(now.getFullYear(), now.getMonth() - (earlyMonth ? 1 : 0), 1);
  const month = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}`;
  const monthLabel = target.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  const q = trpc.pontoLegal.myMirror.useQuery({ month }, { staleTime: 60_000 });
  const alreadyDecided = q.data?.acceptance?.stillValid === true;

  if (alreadyDecided) return null;

  return (
    <div className="rounded-2xl border border-rose-400/60 bg-rose-950/50 p-4 text-sm text-rose-50">
      <p className="mb-2 flex items-center gap-2 font-bold">
        <FileSignature className="h-5 w-5" />
        Ação obrigatória: conferir e assinar o espelho de ponto
      </p>
      <p className="mb-3">
        O mês de <b>{monthLabel}</b> precisa ser conferido. Você deve <b>confirmar</b> ou <b>contestar</b> o espelho de ponto. Essa etapa é obrigatória.
      </p>
      <a href="/meu-espelho" className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-500">
        Conferir e assinar agora
      </a>
    </div>
  );
}

export default function PromoterDashboard() {
  const [checkIn, setCheckIn] = useState<{ action: "start" | "complete"; visitId: number; storeId: number; storeName: string; storeAddress?: string | null; storeLatitude?: number | null; storeLongitude?: number | null } | null>(null);
  const { user } = useAuth();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const todayParts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const today = `${todayParts.find((part) => part.type === "year")?.value}-${todayParts.find((part) => part.type === "month")?.value}-${todayParts.find((part) => part.type === "day")?.value}`;
  const accessQuery = trpc.entitlements.mine.useQuery(undefined, { enabled: Boolean(user && user.role !== "platform_admin") });
  const cachedAccess = cacheGet<any>("entitlements");
  if (accessQuery.data) cacheSet("entitlements", accessQuery.data);
  const access = { ...accessQuery, data: accessQuery.data ?? cachedAccess ?? undefined };
  const hasTimeTracking = Boolean(access.data?.effective?.timeTracking);
  const hasFieldOperations = Boolean(access.data?.effective?.fieldOperations);
  const hasProducts = Boolean(access.data?.effective?.products);
  const hasVisitCheckIn = Boolean(access.data?.effective?.visitCheckIn);
  const shiftQuery = trpc.timeTracking.shiftStatus.useQuery({ timeZone }, { enabled: hasTimeTracking });
  const outboxItems = useOutboxItems();
  useEffect(() => { if (shiftQuery.data) cacheSet(`shift-${today}`, shiftQuery.data); }, [shiftQuery.data, today]);
  const cachedShift = cacheGet<any>(`shift-${today}`);
  // Sem internet: usa o último status salvo + batidas guardadas no aparelho.
  const shiftData = applyQueuedPunches(shiftQuery.data ?? cachedShift ?? undefined, outboxItems, today, (iso) => localDayKey(new Date(iso), timeZone)) as typeof shiftQuery.data;
  const shiftFromCache = !shiftQuery.data && Boolean(shiftData);
  const shift = { ...shiftQuery, data: shiftData, isLoading: shiftQuery.isLoading && !shiftData, error: shiftFromCache ? null : shiftQuery.error };
  const visitsQuery = trpc.operations.visits.today.useQuery({ date: today }, { enabled: hasFieldOperations, staleTime: 0, refetchOnWindowFocus: true });
  useEffect(() => {
    if (visitsQuery.data) cacheSet(`visits-today-${today}`, visitsQuery.data);
  }, [visitsQuery.data, today]);
  const cachedVisits = cacheGet<any[]>(`visits-today-${today}`);
  const visits = {
    ...visitsQuery,
    data: visitsQuery.data ?? cachedVisits ?? undefined,
    isLoading: visitsQuery.isLoading && isOnline() && !cachedVisits,
    error: visitsQuery.error && !cachedVisits ? visitsQuery.error : null,
  };
  const utils = trpc.useUtils();
  const rows = hasFieldOperations ? applyQueuedVisits(visits.data || [], outboxItems) : [];
  const alertsQuery = trpc.inventoryAlerts.useQuery(undefined, { enabled: hasProducts, staleTime: 60000 });
  const alerts = useOfflineQuery(alertsQuery, "alerts");
  const history = trpc.timeTracking.myHistory.useQuery({ limit: 30 }, { enabled: hasTimeTracking });
  const storesQuery = trpc.storePhotos.listStoresWithStats.useQuery(undefined, { enabled: hasFieldOperations, staleTime: 30000 });
  if (storesQuery.data) cacheSet("stores", storesQuery.data);
  const stores = useOfflineQuery(storesQuery, "stores");
  const photosToday = (stores.data || []).reduce((sum: number, s: any) => sum + (s.photoCount || 0), 0);
  const storeCount = (stores.data || []).length;
  const punchesToday = (history.data || []).filter((e: any) => localDayKey(new Date(e.deviceTime || e.serverTime), timeZone) === today).length;
  const expiringCount = (alerts.data || []).length;
  const active = hasTimeTracking && shift.data?.active === true;

  const startVisit = trpc.operations.visits.start.useMutation({
    onSuccess: () => {
      toast.success("Visita iniciada");
      void utils.operations.visits.today.invalidate();
    },
    onError: (error) => toast.error(error.message || "Não foi possível iniciar a visita"),
  });
  const completeVisit = trpc.operations.visits.complete.useMutation({
    onSuccess: () => {
      toast.success("Visita concluída");
      void utils.operations.visits.today.invalidate();
    },
    onError: (error) => toast.error(error.message || "Não foi possível concluir a visita"),
  });

  const actOnVisit = async (id: number, action: "start" | "complete") => {
    try {
      const position = await getCurrentPosition();
      if (action === "start") await startVisit.mutateAsync({ id, ...position });
      else await completeVisit.mutateAsync({ id, ...position });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Autorize o GPS para continuar.");
    }
  };

  const firstName = user?.name?.trim().split(/\s+/)[0] || "promotor";
  const completed = rows.filter(({ visit }) => visit.status === "completed").length;
  const inProgress = rows.filter(({ visit }) => visit.status === "in_progress").length;
  const canManageVisits = canManageFieldVisits({
    hasFieldOperations,
    hasVisitCheckIn,
    hasTimeTracking,
    shiftActive: Boolean(shift.data?.active),
    shiftLoading: shift.isLoading,
    shiftError: Boolean(shift.error),
    mutationPending: startVisit.isPending || completeVisit.isPending,
  });

  const openVisit = rows.find(({ visit }) => visit.status === "in_progress");

  return (
    <DashboardLayout
      title="Painel inicial"
      description={hasTimeTracking ? "Ponto, roteiro e alertas do dia." : "Roteiro e alertas do dia."}
      onRefresh={() => window.location.reload()}
    >
      <div className="space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black text-white sm:text-3xl">Olá, {firstName}</h2>
            <p className="mt-1 text-sm text-slate-200">{hasTimeTracking ? "Bata o ponto aqui e siga para o seu roteiro de hoje." : hasVisitCheckIn ? "Siga o roteiro de hoje e registre as visitas nas lojas." : hasFieldOperations ? "Consulte o roteiro e registre fotos nas lojas." : "Alertas e tarefas do dia."}</p>
          </div>
          {hasFieldOperations && <a href="#roteiro" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/15">
            <ClipboardList className="h-4 w-4 text-teal-300" /> Meu roteiro
          </a>}
        </header>

        {access.isLoading && <div role="status" className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[.04] p-4 text-sm text-slate-300"><Loader2 className="h-4 w-4 animate-spin" /> Carregando módulos da empresa...</div>}
        {/* Ponto primeiro: o botão de Entrada fica no topo da tela; o guia ("aqui em cima") vem depois do roteiro. */}
        {hasTimeTracking && <PunchPanel />}
        {hasTimeTracking && <MonthlyMirrorNotice />}


        {hasFieldOperations && hasVisitCheckIn && hasTimeTracking && !shift.isLoading && !active && !shift.error && (
          <div className="rounded-2xl border border-amber-300/40 bg-amber-300/15 p-4 text-sm font-medium text-amber-50">
            {shift.data?.status === "closed"
              ? "Sua jornada foi encerrada. O roteiro continua disponível para consulta."
              : "Bata a entrada no ponto, acima, para iniciar as visitas."}
          </div>
        )}

        {/* Roteiro logo abaixo do ponto (antes dos indicadores e alertas de validade). */}
        {!access.isLoading && !hasFieldOperations && <div className="rounded-2xl border border-slate-400/25 bg-slate-400/10 p-4 text-sm text-slate-200">Roteiros e visitas não estão liberados para esta empresa.</div>}
        {hasFieldOperations && <section id="roteiro" className="scroll-mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <ClipboardList className="h-5 w-5 text-teal-300" /> Meu roteiro de hoje
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {visits.isLoading && <p className="text-sm text-slate-300">Carregando visitas...</p>}
              {visits.error && <p className="text-sm font-semibold text-rose-200">Não foi possível carregar o roteiro. Tente atualizar o painel.</p>}
              {!visits.isLoading && !visits.error && !rows.length && <p className="text-sm text-slate-300">Nenhuma visita planejada para hoje.</p>}
              {!isOnline() && rows.length > 0 && <p className="text-xs text-amber-200">Roteiro salvo neste aparelho (offline).</p>}
              {rows.map((row) => { const { visit, store } = row; return (
                <div key={visit.id} className="rounded-xl border border-white/10 bg-slate-950/40 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-100">{store.name}</p>
                      <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-300">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
                        {store.address || store.city}{store.state ? ` — ${store.state}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {hasVisitCheckIn && <Badge variant="outline" className="border-white/20 text-slate-200">{visitStatus[visit.status] || visit.status}</Badge>}
                      {(row as any).queued && <Badge variant="outline" className="border-amber-300/50 text-amber-200">Aguardando envio</Badge>}
                    </div>
                  </div>
                  {hasVisitCheckIn && visit.status === "pending" && (
                    <Button
                      className="mt-3 w-full bg-teal-500 text-slate-950 hover:bg-teal-400"
                      onClick={() => {
                        if (openVisit && openVisit.visit.id !== visit.id) {
                          toast.error(`Não é possível fazer check-in em outra loja. Realize o check-out em "${openVisit.store.name}" primeiro.`);
                          return;
                        }
                        setCheckIn({ action: "start", visitId: visit.id, storeId: store.id, storeName: store.name, storeAddress: store.address || null, storeLatitude: store.latitude ?? null, storeLongitude: store.longitude ?? null });
                      }}
                      disabled={!canManageVisits || (openVisit != null && openVisit.visit.id !== visit.id)}
                    >
                      Check-in (foto da fachada)
                    </Button>
                  )}
                  {hasVisitCheckIn && visit.status === "in_progress" && (
                    <>
                      <VisitTimer startTime={visit.actualStart} />
                      <p className="mt-2 text-xs font-semibold text-teal-200">
                        Check-in feito às {formatVisitClock(visit.actualStart) || "—"}
                      </p>
                      <div className={`mt-3 grid gap-2 ${hasProducts ? "grid-cols-2" : "grid-cols-1"}`}>
                        <a href={`/lojas/${store.id}`} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-semibold text-white hover:bg-white/15">
                          <Camera className="h-4 w-4 text-teal-300" /> Fotos da loja
                        </a>
                        {hasProducts && <a href={`/produtos?loja=${store.id}&novo=1`} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-semibold text-white hover:bg-white/15">
                          <PackagePlus className="h-4 w-4 text-amber-300" /> Validades
                        </a>}
                      </div>
                      <Button className="mt-3 w-full bg-amber-500 text-slate-950 hover:bg-amber-400" onClick={() => setCheckIn({ action: "complete", visitId: visit.id, storeId: store.id, storeName: store.name, storeAddress: store.address || null })} disabled={!canManageVisits}>
                        Check-out (foto da fachada)
                      </Button>
                    </>
                  )}
                  {hasVisitCheckIn && visit.status === "completed" && (
                    <p className="mt-3 text-sm font-semibold text-emerald-200">
                      Check-in {formatVisitClock(visit.actualStart) ? `às ${formatVisitClock(visit.actualStart)}` : "feito"}
                      {formatVisitClock(visit.actualEnd) ? ` · Check-out às ${formatVisitClock(visit.actualEnd)}` : ""}
                    </p>
                  )}
                </div>
              ); })}
            </CardContent>
          </Card>
        </section>}
        {!access.isLoading && <PromoterGuide hasTimeTracking={hasTimeTracking} hasFieldOperations={hasFieldOperations} hasVisitCheckIn={hasVisitCheckIn} />}

        <div className={`grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 ${hasTimeTracking ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"}`}>
          <Metric label="Lojas" detail="Cadastradas" value={storeCount} icon={MapPin} tone="text-sky-300" href="/lojas" />
          {hasTimeTracking && <Metric label="Marcações" detail="Ponto de hoje" value={punchesToday} icon={Clock3} tone="text-teal-300" href="/ponto" />}
          {hasProducts && <Metric label="Validades" detail="Vencidos e a vencer" value={expiringCount} icon={AlertTriangle} tone="text-amber-300" href="/produtos" />}
        </div>

        {hasProducts && <section className="rounded-2xl border-2 border-amber-400/40 bg-amber-400/10 p-4">
          <h3 className="flex items-center gap-2 text-base font-bold text-amber-100">
            <AlertTriangle className="h-5 w-5 text-amber-300" /> Alertas de validade
            {expiringCount > 0 && <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-950">{expiringCount}</span>}
          </h3>
          {alerts.isLoading && <p className="mt-3 text-sm text-amber-100/70">Carregando produtos...</p>}
          {alerts.isError && <p className="mt-3 text-sm text-rose-200">Não foi possível carregar os alertas de validade.</p>}
          {!alerts.isLoading && !alerts.isError && expiringCount === 0 && (
            <p className="mt-3 text-sm text-amber-100/70">Nenhum produto vencido ou perto do vencimento.</p>
          )}
          <div className="mt-3 space-y-2">
            {(alerts.data || []).slice(0, 5).map((item: any) => {
              // Validade é data de calendário: compara com "hoje" no fuso de Brasília (sem erro de fuso/horário).
              const iso = item.expirationDate ? String(item.expirationDate).slice(0, 10) : "";
              const days = iso ? daysUntil(iso, todayInZone()) : null;
              const expired = days != null && days < 0;
              return (
                <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-amber-300/20 bg-slate-950/60 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">{item.description || item.productCode || "Produto"}</p>
                    <p className="text-xs text-slate-400">{item.productCode || ""}</p>
                  </div>
                  <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-bold ${expired ? "bg-rose-500/20 text-rose-200" : "bg-amber-400/20 text-amber-200"}`}>
                    {iso ? situationLabel(iso, todayInZone()) : "—"}
                  </span>
                </div>
              );
            })}
          </div>
        </section>}

      </div>
      {checkIn && (
        <VisitCheckIn
          {...checkIn}
          onDone={() => { setCheckIn(null); void visits.refetch(); }}
          onCancel={() => setCheckIn(null)}
        />
      )}
    </DashboardLayout>
  );
}

function Metric({
  label,
  detail,
  value,
  icon: Icon,
  tone,
  href,
  className = "",
}: {
  label: string;
  detail: string;
  value: number;
  icon: LucideIcon;
  tone: string;
  href?: string;
  className?: string;
}) {
  const Tag = href ? "a" : "div";
  return (
    <Tag href={href} className={`block min-h-[96px] bg-[#0b1021] p-3 transition hover:bg-white/[.06] active:bg-white/10 sm:min-h-[108px] sm:p-4 ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[.12em] text-slate-300">{label}</p>
          <p className={`mt-1 text-3xl font-black leading-none ${tone}`}>{value}</p>
          <p className="mt-2 text-sm text-slate-300">{detail} <span aria-hidden="true">→</span></p>
        </div>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[.04]">
          <Icon className={`h-4 w-4 ${tone}`} />
        </span>
      </div>
    </Tag>
  );
}

function VisitTimer({ startTime }: { startTime: string | Date | null }) {
  const [elapsed, setElapsed] = useState("");
  useEffect(() => {
    if (!startTime) return;
    const start = new Date(startTime).getTime();
    const tick = () => {
      const diff = Date.now() - start;
      const totalMin = Math.max(0, Math.floor(diff / 60000));
      const h = Math.floor(totalMin / 60);
      const m = totalMin % 60;
      setElapsed(h > 0 ? `${h}h ${String(m).padStart(2, "0")}min` : `${m} min`);
    };
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, [startTime]);
  if (!startTime) return null;
  return (
    <p className="mt-2 text-sm font-semibold text-amber-300">
      Tempo na loja: {elapsed}
    </p>
  );
}
