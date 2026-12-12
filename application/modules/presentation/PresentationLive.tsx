"use client";

import { Check, CheckCircle2, Flag, Maximize2, MessageCircleQuestion, Pause, Play, SkipForward } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useBackend } from "@/components/providers/BackendProvider";
import { Button } from "@/components/ui/Button";
import { CountdownRing } from "@/components/ui/Countdown";
import { Badge, Callout, EmptyState } from "@/components/ui/Feedback";
import { Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { useNow } from "@/lib/hooks";
import {
  PHASE_LABEL,
  nextPhase,
  presentationAdvancePhase,
  presentationEnd,
  presentationNextStudent,
  presentationPause,
  presentationResume,
  presentationStart,
} from "@/lib/session";
import { isExpired } from "@/lib/timer";
import type { Participant, Session } from "@/lib/types";
import { usePeerEvaluations, useTeacherEvaluations } from "@/modules/session/hooks";
import { Lobby } from "@/modules/session/Lobby";
import { EvaluationForm } from "./EvaluationForm";
import { OrderBuilder } from "./OrderBuilder";

export function PresentationLive({ session, participants, onShowResults }: { session: Session; participants: Participant[]; onShowResults: () => void }) {
  const backend = useBackend();
  const toast = useToast();
  const p = session.presentation!;
  const teacherGrades = session.grading.method !== "students";
  const peerGrades = session.grading.method !== "teacher";
  const teacherEvals = useTeacherEvaluations(session.id, teacherGrades);
  const peerEvals = usePeerEvaluations(session.id, peerGrades);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [gradeFor, setGradeFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const now = useNow(backend.serverNow, 500, session.status === "live");

  const run = async (label: string, patchFn: () => Record<string, unknown>) => {
    setBusy(label);
    try {
      await backend.updateSession(session.id, patchFn());
    } catch (err) {
      toast.error(err instanceof Error && !("code" in err) ? err.message : friendlyError(err));
    } finally {
      setBusy(null);
    }
  };

  const gradedIds = useMemo(() => new Set((teacherEvals.data ?? []).map((e) => e.presenterId)), [teacherEvals.data]);
  const peerCount = (id: string | null) => (id ? (peerEvals.data ?? []).filter((e) => e.presenterId === id).length : 0);

  /* Avant le début */
  if (p.currentIndex < 0 && session.status !== "ended") {
    return (
      <div className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-[auto_1fr]">
          <div className="panel flex justify-center p-5">
            <Lobby session={session} participants={participants} compact />
          </div>
          <OrderBuilder session={session} participants={participants} />
        </div>
        <div className="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-bold">Commencer les présentations</p>
            <p className="text-sm text-muted">{p.orderLocked ? `${p.queue.length} présentateur${p.queue.length > 1 ? "s" : ""}, dans l'ordre validé.` : "Validez d'abord l'ordre de passage."}</p>
          </div>
          <Button size="lg" icon={<Play className="h-5 w-5" />} disabled={!p.orderLocked} loading={busy === "start"} onClick={() => run("start", () => presentationStart(session))} data-testid="start-presentations">
            Commencer
          </Button>
        </div>
      </div>
    );
  }

  const current = p.queue[p.currentIndex] ?? null;
  const upcoming = p.queue[p.currentIndex + 1] ?? null;
  const expired = isExpired(p.timer, now);
  const allDone = p.phase === "done";
  const selectedId = gradeFor ?? current?.id ?? p.doneIds[p.doneIds.length - 1] ?? null;
  const selected = p.queue.find((q) => q.id === selectedId) ?? null;
  const existing = (teacherEvals.data ?? []).find((e) => e.presenterId === selectedId) ?? null;
  const following = nextPhase(p);

  return (
    <div className="space-y-6">
      <div ref={stageRef} className="grid gap-6 bg-bg xl:grid-cols-[1.3fr_1fr]">
        <section className="panel flex flex-col items-center p-6 text-center sm:p-10" aria-label="Scène">
          {allDone || session.status === "ended" ? (
            <EmptyState title="Toutes les présentations sont passées" icon={<CheckCircle2 className="h-7 w-7 text-success" />} className="w-full border-0" action={session.status !== "ended" ? <Button onClick={() => setConfirmEnd(true)} icon={<Flag className="h-4 w-4" />}>Terminer la session</Button> : <Button onClick={onShowResults}>Voir les résultats</Button>}>
              {session.status === "ended" ? "La session est terminée. Vérifiez puis publiez les notes." : "Terminez la session pour clôturer les évaluations, puis validez les notes."}
            </EmptyState>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Badge tone={session.status === "paused" ? "warning" : "live"}>
                  {session.status === "paused" ? "En pause" : PHASE_LABEL[p.phase]}
                </Badge>
                <span className="text-sm font-semibold text-muted tabular">
                  {p.currentIndex + 1} / {p.queue.length}
                </span>
              </div>
              <p className="mt-3 text-sm text-muted">Au tour de</p>
              <h2 className="font-display text-4xl font-extrabold sm:text-5xl" data-testid="current-presenter">
                {current?.name}
              </h2>
              <CountdownRing className="mt-6" timer={p.timer} getNow={backend.serverNow} size={300} stroke={16} label={PHASE_LABEL[p.phase]} />
              {upcoming && (
                <p className="mt-6 text-ink-2">
                  Ensuite : <strong>{upcoming.name}</strong>
                </p>
              )}
              {expired && session.status === "live" && (
                <Callout tone="warning" className="mt-4 text-left">
                  Temps écoulé. {following ? `Passez à l'étape « ${PHASE_LABEL[following]} » ou à l'étudiant suivant.` : "Passez à l'étudiant suivant."}
                </Callout>
              )}
            </>
          )}
        </section>

        <aside className="space-y-6">
          <section className="panel p-5" aria-labelledby="queue-title">
            <h3 id="queue-title" className="mb-3 font-bold">
              File de passage
            </h3>
            <ol className="max-h-80 space-y-1.5 overflow-y-auto">
              {p.queue.map((e, i) => {
                const done = p.doneIds.includes(e.id);
                const isCurrent = e.id === p.currentId;
                return (
                  <li key={e.id} className={cn("flex items-center gap-3 rounded-xl px-3 py-2", isCurrent ? "bg-accent-soft" : done ? "opacity-70" : "")}>
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold",
                        done ? "bg-success-soft text-success" : isCurrent ? "bg-orange text-black" : "bg-surface-3",
                      )}
                    >
                      {done ? <Check className="h-4 w-4" /> : i + 1}
                    </span>
                    <span className={cn("flex-1 truncate", isCurrent && "font-bold")}>{e.name}</span>
                    {teacherGrades && gradedIds.has(e.id) && <Badge tone="success">Noté</Badge>}
                    {peerGrades && peerCount(e.id) > 0 && <span className="text-xs text-muted tabular">{peerCount(e.id)} avis</span>}
                  </li>
                );
              })}
            </ol>
          </section>

          {teacherGrades && selected && (
            <section className="panel p-5" aria-labelledby="grade-title">
              <div className="mb-4 flex flex-col gap-2">
                <h3 id="grade-title" className="font-bold">
                  Votre évaluation
                </h3>
                <Select
                  aria-label="Étudiant à évaluer"
                  value={selected.id}
                  onChange={(e) => setGradeFor(e.target.value)}
                >
                  {p.queue
                    .filter((e) => e.id === p.currentId || p.doneIds.includes(e.id))
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                        {e.id === p.currentId ? " (en cours)" : ""}
                      </option>
                    ))}
                </Select>
              </div>
              <EvaluationForm
                grading={session.grading}
                initial={existing?.scores ?? null}
                key={`${selected.id}:${existing?.createdAt ?? "new"}`}
                busy={saving}
                submitLabel={existing ? "Mettre à jour ma note" : "Enregistrer ma note"}
                onSubmit={async (scores, total) => {
                  setSaving(true);
                  try {
                    await backend.saveTeacherEvaluation(session.id, selected.id, scores, total);
                    toast.success(`Note enregistrée pour ${selected.name}.`);
                  } catch (err) {
                    toast.error(friendlyError(err));
                  } finally {
                    setSaving(false);
                  }
                }}
              />
            </section>
          )}
          {!teacherGrades && (
            <Callout>
              Notation par les étudiants : chaque camarade évalue la présentation depuis son téléphone. {current ? `${peerCount(current.id)} évaluation(s) reçue(s) pour ${current.name}.` : ""}
            </Callout>
          )}
        </aside>
      </div>

      {session.status !== "ended" && !allDone && (
        <div className="panel flex flex-wrap items-center gap-2 p-4">
          {session.status === "paused" ? (
            <Button variant="live" icon={<Play className="h-4 w-4" />} loading={busy === "resume"} onClick={() => run("resume", () => presentationResume(session, backend.serverNow()))} data-testid="resume">
              Reprendre
            </Button>
          ) : (
            <Button variant="outline" icon={<Pause className="h-4 w-4" />} loading={busy === "pause"} onClick={() => run("pause", () => presentationPause(session, backend.serverNow()))} data-testid="pause">
              Pause
            </Button>
          )}
          {following && (
            <Button variant="secondary" icon={<MessageCircleQuestion className="h-4 w-4" />} loading={busy === "phase"} onClick={() => run("phase", () => presentationAdvancePhase(session))}>
              {following === "presentation" ? "Commencer la présentation" : "Passer aux questions"}
            </Button>
          )}
          <Button icon={<SkipForward className="h-4 w-4" />} loading={busy === "next"} onClick={() => run("next", () => presentationNextStudent(session))} data-testid="next-presenter">
            {upcoming ? "Étudiant suivant" : "Terminer le dernier passage"}
          </Button>
          <span className="ml-auto flex gap-2">
            <Button variant="ghost" icon={<Flag className="h-4 w-4" />} onClick={() => setConfirmEnd(true)}>
              Terminer la session
            </Button>
            <Button variant="ghost" icon={<Maximize2 className="h-4 w-4" />} onClick={() => stageRef.current?.requestFullscreen?.().catch(() => {})} className="hidden sm:inline-flex">
              Plein écran
            </Button>
          </span>
        </div>
      )}

      <Modal
        open={confirmEnd}
        onClose={() => setConfirmEnd(false)}
        title="Terminer la session ?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmEnd(false)}>
              Annuler
            </Button>
            <Button
              loading={busy === "end"}
              data-testid="confirm-end"
              onClick={async () => {
                await run("end", () => presentationEnd(session));
                setConfirmEnd(false);
                onShowResults();
              }}
            >
              Terminer
            </Button>
          </>
        }
      >
        <p className="text-ink-2">Les étudiants ne pourront plus envoyer d&apos;évaluation. Vous pourrez encore compléter vos propres notes avant de publier.</p>
      </Modal>
    </div>
  );
}
