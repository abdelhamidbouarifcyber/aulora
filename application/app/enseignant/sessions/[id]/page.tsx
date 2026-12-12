"use client";

import { ArrowLeft, Copy, ExternalLink, ListChecks, Presentation } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/layout/TeacherShell";
import { Button } from "@/components/ui/Button";
import { Callout, EmptyState, Skeleton, StatusBadge } from "@/components/ui/Feedback";
import { Segmented } from "@/components/ui/Segmented";
import { useToast } from "@/components/ui/Toast";
import { formatCode } from "@/lib/code";
import { friendlyError } from "@/lib/errors";
import { ACTIVITY_LABEL, METHOD_LABEL, formatDate, isSessionExpired } from "@/lib/format";
import type { Session } from "@/lib/types";
import { PresentationLive } from "@/modules/presentation/PresentationLive";
import { QuestionEditor } from "@/modules/quiz/QuestionEditor";
import { QuizLive } from "@/modules/quiz/QuizLive";
import { ResultsPanel } from "@/modules/results/ResultsPanel";
import { useParticipants, useQuestions, useTeacherSession } from "@/modules/session/hooks";

type Tab = "prepare" | "live" | "results";

export default function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const session = useTeacherSession(id);

  if (session.loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (session.error || !session.data) {
    return (
      <EmptyState title="Session introuvable" action={<Link href="/enseignant/sessions" className="font-semibold underline">Retour à mes sessions</Link>}>
        {session.error ? friendlyError(session.error) : "Elle a peut-être été supprimée."}
      </EmptyState>
    );
  }
  return <SessionView session={session.data} />;
}

function defaultTab(s: Session): Tab {
  if (s.status === "ended") return "results";
  if (s.status === "live" || s.status === "paused") return "live";
  if (s.type === "quiz") return "prepare";
  return "live";
}

function SessionView({ session }: { session: Session }) {
  const toast = useToast();
  const participants = useParticipants(session.id);
  const questions = useQuestions(session.id, session.type === "quiz");
  const [tab, setTab] = useState<Tab>(() => {
    if (typeof window !== "undefined" && window.location.hash === "#resultats") return "results";
    return defaultTab(session);
  });

  // Bascule automatiquement sur « Direct » quand la session démarre.
  const [prevStatus, setPrevStatus] = useState(session.status);
  if (prevStatus !== session.status) {
    setPrevStatus(session.status);
    if (prevStatus === "lobby" && session.status === "live") setTab("live");
  }

  const tabs: { value: Tab; label: string }[] =
    session.type === "quiz"
      ? [
          { value: "prepare", label: "Questions" },
          { value: "live", label: "Salle et direct" },
          { value: "results", label: "Résultats" },
        ]
      : [
          { value: "live", label: "Salle et direct" },
          { value: "results", label: "Résultats" },
        ];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(session.code);
      toast.success("Code copié.");
    } catch {
      toast.error("Copie impossible : notez le code affiché.");
    }
  };

  const list = participants.data ?? [];

  return (
    <>
      <PageHeader
        back={
          <Link href="/enseignant/sessions" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> Mes sessions
          </Link>
        }
        title={session.title}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusBadge status={session.status} />
            <span className="inline-flex items-center gap-1.5">
              {session.type === "quiz" ? <ListChecks className="h-4 w-4" /> : <Presentation className="h-4 w-4" />}
              {ACTIVITY_LABEL[session.type]}
            </span>
            {session.className && <span>{session.className}</span>}
            <span>{formatDate(session.date)}</span>
            {session.type === "presentation" && <span>{METHOD_LABEL[session.grading.method]}</span>}
          </span>
        }
        actions={
          <div className="flex items-center gap-2 rounded-[var(--radius-panel)] border border-line bg-surface py-1.5 pr-1.5 pl-4">
            <span className="text-sm text-muted">Code</span>
            <span className="font-display text-2xl font-extrabold tabular" data-testid="session-code">
              {formatCode(session.code)}
            </span>
            <Button variant="ghost" size="sm" icon={<Copy className="h-4 w-4" />} onClick={copy} aria-label="Copier le code" />
            <a
              href={`/rejoindre?code=${session.code}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] px-3 text-sm font-semibold text-ink-2 hover:bg-surface-2"
              title="Ouvrir la page étudiant dans un nouvel onglet"
            >
              <ExternalLink className="h-4 w-4" /> <span className="hidden sm:inline">Vue étudiant</span>
            </a>
          </div>
        }
      />

      {session.description && <p className="-mt-4 mb-6 max-w-3xl text-ink-2">{session.description}</p>}
      {isSessionExpired(session) && (
        <Callout tone="warning" className="mb-6" title="Session expirée">
          La date prévue est passée : les étudiants ne peuvent plus rejoindre. Créez une nouvelle session pour une autre séance.
        </Callout>
      )}
      {participants.error != null && <Callout tone="danger" className="mb-6">{friendlyError(participants.error)}</Callout>}

      <Segmented label="Sections de la session" value={tab} onChange={setTab} options={tabs} className="mb-6" />

      {tab === "prepare" && session.type === "quiz" && <QuestionEditor session={session} />}
      {tab === "live" && session.type === "quiz" && (
        <QuizLive session={session} questions={questions.data ?? []} participants={list} onShowResults={() => setTab("results")} />
      )}
      {tab === "live" && session.type === "presentation" && <PresentationLive session={session} participants={list} onShowResults={() => setTab("results")} />}
      {tab === "results" && <ResultsPanel session={session} participants={list} />}
    </>
  );
}
