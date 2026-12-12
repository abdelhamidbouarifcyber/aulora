"use client";

import { CheckCircle2, Mic } from "lucide-react";
import { useMemo, useState } from "react";
import { useBackend } from "@/components/providers/BackendProvider";
import { CountdownRing } from "@/components/ui/Countdown";
import { Badge, Callout } from "@/components/ui/Feedback";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { useLive } from "@/lib/hooks";
import { PHASE_LABEL, canEvaluate } from "@/lib/session";
import type { Evaluation, Participant, Session } from "@/lib/types";
import { WaitingRoom } from "@/modules/session/StudentRoom";
import { EvaluationForm } from "./EvaluationForm";

export function StudentPresentation({ session, me }: { session: Session; me: Participant }) {
  const backend = useBackend();
  const toast = useToast();
  const p = session.presentation!;
  const peers = session.grading.method !== "teacher";
  const mine = useLive<Evaluation[]>(peers ? (cb, err) => backend.watchMyPeerEvaluations(session.id, cb, err) : null, `mypeer:${session.id}:${peers}`);
  const [target, setTarget] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const evaluated = useMemo(() => new Set((mine.data ?? []).map((e) => e.presenterId)), [mine.data]);
  const pending = p.queue.filter((e) => canEvaluate(session, me.id, e.id) && !evaluated.has(e.id));
  const myPosition = p.queueIds.indexOf(me.id);

  if (p.currentIndex < 0) {
    return (
      <WaitingRoom session={session} me={me}>
        {p.orderLocked && (
          <div className="mx-auto mt-8 max-w-sm text-left">
            <p className="mb-2 text-sm font-semibold text-ink-2">Ordre de passage</p>
            <ol className="space-y-1.5" data-testid="student-order">
              {p.queue.map((e, i) => (
                <li key={e.id} className={cn("flex items-center gap-3 rounded-xl px-3 py-2", e.id === me.id ? "bg-accent-soft font-bold" : "bg-surface")}>
                  <span className="font-display text-sm font-bold tabular text-muted">{i + 1}</span>
                  {e.name}
                  {e.id === me.id && <span className="ml-auto text-xs">vous</span>}
                </li>
              ))}
            </ol>
          </div>
        )}
      </WaitingRoom>
    );
  }

  const current = p.queue[p.currentIndex] ?? null;
  const isMe = current?.id === me.id;
  const focusId = target ?? (current && pending.some((e) => e.id === current.id) ? current.id : pending[0]?.id ?? null);
  const focus = p.queue.find((e) => e.id === focusId) ?? null;

  return (
    <div className="space-y-6">
      <section className={cn("panel flex flex-col items-center p-6 text-center sm:p-8", isMe && "border-orange")}>
        {p.phase === "done" ? (
          <>
            <CheckCircle2 className="h-10 w-10 text-success" />
            <h1 className="mt-3 text-2xl font-bold">Toutes les présentations sont passées</h1>
          </>
        ) : (
          <>
            <Badge tone="live">{PHASE_LABEL[p.phase]}</Badge>
            {isMe ? (
              <>
                <span className="mt-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-orange text-black">
                  <Mic className="h-7 w-7" />
                </span>
                <h1 className="mt-3 text-3xl font-extrabold">C&apos;est à vous !</h1>
              </>
            ) : (
              <>
                <p className="mt-3 text-sm text-muted">Au tour de</p>
                <h1 className="font-display text-3xl font-extrabold">{current?.name}</h1>
              </>
            )}
            <CountdownRing className="mt-5" timer={p.timer} getNow={backend.serverNow} size={200} stroke={12} label={PHASE_LABEL[p.phase]} />
            {myPosition > p.currentIndex && (
              <p className="mt-4 text-ink-2">
                Votre passage : <strong>{myPosition - p.currentIndex === 1 ? "juste après" : `dans ${myPosition - p.currentIndex} présentations`}</strong>
              </p>
            )}
          </>
        )}
      </section>

      {peers && (
        <section className="panel p-5 sm:p-6" aria-labelledby="eval-title">
          <h2 id="eval-title" className="text-xl font-bold">
            Évaluer vos camarades
          </h2>
          {focus ? (
            <>
              {pending.length > 1 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {pending.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setTarget(e.id)}
                      className={cn("rounded-full border px-3 py-1 text-sm font-semibold", e.id === focus.id ? "border-night bg-night text-white dark:border-sky dark:bg-sky dark:text-black" : "border-line-strong")}
                    >
                      {e.name}
                    </button>
                  ))}
                </div>
              )}
              <p className="mt-3 mb-5 text-ink-2">
                Présentation de <strong>{focus.name}</strong>. Votre évaluation est envoyée une seule fois et ne peut plus être modifiée.
              </p>
              <EvaluationForm
                grading={session.grading}
                key={focus.id}
                busy={sending}
                submitLabel="Envoyer mon évaluation"
                onSubmit={async (scores, total) => {
                  setSending(true);
                  try {
                    await backend.submitPeerEvaluation(session.id, focus.id, scores, total);
                    toast.success(`Évaluation envoyée pour ${focus.name}.`);
                    setTarget(null);
                  } catch (err) {
                    toast.error(friendlyError(err));
                  } finally {
                    setSending(false);
                  }
                }}
              />
            </>
          ) : (
            <p className="mt-2 text-muted" data-testid="no-pending-eval">
              {isMe
                ? "Vous ne pouvez pas évaluer votre propre présentation."
                : evaluated.size > 0
                  ? `Merci ! ${evaluated.size} évaluation${evaluated.size > 1 ? "s" : ""} envoyée${evaluated.size > 1 ? "s" : ""}.`
                  : "L'évaluation s'ouvrira pendant la présentation de vos camarades."}
            </p>
          )}
        </section>
      )}
      {!peers && <Callout>Pour cette session, seul l&apos;enseignant attribue les notes.</Callout>}
    </div>
  );
}
