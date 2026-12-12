"use client";

import { ArrowUpRight, ListChecks, Presentation } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { PageHeader } from "@/components/layout/TeacherShell";
import { Badge, Callout, EmptyState, Skeleton } from "@/components/ui/Feedback";
import { friendlyError } from "@/lib/errors";
import { ACTIVITY_LABEL, METHOD_LABEL, formatNumber, formatShortDate } from "@/lib/format";
import { useResultsForSessions, useTeacherSessions } from "@/modules/session/hooks";

export default function ResultsPage() {
  const sessions = useTeacherSessions();
  const list = useMemo(
    () => (sessions.data ?? []).filter((s) => s.status === "ended" || s.resultsPublished),
    [sessions.data],
  );
  const results = useResultsForSessions(list.filter((s) => s.resultsPublished).map((s) => s.id));

  return (
    <>
      <PageHeader title="Résultats" description="Les sessions terminées. Ouvrez-en une pour vérifier, ajuster, publier ou exporter les notes." />
      {sessions.error != null && <Callout tone="danger" className="mb-4">{friendlyError(sessions.error)}</Callout>}
      {sessions.loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : list.length === 0 ? (
        <EmptyState title="Aucun résultat pour l'instant">Terminez un quiz ou une séance de présentations : les notes apparaîtront ici.</EmptyState>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-surface-2 text-muted">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">Session</th>
                <th scope="col" className="px-5 py-3 font-semibold">Notation</th>
                <th scope="col" className="px-5 py-3 font-semibold">Notés</th>
                <th scope="col" className="px-5 py-3 font-semibold">Moyenne</th>
                <th scope="col" className="px-5 py-3 font-semibold">État</th>
                <th scope="col" className="px-5 py-3"><span className="sr-only">Ouvrir</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((s) => {
                const rows = results[s.id] ?? [];
                const graded = rows.filter((r) => r.finalGrade != null);
                const avg = graded.length ? graded.reduce((a, r) => a + (r.finalGrade as number), 0) / graded.length : null;
                return (
                  <tr key={s.id} className="hover:bg-surface-2">
                    <td className="px-5 py-4">
                      <Link href={`/enseignant/sessions/${s.id}#resultats`} className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2">
                          {s.type === "quiz" ? <ListChecks className="h-5 w-5" /> : <Presentation className="h-5 w-5" />}
                        </span>
                        <span>
                          <span className="block font-semibold">{s.title}</span>
                          <span className="block text-muted">
                            {ACTIVITY_LABEL[s.type]}, {formatShortDate(s.date)}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-5 py-4 text-ink-2">{s.type === "quiz" ? "Automatique" : METHOD_LABEL[s.grading.method]}</td>
                    <td className="px-5 py-4 tabular">{s.resultsPublished ? `${graded.length} / ${rows.length}` : "—"}</td>
                    <td className="px-5 py-4 font-display font-bold tabular">{avg == null ? "—" : `${formatNumber(Math.round(avg * 100) / 100)} / ${s.grading.scaleMax}`}</td>
                    <td className="px-5 py-4">{s.resultsPublished ? <Badge tone="success">Publiées</Badge> : <Badge tone="warning">À valider</Badge>}</td>
                    <td className="px-5 py-4 text-right">
                      <Link href={`/enseignant/sessions/${s.id}#resultats`} aria-label={`Ouvrir les résultats de ${s.title}`} className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-surface-3">
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
