import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle2, FileSignature, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { currentMonthSP, fmtDateTimeSP, fmtMinutes } from "@/lib/downloadBase64";
import { MonthSelect } from "@/components/PtBrDateFields";
import { buildMirrorPdf, download, fileBase, type MirrorData } from "@/lib/mirrorExport";

const brDate = (iso: string) => iso.split("-").reverse().join("/");
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

/** Espelho do mês para o funcionário conferir e confirmar (ou contestar) eletronicamente. */
export default function MyMirrorPage() {
  const [month, setMonth] = useState(() => {
    const raw = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("mes") : null;
    return raw && /^\d{4}-\d{2}$/.test(raw) ? raw : currentMonthSP(-1);
  });
  const [comment, setComment] = useState("");
  const [read, setRead] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const utils = trpc.useUtils();
  const q = trpc.pontoLegal.myMirror.useQuery({ month });
  const accept = trpc.pontoLegal.acceptMirror.useMutation();
  const data = q.data;

  const decide = async (decision: "accepted" | "contested") => {
    if (!data) return;
    try {
      await accept.mutateAsync({ month, documentHash: data.documentHash, decision, comment: comment.trim() || undefined });
      toast.success(decision === "accepted" ? "Espelho confirmado. Obrigado!" : "Contestação registrada. O gestor será avisado pelo painel.");
      setComment("");
      await utils.pontoLegal.myMirror.invalidate();
    } catch (e: any) { toast.error(e?.message || "Não foi possível registrar."); }
  };

  const downloadPdf = async () => {
    if (!data) return;
    setPdfBusy(true);
    try {
      const payload: MirrorData = {
        company: {
          name: data.employer?.name || "Empresa",
          legal: {
            legalName: data.employer?.name || "",
            document: data.employer?.document || "",
            establishment: "",
            address: "",
          },
        },
        generatedAt: new Date().toISOString(),
        timeZone: "America/Sao_Paulo",
        results: [{
          member: {
            id: data.member?.id ?? 0,
            name: data.worker?.name || data.member?.name || "Funcionário",
            role: "promoter",
            employeeCode: data.member?.employeeCode ?? null,
          },
          labor: data.labor ?? {
            jobTitle: data.worker?.jobTitle ?? null,
            admissionDate: data.worker?.admissionDate ?? null,
            cpf: data.worker?.cpf ?? null,
          },
          report: data.report,
          documentHash: data.documentHash,
          acceptance: data.acceptance
            ? {
                decision: data.acceptance.decision,
                acceptedAt: data.acceptance.acceptedAt,
                documentHash: data.acceptance.documentHash,
                comment: data.acceptance.comment,
                stillValid: data.acceptance.stillValid,
              }
            : null,
        }],
      };
      const blob = await buildMirrorPdf(payload);
      download(new File([blob], `${fileBase(payload, payload.results[0])}.pdf`, { type: "application/pdf" }));
      toast.success("PDF do espelho baixado.");
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível gerar o PDF.");
    } finally {
      setPdfBusy(false);
    }
  };

  const acc = data?.acceptance;
  return (
    <DashboardLayout title="Meu espelho de ponto" description="Confira suas marcações do mês e confirme que estão corretas.">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-white">
          <label htmlFor="mes" className="text-sm">Mês:</label>
          <MonthSelect id="mes" value={month} max={currentMonthSP()} onChange={(v) => { setMonth(v); setRead(false); }} className="rounded-md border border-white/20 bg-slate-800 px-2 py-1 text-sm text-white" />
          {data && (
            <Button size="sm" variant="outline" disabled={pdfBusy} onClick={() => void downloadPdf()} className="border-white/20 text-white">
              {pdfBusy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileText className="mr-1 h-4 w-4" />}
              Baixar PDF
            </Button>
          )}
        </div>
        {q.isLoading && <p className="text-slate-400">Carregando...</p>}
        {q.error && <p className="text-rose-300">{q.error.message}</p>}
        {data && (
          <>
            {acc && (
              <Card className={acc.stillValid ? "border-emerald-300/40 bg-emerald-950/40 text-white" : "border-amber-300/40 bg-amber-950/40 text-white"}>
                <CardContent className="flex gap-3 p-4 text-sm">
                  {acc.stillValid ? <CheckCircle2 className="h-5 w-5 text-emerald-300" /> : <AlertTriangle className="h-5 w-5 text-amber-300" />}
                  <p>
                    Você {acc.decision === "accepted" ? "confirmou" : "contestou"} este espelho em {fmtDateTimeSP(acc.acceptedAt)} (horário de Brasília).
                    {!acc.stillValid && " Depois disso houve mudança (nova marcação ou correção aprovada). Confira de novo e confirme a versão atual."}
                    {acc.comment ? ` Seu comentário: “${acc.comment}”.` : ""}
                  </p>
                </CardContent>
              </Card>
            )}
            {!acc && (
              <>
                <div className="rounded-lg border border-rose-400/50 bg-rose-950/40 p-3 text-sm text-rose-100">
                  <b>Obrigatório:</b> você deve confirmar ou contestar este espelho de ponto. Sem essa etapa o mês não fica regularizado.
                </div>
                <Card className="border-white/10 bg-slate-900/70 text-white">
                  <CardHeader><CardTitle className="flex items-center gap-2 text-base"><FileSignature className="h-4 w-4 text-teal-300" />Confirmar ou contestar (obrigatório)</CardTitle></CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-slate-300">
                      Ao confirmar, guardamos a data e hora, o endereço da conexão, o aparelho usado e um código que identifica exatamente
                      esta versão do espelho. Se algo estiver errado, conteste e explique — e peça a correção em “Cartão ponto”.
                    </p>
                    <label className="flex items-start gap-2"><input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} className="mt-1" />Li todas as marcações deste mês.</label>
                    <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} placeholder="Comentário (obrigatório para contestar)" className="h-20 w-full rounded-md border border-white/20 bg-slate-800 p-2" />
                    <div className="flex flex-wrap gap-2">
                      <Button disabled={!read || accept.isPending} onClick={() => void decide("accepted")}>Confirmo que está correto</Button>
                      <Button variant="outline" disabled={!read || accept.isPending || comment.trim().length < 5} onClick={() => void decide("contested")}>Contestar</Button>
                    </div>
                    <p className="break-all font-mono text-[10px] text-slate-500">Código do documento: {data.documentHash}</p>
                  </CardContent>
                </Card>
              </>
            )}
            <Card className="border-white/10 bg-slate-900/70 text-white">
              <CardHeader><CardTitle className="text-base">{data.employer.name || "Empresa"} · {data.worker.name}</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-lg bg-white/5 p-2"><p className="text-xs text-slate-400">Trabalhado</p><p className="font-bold">{fmtMinutes(data.report.totals.workedMinutes)}</p></div>
                  <div className="rounded-lg bg-white/5 p-2"><p className="text-xs text-slate-400">Previsto</p><p className="font-bold">{fmtMinutes(data.report.totals.expectedMinutes)}</p></div>
                  <div className="rounded-lg bg-white/5 p-2"><p className="text-xs text-slate-400">Saldo</p><p className="font-bold">{fmtMinutes(data.report.totals.balanceMinutes)}</p></div>
                  <div className="rounded-lg bg-white/5 p-2"><p className="text-xs text-slate-400">Marcações ajustadas</p><p className="font-bold">{data.report.totals.adjustedMarks}</p></div>
                </div>
                {/* Celular: um cartão por dia (mesmos dados da tabela; o PDF e os arquivos legais não mudam). */}
                <ul className="space-y-2 sm:hidden" aria-label="Dias do mês">
                  {data.report.days.map((d: any) => {
                    const obs = [d.holiday, d.excuse?.label, d.vacation ? "Férias" : null, ...(d.issues || []), (d as any).disregarded?.length ? `Desconsiderada(s) pela empresa: ${(d as any).disregarded.map((m: any) => `${hhmm(m.time)} — ${m.reason}`).join(", ")}` : null].filter(Boolean).join(" · ");
                    const weekday = new Date(`${String(d.date).slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
                    return (
                      <li key={d.date} className="rounded-xl border border-white/10 bg-slate-950/40 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-white"><span className="capitalize text-slate-400">{weekday}</span> {brDate(d.date)}</p>
                          <p className="text-sm font-bold tabular-nums text-teal-200">{fmtMinutes(d.workedMinutes)}</p>
                        </div>
                        {d.marks.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {d.marks.map((m: any, i: number) => (
                              <span key={i} className={`rounded-lg bg-white/5 px-2 py-1 text-xs ${m.kind === "adjusted" ? "text-amber-200" : "text-slate-100"}`} title={m.originalTime ? `Original: ${hhmm(m.originalTime)} — ${m.justification || ""}` : undefined}>
                                {m.label.split(" ")[0]} <strong className="tabular-nums">{hhmm(m.time)}</strong>{m.kind === "adjusted" ? "*" : ""}{m.kind === "automatic" ? "A" : ""}{m.offline ? <span className="ml-0.5 text-sky-300">(offline)</span> : null}
                              </span>
                            ))}
                          </div>
                        )}
                        {obs && <p className="mt-2 text-xs leading-5 text-slate-300">{obs}</p>}
                      </li>
                    );
                  })}
                </ul>
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-400"><tr><th className="p-1">Dia</th><th className="p-1">Marcações</th><th className="p-1">Trabalhado</th><th className="p-1">Observações</th></tr></thead>
                    <tbody>
                      {data.report.days.map((d: any) => (
                        <tr key={d.date} className="border-t border-white/5 align-top">
                          <td className="p-1 font-semibold">{brDate(d.date)}</td>
                          <td className="p-1">
                            {d.marks.map((m: any, i: number) => (
                              <span key={i} className={`mr-2 inline-block ${m.kind === "adjusted" ? "text-amber-200" : ""}`} title={m.originalTime ? `Original: ${hhmm(m.originalTime)} — ${m.justification || ""}` : undefined}>
                                {m.label.split(" ")[0]} {hhmm(m.time)}{m.kind === "adjusted" ? "*" : ""}{m.kind === "automatic" ? "A" : ""}{m.offline ? <span title="Registrada offline" className="ml-0.5 text-sky-300">(offline)</span> : null}
                              </span>
                            ))}
                          </td>
                          <td className="p-1">{fmtMinutes(d.workedMinutes)}</td>
                          <td className="p-1 text-slate-300">{[d.holiday, d.excuse?.label, d.vacation ? "Férias" : null, ...(d.issues || []), (d as any).disregarded?.length ? `Desconsiderada(s) pela empresa: ${(d as any).disregarded.map((m: any) => `${hhmm(m.time)} — ${m.reason}`).join(", ")}` : null].filter(Boolean).join(" · ")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-slate-400">* Horário ajustado por correção aprovada. A = saída automática. Passe o dedo/mouse para ver o horário original — ele nunca é apagado.</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
