"use client";

import { CheckCircle2, FileDown, FileSpreadsheet, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { useBackend } from "@/components/providers/BackendProvider";
import { Button } from "@/components/ui/Button";
import { Columns } from "@/components/ui/Charts";
import { Badge, Callout, EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { formatNumber, formatRelative } from "@/lib/format";
import { computePresentationResults } from "@/lib/grading";
import { computeQuizResults } from "@/lib/quiz";
import type { Participant, ResultRow, Session } from "@/lib/types";
import { usePeerEvaluations, usePublishedResults, useQuestions, useResponses, useTeacherEvaluations } from "@/modules/session/hooks";
import { exportCSV, exportPDF, resultColumns } from "./exports";

export function ResultsPanel({ session, participants }: { session: Session; participants: Participant[] }) {
  const backend = useBackend();
  const toast = useToast();
  const isQuiz = session.type === "quiz";
  const questions = useQuestions(session.id, isQuiz);
  const responses = useResponses(session.id, isQuiz);
  const teacherEvals = useTeacherEvaluations(session.id, !isQuiz);
  const peerEvals = usePeerEvaluations(session.id, !isQuiz);
  const published = usePublishedResults(session.id);
  const [overrides, setOverrides] = useState<Record<string, number | null>>({});
  const [confirm, setConfirm] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loading = isQuiz ? questions.loading || responses.loading : teacherEvals.loading || peerEvals.loading;

  // Les notes publiées servent de point de départ pour les ajustements déjà faits.
  const publishedOverrides = useMemo(() => {
    const o: Record<string, number> = {};
    for (const r of published.data ?? []) if (r.adjusted && r.finalGrade != null) o[r.participantId] = r.finalGrade;
    return o;
  }, [published.data]);
  const effectiveOverrides = useMemo(() => ({ ...publishedOverrides, ...overrides }), [publishedOverrides, overrides]);

  const rows: ResultRow[] = useMemo(() => {
    if (isQuiz) {
      // Inclut aussi les étudiants retirés qui ont répondu ? Non : seuls les participants présents sont notés.
      return computeQuizResults({
        questions: questions.data ?? [],
        responses: responses.data ?? [],
        participants,
        scaleMax: session.grading.scaleMax,
        overrides: effectiveOverrides,
      });
    }
    const queue = session.presentation?.queue.length ? session.presentation.queue : participants.map((p) => ({ id: p.id, name: p.displayName }));
    return computePresentationResults({
      grading: session.grading,
      queue,
      teacherEvaluations: teacherEvals.data ?? [],
      peerEvaluations: peerEvals.data ?? [],
      overrides: effectiveOverrides,
    });
  }, [isQuiz, questions.data, responses.data, participants, session, teacherEvals.data, peerEvals.data, effectiveOverrides]);

  const cols = resultColumns(session);
  const graded = rows.filter((r) => r.finalGrade != null);
  const average = graded.length ? graded.reduce((a, r) => a + (r.finalGrade as number), 0) / graded.length : null;
  const incomplete = rows.filter((r) => r.status !== "complet").length;

  // Répartition des notes en 5 tranches
  const scale = session.grading.scaleMax;
  const buckets = [0, 1, 2, 3, 4].map((i) => {
    const lo = (scale / 5) * i;
    const hi = (scale / 5) * (i + 1);
    return {
      label: `${formatNumber(lo)}–${formatNumber(hi)}`,
      value: graded.filter((r) => (r.finalGrade as number) >= lo && ((r.finalGrade as number) < hi || (i === 4 && (r.finalGrade as number) <= hi))).length,
    };
  });

  const publish = async () => {
    setPublishing(true);
    try {
      await backend.publishResults(session.id, rows);
      toast.success("Notes validées et publiées. Les étudiants peuvent voir leur note.");
      setConfirm(false);
      setOverrides({});
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setPublishing(false);
    }
  };

  if (loading) return <Skeleton className="h-64" />;

  if (rows.length === 0) {
    return (
      <EmptyState title="Pas encore de résultats">
        {isQuiz ? "Les résultats apparaîtront dès que des étudiants auront répondu." : "Les résultats apparaîtront quand l'ordre de passage sera défini et les évaluations envoyées."}
      </EmptyState>
    );
  }

  const lastPublished = (published.data ?? []).reduce((m, r) => Math.max(m, r.validatedAt ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section className="panel grid grid-cols-2 gap-px overflow-hidden bg-line">
          {[
            { label: "Moyenne", value: average == null ? "—" : `${formatNumber(Math.round(average * 100) / 100)} / ${scale}` },
            { label: "Étudiants notés", value: `${graded.length} / ${rows.length}` },
            { label: "Note la plus haute", value: graded.length ? `${formatNumber(Math.max(...graded.map((r) => r.finalGrade as number)))}` : "—" },
            { label: "Note la plus basse", value: graded.length ? `${formatNumber(Math.min(...graded.map((r) => r.finalGrade as number)))}` : "—" },
          ].map((s) => (
            <div key={s.label} className="bg-surface p-5">
              <p className="text-sm text-muted">{s.label}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular sm:text-3xl">{s.value}</p>
            </div>
          ))}
        </section>
        <section className="panel p-5">
          <h3 className="mb-2 font-bold">Répartition des notes</h3>
          <Columns items={buckets} max={Math.max(1, ...buckets.map((b) => b.value))} height={110} valueFormat={(v) => `${v}`} />
        </section>
      </div>

      {session.status !== "ended" && <Callout tone="warning">La session n&apos;est pas terminée : les notes peuvent encore changer.</Callout>}
      {incomplete > 0 && (
        <Callout>
          {incomplete} étudiant{incomplete > 1 ? "s ont" : " a"} une note partielle ou absente
          {isQuiz ? " (questions sans réponse)." : session.grading.method === "combined" ? " (note enseignant ou note des camarades manquante : seule la note disponible est utilisée)." : "."} Vous pouvez saisir
          une note ajustée dans la dernière colonne.
        </Callout>
      )}

      <section className="panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold">Notes par étudiant</h3>
            {session.resultsPublished ? (
              <Badge tone="success">
                <CheckCircle2 className="h-3.5 w-3.5" /> Publiées {lastPublished ? formatRelative(lastPublished) : ""}
              </Badge>
            ) : (
              <Badge tone="warning">Non publiées</Badge>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" icon={<FileSpreadsheet className="h-4 w-4" />} onClick={() => exportCSV(session, rows)} data-testid="export-csv">
              CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<FileDown className="h-4 w-4" />}
              loading={exporting}
              onClick={async () => {
                setExporting(true);
                try {
                  await exportPDF(session, rows);
                } catch {
                  toast.error("La création du PDF a échoué. Réessayez.");
                } finally {
                  setExporting(false);
                }
              }}
              data-testid="export-pdf"
            >
              PDF
            </Button>
            <Button size="sm" icon={<Send className="h-4 w-4" />} onClick={() => setConfirm(true)} data-testid="publish">
              {session.resultsPublished ? "Mettre à jour la publication" : "Valider et publier"}
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm" data-testid="results-table">
            <thead className="bg-surface-2 text-muted">
              <tr>
                {cols.slice(0, -2).map((c) => (
                  <th key={c.header} scope="col" className="px-4 py-3 font-semibold">
                    {c.header}
                  </th>
                ))}
                <th scope="col" className="px-4 py-3 font-semibold">
                  Note calculée
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Note finale (/{scale})
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.participantId}>
                  {cols.slice(0, -2).map((c, i) => {
                    const v = c.value(r);
                    return (
                      <td key={c.header} className={cn("px-4 py-3", i === 0 ? "font-semibold" : "tabular")}>
                        {v == null ? <span className="text-muted">—</span> : typeof v === "number" ? formatNumber(v) : v}
                      </td>
                    );
                  })}
                  <td className="px-4 py-3 tabular text-ink-2">{r.computedGrade == null ? "—" : formatNumber(r.computedGrade)}</td>
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={scale}
                        step={0.25}
                        aria-label={`Note finale de ${r.displayName}`}
                        value={overrides[r.participantId] !== undefined ? (overrides[r.participantId] ?? "") : (r.finalGrade ?? "")}
                        onChange={(e) => {
                          const v = e.target.value === "" ? null : Number(e.target.value);
                          setOverrides((o) => ({ ...o, [r.participantId]: v }));
                        }}
                        className={cn(
                          "h-10 w-24 rounded-lg border bg-surface px-2 font-display font-bold tabular focus:border-sky focus:outline-none",
                          r.adjusted ? "border-orange" : "border-line-strong",
                        )}
                        data-testid={`final-${r.displayName}`}
                      />
                      {r.adjusted && <Badge tone="accent">ajustée</Badge>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Valider et publier les notes ?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Annuler
            </Button>
            <Button onClick={publish} loading={publishing} data-testid="confirm-publish">
              Publier
            </Button>
          </>
        }
      >
        <p className="text-ink-2">
          Chaque étudiant verra sa propre note finale (et uniquement la sienne) sur sa page de session. Vous pourrez republier si vous corrigez une note.
        </p>
      </Modal>
    </div>
  );
}
