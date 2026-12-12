"use client";

import { CheckCircle2, Eye, Flag, Maximize2, Pause, Play, SkipForward } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useBackend } from "@/components/providers/BackendProvider";
import { Button } from "@/components/ui/Button";
import { BarList } from "@/components/ui/Charts";
import { CountdownRing } from "@/components/ui/Countdown";
import { Callout, EmptyState } from "@/components/ui/Feedback";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { friendlyError } from "@/lib/errors";
import { useNow } from "@/lib/hooks";
import { choiceDistribution } from "@/lib/quiz";
import { quizEnd, quizGoTo, quizPause, quizResume, quizReveal, quizStart } from "@/lib/session";
import { isExpired } from "@/lib/timer";
import type { Participant, Question, Session } from "@/lib/types";
import { useResponses } from "@/modules/session/hooks";
import { Lobby } from "@/modules/session/Lobby";

export function QuizLive({ session, questions, participants, onShowResults }: { session: Session; questions: Question[]; participants: Participant[]; onShowResults: () => void }) {
  const backend = useBackend();
  const toast = useToast();
  const responses = useResponses(session.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const quiz = session.quiz!;
  const now = useNow(backend.serverNow, 500, session.status === "live");
  const sorted = useMemo(() => [...questions].sort((a, b) => a.order - b.order), [questions]);
  const current = sorted.find((q) => q.id === quiz.current?.id) ?? null;

  const currentId = quiz.current?.id ?? null;
  const answeredIds = useMemo(() => {
    const set = new Set<string>();
    if (!currentId) return set;
    for (const r of responses.data ?? []) if (r.questionId === currentId) set.add(r.participantId);
    return set;
  }, [responses.data, currentId]);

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

  const fullscreen = () => stageRef.current?.requestFullscreen?.().catch(() => {});

  /* Avant le démarrage */
  if (quiz.currentIndex < 0 && session.status !== "ended") {
    return (
      <div className="space-y-6">
        <Lobby session={session} participants={participants} />
        <div className="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-bold">Prêt à lancer ?</p>
            <p className="text-sm text-muted">
              {sorted.length === 0
                ? "Ajoutez au moins une question dans l'onglet Questions."
                : `${sorted.length} question${sorted.length > 1 ? "s" : ""}. Les étudiants qui arrivent en retard pourront répondre aux questions suivantes.`}
            </p>
          </div>
          <Button size="lg" icon={<Play className="h-5 w-5" />} disabled={sorted.length === 0} loading={busy === "start"} onClick={() => run("start", () => quizStart(sorted))} data-testid="start-quiz">
            Lancer le quiz
          </Button>
        </div>
      </div>
    );
  }

  if (session.status === "ended") {
    return (
      <EmptyState
        title="Quiz terminé"
        icon={<CheckCircle2 className="h-7 w-7 text-success" />}
        action={<Button onClick={onShowResults}>Voir et valider les résultats</Button>}
      >
        {answeredIds.size} réponse{answeredIds.size > 1 ? "s" : ""} à la dernière question. Les notes sont calculées automatiquement : vérifiez-les puis publiez-les.
      </EmptyState>
    );
  }

  const expired = quiz.phase === "question" && isExpired(quiz.timer, now);
  const isLast = quiz.currentIndex >= sorted.length - 1;
  const dist = current ? choiceDistribution(responses.data ?? [], current.id, current.choices.length) : [];
  const allAnswered = participants.length > 0 && answeredIds.size >= participants.length;

  return (
    <div ref={stageRef} className="space-y-6 bg-bg">
      <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
        <div className="panel p-6 sm:p-8">
          {current ? (
            <>
              <div className="flex items-center justify-between text-sm font-semibold text-muted">
                <span>
                  Question {quiz.currentIndex + 1} / {sorted.length}
                </span>
                <span>{quiz.phase === "review" ? "Correction" : session.status === "paused" ? "En pause" : "Les étudiants répondent"}</span>
              </div>
              <h2 className="mt-3 text-2xl font-bold sm:text-3xl" data-testid="live-question">
                {current.text}
              </h2>
              <div className="mt-6">
                <BarList
                  items={current.choices.map((c, i) => ({ label: `${i === current.correctIndex ? "✓ " : ""}${c}`, value: dist[i] ?? 0 }))}
                  max={Math.max(1, answeredIds.size)}
                  highlightIndex={quiz.phase === "review" ? current.correctIndex : null}
                  format={(v) => `${v}`}
                />
              </div>
              {quiz.phase === "review" && current.explanation && <Callout className="mt-5" title="Explication">{current.explanation}</Callout>}
            </>
          ) : (
            <p className="text-muted">Question introuvable : elle a peut-être été supprimée.</p>
          )}
        </div>
        <div className="panel flex flex-col items-center justify-center gap-4 p-6">
          <CountdownRing timer={quiz.timer} getNow={backend.serverNow} size={220} label={quiz.phase === "review" ? "Correction" : undefined} />
          <p className="text-center">
            <span className="font-display text-3xl font-bold tabular" data-testid="answered-count">
              {answeredIds.size}
            </span>
            <span className="text-muted"> / {participants.length} ont répondu</span>
          </p>
        </div>
      </div>

      {(expired || allAnswered) && quiz.phase === "question" && (
        <Callout title={expired ? "Temps écoulé" : "Tout le monde a répondu"}>Affichez la réponse, puis passez à la suite.</Callout>
      )}

      <div className="panel flex flex-wrap items-center gap-2 p-4">
        {session.status === "paused" ? (
          <Button variant="live" icon={<Play className="h-4 w-4" />} loading={busy === "resume"} onClick={() => run("resume", () => quizResume(session))}>
            Reprendre
          </Button>
        ) : (
          quiz.phase === "question" && (
            <Button variant="outline" icon={<Pause className="h-4 w-4" />} loading={busy === "pause"} onClick={() => run("pause", () => quizPause(session, backend.serverNow()))}>
              Pause
            </Button>
          )
        )}
        {quiz.phase === "question" && current && (
          <Button
            variant="secondary"
            icon={<Eye className="h-4 w-4" />}
            loading={busy === "reveal"}
            onClick={() => run("reveal", () => quizReveal(session, current, backend.serverNow(), quiz.showCorrectionToStudents))}
            data-testid="reveal"
          >
            Afficher la réponse
          </Button>
        )}
        {!isLast ? (
          <Button icon={<SkipForward className="h-4 w-4" />} loading={busy === "next"} onClick={() => run("next", () => quizGoTo(sorted, quiz.currentIndex + 1))} data-testid="next-question">
            Question suivante
          </Button>
        ) : (
          <Button icon={<Flag className="h-4 w-4" />} onClick={() => setConfirmEnd(true)} data-testid="end-quiz">
            Terminer le quiz
          </Button>
        )}
        <span className="ml-auto flex gap-2">
          {!isLast && (
            <Button variant="ghost" icon={<Flag className="h-4 w-4" />} onClick={() => setConfirmEnd(true)}>
              Terminer maintenant
            </Button>
          )}
          <Button variant="ghost" icon={<Maximize2 className="h-4 w-4" />} onClick={fullscreen} className="hidden sm:inline-flex">
            Plein écran
          </Button>
        </span>
      </div>

      <Lobby session={session} participants={participants} doneIds={answeredIds} doneLabel="A répondu" />

      <Modal
        open={confirmEnd}
        onClose={() => setConfirmEnd(false)}
        title="Terminer le quiz ?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmEnd(false)}>
              Continuer le quiz
            </Button>
            <Button
              loading={busy === "end"}
              onClick={async () => {
                await run("end", () => quizEnd());
                setConfirmEnd(false);
                onShowResults();
              }}
              data-testid="confirm-end"
            >
              Terminer
            </Button>
          </>
        }
      >
        <p className="text-ink-2">Les étudiants ne pourront plus répondre. Vous passerez ensuite à la validation des notes.</p>
      </Modal>
    </div>
  );
}
