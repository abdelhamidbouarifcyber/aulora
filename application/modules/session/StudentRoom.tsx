"use client";

import { Award, CheckCircle2, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useBackend } from "@/components/providers/BackendProvider";
import { Button } from "@/components/ui/Button";
import { Callout, EmptyState, Spinner } from "@/components/ui/Feedback";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { formatNumber } from "@/lib/format";
import { useLive, useOnline } from "@/lib/hooks";
import type { Participant, PublishedResult, Session } from "@/lib/types";
import { StudentPresentation } from "@/modules/presentation/StudentPresentation";
import { StudentQuiz } from "@/modules/quiz/StudentQuiz";

export function StudentRoom({ sessionId }: { sessionId: string }) {
  const backend = useBackend();
  const router = useRouter();
  const online = useOnline();
  const session = useLive<Session | null>((cb, err) => backend.watchSession(sessionId, "student", cb, err), `s:${sessionId}`);
  const me = useLive<Participant | null>((cb, err) => backend.watchMyParticipant(sessionId, cb, err), `me:${sessionId}`);

  // Si l'étudiant n'a pas (ou plus) de place dans la session, retour à la saisie du code.
  useEffect(() => {
    if (!me.loading && !session.loading && me.data == null && session.data && session.data.status !== "ended") {
      router.replace(`/rejoindre?code=${session.data.code}`);
    }
  }, [me.loading, me.data, session.loading, session.data, router]);

  // Signal de présence + calage de l'horloge serveur.
  useEffect(() => {
    if (!me.data) return;
    void backend.heartbeat(sessionId);
    const id = setInterval(() => void backend.heartbeat(sessionId), 45_000);
    return () => clearInterval(id);
  }, [backend, sessionId, me.data?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (session.loading || me.loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner label="Chargement de la session…" />
      </div>
    );
  }
  if (session.error || !session.data) {
    return (
      <EmptyState title="Session indisponible" className="mx-auto mt-10 max-w-lg" action={<Button onClick={() => router.push("/rejoindre")}>Saisir un code</Button>}>
        {session.error ? friendlyError(session.error) : "Cette session n'existe plus."}
      </EmptyState>
    );
  }
  const s = session.data;
  if (!me.data) {
    return s.status === "ended" ? (
      <EmptyState title="Session terminée" className="mx-auto mt-10 max-w-lg">Cette session est terminée.</EmptyState>
    ) : (
      <div className="flex flex-1 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      {!online && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-warning-soft px-4 py-2.5 text-sm font-semibold text-warning">
          <WifiOff className="h-4 w-4" /> Connexion perdue. Reconnexion en cours…
        </div>
      )}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-sm text-muted">Connecté en tant que</p>
          <p className="font-display text-lg font-bold" data-testid="student-name">
            {me.data.displayName}
          </p>
        </div>
        <p className="max-w-[60%] truncate text-right text-sm font-semibold text-ink-2">{s.title}</p>
      </div>

      {s.status === "paused" && (
        <Callout tone="warning" className="mb-4" title="Pause">
          L&apos;enseignant a mis la session en pause. Le minuteur reprendra dans un instant.
        </Callout>
      )}

      {s.status === "ended" ? (
        <EndedView session={s} />
      ) : s.type === "quiz" ? (
        <StudentQuiz session={s} me={me.data} />
      ) : (
        <StudentPresentation session={s} me={me.data} />
      )}
    </div>
  );
}

/** Salle d'attente commune : description, bouton « Je suis prêt ». */
export function WaitingRoom({ session, me, children }: { session: Session; me: Participant; children?: React.ReactNode }) {
  const backend = useBackend();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <div className="panel tiers p-6 text-center sm:p-10">
      <div className="mx-auto flex h-16 w-16 items-center justify-center">
        <svg viewBox="0 0 64 64" className="h-16 w-16" aria-hidden>
          <path d="M54.83 35.42A24 24 0 0 1 9.17 35.42" fill="none" stroke="var(--line-strong)" strokeWidth="6" strokeLinecap="round" />
          <path d="M46.27 32.64A15 15 0 0 1 17.73 32.64" fill="none" stroke="var(--sky)" strokeWidth="6" strokeLinecap="round" />
          <circle cx="32" cy="26" r="8.5" fill="var(--orange)" className="live-dot" />
        </svg>
      </div>
      <h1 className="mt-4 text-2xl font-bold sm:text-3xl">Vous êtes dans la salle</h1>
      <p className="mt-2 text-ink-2">L&apos;activité commencera quand l&apos;enseignant la lancera. Gardez cette page ouverte.</p>
      {session.description && <p className="mx-auto mt-4 max-w-lg rounded-xl bg-surface-2 px-4 py-3 text-left text-sm text-ink-2">{session.description}</p>}
      <Button
        className="mt-6"
        size="lg"
        variant={me.ready ? "outline" : "live"}
        loading={busy}
        icon={me.ready ? <CheckCircle2 className="h-5 w-5 text-success" /> : undefined}
        onClick={async () => {
          setBusy(true);
          try {
            await backend.updateMyParticipant(session.id, { ready: !me.ready });
          } catch (err) {
            toast.error(friendlyError(err));
          } finally {
            setBusy(false);
          }
        }}
        data-testid="ready-toggle"
      >
        {me.ready ? "Prêt — l'enseignant est prévenu" : "Je suis prêt"}
      </Button>
      {children}
    </div>
  );
}

function EndedView({ session }: { session: Session }) {
  const backend = useBackend();
  const result = useLive<PublishedResult | null>((cb, err) => backend.watchMyResult(session.id, cb, err), `myresult:${session.id}:${session.resultsPublished}`);
  const r = result.data;
  return (
    <div className="panel p-6 text-center sm:p-10">
      {r && r.finalGrade != null ? (
        <>
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft">
            <Award className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-2xl font-bold">Votre note</h1>
          <p className="mt-4 font-display text-7xl font-extrabold tabular" data-testid="my-grade">
            {formatNumber(r.finalGrade)}
            <span className="text-3xl text-muted"> / {r.scaleMax}</span>
          </p>
          {session.type === "quiz" && r.correctCount != null && (
            <p className="mt-3 text-ink-2">
              {r.correctCount} bonne{r.correctCount > 1 ? "s" : ""} réponse{r.correctCount > 1 ? "s" : ""} sur {session.quiz?.questionCount ?? "?"} question{(session.quiz?.questionCount ?? 0) > 1 ? "s" : ""}
            </p>
          )}
          {session.type === "presentation" && (
            <dl className="mx-auto mt-6 grid max-w-sm grid-cols-2 gap-3 text-left">
              {r.teacherGrade != null && (
                <div className={cn("rounded-xl bg-surface-2 p-3", r.studentGrade == null && "col-span-2")}>
                  <dt className="text-xs text-muted">Enseignant</dt>
                  <dd className="font-display text-xl font-bold tabular">{formatNumber(r.teacherGrade)}</dd>
                </div>
              )}
              {r.studentGrade != null && (
                <div className={cn("rounded-xl bg-surface-2 p-3", r.teacherGrade == null && "col-span-2")}>
                  <dt className="text-xs text-muted">Camarades ({r.peerCount})</dt>
                  <dd className="font-display text-xl font-bold tabular">{formatNumber(r.studentGrade)}</dd>
                </div>
              )}
            </dl>
          )}
        </>
      ) : (
        <>
          <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
          <h1 className="mt-4 text-2xl font-bold">Session terminée</h1>
          <p className="mt-2 text-ink-2">
            {r ? "Aucune note ne vous a été attribuée pour cette session." : "Merci pour votre participation ! Votre note s'affichera ici dès que l'enseignant l'aura validée."}
          </p>
        </>
      )}
    </div>
  );
}
