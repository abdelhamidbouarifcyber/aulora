"use client";

import { CheckCircle2, Clock, Send, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useBackend } from "@/components/providers/BackendProvider";
import { Button } from "@/components/ui/Button";
import { CountdownBar } from "@/components/ui/Countdown";
import { Callout } from "@/components/ui/Feedback";
import { useToast } from "@/components/ui/Toast";
import { errorCode, friendlyError } from "@/lib/errors";
import { useLive, useNow } from "@/lib/hooks";
import { isExpired } from "@/lib/timer";
import type { Participant, QuizResponse, Session } from "@/lib/types";
import { WaitingRoom } from "@/modules/session/StudentRoom";
import { QuestionCard } from "./QuestionCard";

export function StudentQuiz({ session, me }: { session: Session; me: Participant }) {
  const backend = useBackend();
  const toast = useToast();
  const quiz = session.quiz!;
  const q = quiz.current;
  const mine = useLive<QuizResponse[]>((cb, err) => backend.watchMyResponses(session.id, cb, err), `myresp:${session.id}`);
  // Sélection et erreur sont rattachées à la question : elles se réinitialisent seules à la question suivante.
  const [selection, setSelection] = useState<{ qid: string; index: number } | null>(null);
  const [sending, setSending] = useState(false);
  const [errorState, setErrorState] = useState<{ qid: string; message: string } | null>(null);
  const now = useNow(backend.serverNow, 300, session.status === "live" && quiz.phase === "question");

  const selected = q && selection?.qid === q.id ? selection.index : null;
  const error = q && errorState?.qid === q.id ? errorState.message : null;
  const setError = (message: string | null) => setErrorState(q && message ? { qid: q.id, message } : null);

  const myAnswer = useMemo(() => (q ? (mine.data ?? []).find((r) => r.questionId === q.id) ?? null : null), [mine.data, q]);

  // Marque « terminé » après la dernière question répondue.
  useEffect(() => {
    if (!q || me.completed) return;
    if (myAnswer && quiz.currentIndex === quiz.questionCount - 1) void backend.updateMyParticipant(session.id, { completed: true }).catch(() => {});
  }, [myAnswer, q, quiz.currentIndex, quiz.questionCount, me.completed, backend, session.id]);

  if (quiz.currentIndex < 0 || !q) return <WaitingRoom session={session} me={me} />;

  const expired = quiz.phase === "question" && isExpired(quiz.timer, now);
  const canAnswer = session.status === "live" && quiz.phase === "question" && !myAnswer && !expired;
  const revealed = quiz.phase === "review" && q.correctIndex != null;

  const submit = async () => {
    if (selected == null || !canAnswer) return;
    setSending(true);
    setError(null);
    try {
      await backend.submitAnswer(session.id, q.id, selected);
    } catch (err) {
      const code = errorCode(err);
      setError(friendlyError(err));
      if (code !== "ALREADY_ANSWERED") toast.error(friendlyError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="panel p-5 sm:p-8">
      {quiz.phase === "question" && (
        <div className="mb-5">
          <CountdownBar timer={quiz.timer} getNow={backend.serverNow} />
        </div>
      )}
      <QuestionCard
        question={q}
        total={quiz.questionCount}
        selected={myAnswer ? myAnswer.choiceIndex : selected}
        submittedChoice={myAnswer?.choiceIndex ?? null}
        onSelect={(i) => canAnswer && setSelection({ qid: q.id, index: i })}
        disabled={!canAnswer}
        highlightCorrect={revealed ? q.correctIndex : null}
      />

      <div className="mt-6">
        {myAnswer ? (
          revealed ? (
            myAnswer.choiceIndex === q.correctIndex ? (
              <Callout title="Bonne réponse !">{q.explanation || `+${q.points} point${q.points > 1 ? "s" : ""}.`}</Callout>
            ) : (
              <Callout tone="danger" title="Pas cette fois">
                {q.explanation || "Regardez la bonne réponse en vert."}
              </Callout>
            )
          ) : (
            <p className="flex items-center gap-2 font-semibold text-success" data-testid="answer-sent">
              <CheckCircle2 className="h-5 w-5" /> Réponse envoyée. Attendez la question suivante.
            </p>
          )
        ) : quiz.phase === "review" || expired ? (
          <p className="flex items-center gap-2 font-semibold text-muted">
            {expired ? <Clock className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
            {revealed ? "Vous n'avez pas répondu à cette question." : "Temps écoulé. Attendez la question suivante."}
          </p>
        ) : (
          <Button size="lg" block icon={<Send className="h-5 w-5" />} disabled={selected == null || !canAnswer} loading={sending} onClick={submit} data-testid="submit-answer">
            Valider ma réponse
          </Button>
        )}
        {error && !myAnswer && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
        {quiz.phase === "review" && !revealed && myAnswer && <p className="mt-2 text-sm text-muted">L&apos;enseignant corrige au tableau.</p>}
      </div>
    </div>
  );
}
