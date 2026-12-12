"use client";

import { ArrowUpRight, ListChecks, Plus, Presentation, UserPlus } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/TeacherShell";
import { useBackend } from "@/components/providers/BackendProvider";
import { useActiveTeacher } from "@/components/providers/TeacherProvider";
import { LinkButton } from "@/components/ui/Button";
import { Columns } from "@/components/ui/Charts";
import { Callout, EmptyState, Skeleton, StatusBadge } from "@/components/ui/Feedback";
import { formatCode } from "@/lib/code";
import { friendlyError } from "@/lib/errors";
import { ACTIVITY_LABEL, formatRelative, formatShortDate } from "@/lib/format";
import { useLive } from "@/lib/hooks";
import type { Participant } from "@/lib/types";
import { useResultsForSessions, useTeacherSessions } from "@/modules/session/hooks";

export default function DashboardPage() {
  const backend = useBackend();
  const { user, profile } = useActiveTeacher();
  const sessions = useTeacherSessions();
  const [participantCount, setParticipantCount] = useState<number | null>(null);
  const [countError, setCountError] = useState(false);
  const recent = useLive<Participant[]>((cb, err) => backend.watchRecentParticipants(user.uid, 6, cb, err), `recent:${user.uid}`);

  const list = useMemo(() => sessions.data ?? [], [sessions.data]);
  const latestArrival = recent.data?.[0]?.id;
  const sessionCount = list.length;
  useEffect(() => {
    let cancelled = false;
    backend
      .countTeacherParticipants(user.uid)
      .then((n) => !cancelled && setParticipantCount(n))
      .catch(() => !cancelled && setCountError(true));
    return () => {
      cancelled = true;
    };
    // Recompter quand une session est ajoutée ou que l'activité récente change.
  }, [backend, user.uid, sessionCount, latestArrival]);

  const completedQuizzes = list.filter((s) => s.type === "quiz" && s.status === "ended").length;
  const completedPresentations = list.filter((s) => s.type === "presentation" && s.status === "ended").length;

  const published = useMemo(() => list.filter((s) => s.resultsPublished).slice(0, 6).reverse(), [list]);
  const resultsMap = useResultsForSessions(published.map((s) => s.id));
  const overview = published.map((s) => {
    const rows = (resultsMap[s.id] ?? []).filter((r) => r.finalGrade != null);
    const avg = rows.length ? rows.reduce((a, r) => a + ((r.finalGrade as number) / r.scaleMax) * 20, 0) / rows.length : null;
    return { label: s.title, value: avg == null ? null : Math.round(avg * 10) / 10 };
  });

  const sessionTitle = (id: string) => list.find((s) => s.id === id)?.title ?? "une session";
  const name = (profile.displayName || user.displayName || "").trim();
  const hour = new Date().getHours();
  const greeting = hour < 18 ? "Bonjour" : "Bonsoir";

  return (
    <>
      <PageHeader
        title={name ? `${greeting}, ${name}` : greeting}
        description="Voici où en sont vos sessions."
        actions={
          <LinkButton href="/enseignant/sessions/nouvelle" icon={<Plus className="h-5 w-5" />}>
            Créer une session
          </LinkButton>
        }
      />

      {sessions.error != null && <Callout tone="danger" className="mb-6">{friendlyError(sessions.error)}</Callout>}

      <section aria-label="Chiffres clés" className="panel grid grid-cols-2 divide-line md:grid-cols-4 md:divide-x">
        {[
          { label: "Sessions", value: sessions.loading ? null : sessionCount },
          { label: "Participants", value: countError ? "—" : participantCount },
          { label: "Quiz terminés", value: sessions.loading ? null : completedQuizzes },
          { label: "Présentations terminées", value: sessions.loading ? null : completedPresentations },
        ].map((s, i) => (
          <div key={s.label} className={i < 2 ? "border-b border-line p-5 md:border-b-0 sm:p-6" : "p-5 sm:p-6"}>
            <p className="text-sm text-muted">{s.label}</p>
            {s.value == null ? (
              <Skeleton className="mt-2 h-9 w-16" />
            ) : (
              <p className="mt-1 font-display text-4xl font-bold tabular" data-testid={`stat-${i}`}>
                {typeof s.value === "number" ? s.value.toLocaleString("fr-FR") : s.value}
              </p>
            )}
          </div>
        ))}
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="recent-sessions">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="recent-sessions" className="text-xl font-bold">
              Sessions récentes
            </h2>
            {sessionCount > 0 && (
              <Link href="/enseignant/sessions" className="text-sm font-semibold text-ink-2 hover:text-ink">
                Tout voir
              </Link>
            )}
          </div>
          {sessions.loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : sessionCount === 0 ? (
            <EmptyState
              title="Aucune session pour l'instant"
              action={
                <LinkButton href="/enseignant/sessions/nouvelle" icon={<Plus className="h-5 w-5" />}>
                  Créer ma première session
                </LinkButton>
              }
            >
              Créez un quiz ou une séance de présentations. Vous obtiendrez un code à partager avec la classe.
            </EmptyState>
          ) : (
            <ul className="panel divide-y divide-line">
              {list.slice(0, 5).map((s) => (
                <li key={s.id}>
                  <Link href={`/enseignant/sessions/${s.id}`} className="group flex items-center gap-4 px-5 py-4 hover:bg-surface-2">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-ink-2 group-hover:bg-surface">
                      {s.type === "quiz" ? <ListChecks className="h-5 w-5" /> : <Presentation className="h-5 w-5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{s.title}</p>
                      <p className="truncate text-sm text-muted">
                        {ACTIVITY_LABEL[s.type]}
                        {s.className ? `, ${s.className}` : ""}, {formatShortDate(s.date)}
                      </p>
                    </div>
                    <span className="hidden font-display font-bold tabular text-ink-2 sm:block">{formatCode(s.code)}</span>
                    <StatusBadge status={s.status} />
                    <ArrowUpRight className="h-4 w-4 text-muted opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="activity">
          <h2 id="activity" className="mb-3 text-xl font-bold">
            Activité récente
          </h2>
          <div className="panel p-5">
            {recent.loading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            ) : recent.error ? (
              <p className="text-sm text-muted">{friendlyError(recent.error)}</p>
            ) : (recent.data ?? []).length === 0 ? (
              <p className="py-6 text-center text-muted">Les arrivées des étudiants s&apos;afficheront ici.</p>
            ) : (
              <ul className="space-y-4">
                {(recent.data ?? []).map((p) => (
                  <li key={`${p.sessionId}-${p.id}`} className="flex gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-live-soft text-live-ink">
                      <UserPlus className="h-4 w-4" />
                    </span>
                    <p className="text-sm">
                      <span className="font-semibold">{p.displayName}</span> a rejoint{" "}
                      <Link href={`/enseignant/sessions/${p.sessionId}`} className="font-semibold text-ink-2 underline-offset-4 hover:underline">
                        {sessionTitle(p.sessionId)}
                      </Link>
                      <span className="block text-muted">{formatRelative(p.joinedAt)}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <section aria-labelledby="overview" className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="overview" className="text-xl font-bold">
            Aperçu des résultats
          </h2>
          <Link href="/enseignant/resultats" className="text-sm font-semibold text-ink-2 hover:text-ink">
            Tous les résultats
          </Link>
        </div>
        <div className="panel p-6">
          {published.length === 0 ? (
            <p className="py-6 text-center text-muted">Moyenne de classe (sur 20) des sessions dont vous avez publié les notes.</p>
          ) : (
            <>
              <p className="mb-4 text-sm text-muted">Moyenne de classe ramenée sur 20, pour les dernières sessions publiées.</p>
              <Columns items={overview} max={20} />
            </>
          )}
        </div>
      </section>
    </>
  );
}
