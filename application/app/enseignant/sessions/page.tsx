"use client";

import { Copy, ListChecks, Plus, Presentation, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/TeacherShell";
import { useBackend } from "@/components/providers/BackendProvider";
import { Button, IconButton, LinkButton } from "@/components/ui/Button";
import { Callout, EmptyState, Skeleton, StatusBadge } from "@/components/ui/Feedback";
import { Modal } from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/Segmented";
import { useToast } from "@/components/ui/Toast";
import { formatCode } from "@/lib/code";
import { friendlyError } from "@/lib/errors";
import { ACTIVITY_LABEL, formatShortDate } from "@/lib/format";
import type { Session } from "@/lib/types";
import { useTeacherSessions } from "@/modules/session/hooks";

type Filter = "all" | "quiz" | "presentation" | "ended";

export default function SessionsPage() {
  const backend = useBackend();
  const toast = useToast();
  const sessions = useTeacherSessions();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState<Session | null>(null);
  const [deleting, setDeleting] = useState(false);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (sessions.data ?? []).filter((s) => {
      if (filter === "quiz" && s.type !== "quiz") return false;
      if (filter === "presentation" && s.type !== "presentation") return false;
      if (filter === "ended" && s.status !== "ended") return false;
      if (q && !`${s.title} ${s.className} ${s.code}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sessions.data, filter, search]);

  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await backend.deleteSession(toDelete);
      toast.success("Session supprimée.");
      setToDelete(null);
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Mes sessions"
        description="Toutes vos activités, de la plus récente à la plus ancienne."
        actions={
          <LinkButton href="/enseignant/sessions/nouvelle" icon={<Plus className="h-5 w-5" />}>
            Créer une session
          </LinkButton>
        }
      />

      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Segmented
          label="Filtrer les sessions"
          value={filter}
          onChange={setFilter}
          className="w-full overflow-x-auto md:w-auto"
          options={[
            { value: "all", label: "Toutes" },
            { value: "quiz", label: "Quiz" },
            { value: "presentation", label: "Présentations" },
            { value: "ended", label: "Terminées" },
          ]}
        />
        <label className="relative block md:w-72">
          <span className="sr-only">Rechercher une session</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Titre, classe ou code"
            className="h-11 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface pr-3 pl-9 focus:border-sky focus:ring-4 focus:ring-sky/25 focus:outline-none"
          />
        </label>
      </div>

      {sessions.error != null && <Callout tone="danger" className="mb-4">{friendlyError(sessions.error)}</Callout>}

      {sessions.loading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (sessions.data ?? []).length === 0 ? (
        <EmptyState
          title="Aucune session"
          action={
            <LinkButton href="/enseignant/sessions/nouvelle" icon={<Plus className="h-5 w-5" />}>
              Créer une session
            </LinkButton>
          }
        >
          Vos quiz et séances de présentations apparaîtront ici.
        </EmptyState>
      ) : list.length === 0 ? (
        <EmptyState title="Aucun résultat" action={<Button variant="outline" onClick={() => { setFilter("all"); setSearch(""); }}>Effacer les filtres</Button>}>
          Aucune session ne correspond à votre recherche.
        </EmptyState>
      ) : (
        <ul className="grid gap-3">
          {list.map((s) => (
            <li key={s.id} className="panel flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5" data-testid="session-row">
              <Link href={`/enseignant/sessions/${s.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-ink">
                  {s.type === "quiz" ? <ListChecks className="h-6 w-6" /> : <Presentation className="h-6 w-6" />}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-lg font-bold">{s.title}</span>
                  <span className="block truncate text-sm text-muted">
                    {ACTIVITY_LABEL[s.type]}
                    {s.className ? `, ${s.className}` : ""}, {formatShortDate(s.date)}
                  </span>
                </span>
              </Link>
              <div className="flex items-center gap-3 sm:gap-4">
                <StatusBadge status={s.status} />
                <span className="font-display text-xl font-bold tabular">{formatCode(s.code)}</span>
                <IconButton
                  label="Copier le code"
                  onClick={async () => {
                    await navigator.clipboard.writeText(s.code).catch(() => {});
                    toast.success("Code copié.");
                  }}
                >
                  <Copy className="h-4 w-4" />
                </IconButton>
                <IconButton label="Supprimer la session" onClick={() => setToDelete(s)} className="hover:text-danger">
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={toDelete != null}
        onClose={() => setToDelete(null)}
        title="Supprimer cette session ?"
        size="sm"
        description={toDelete ? `« ${toDelete.title} » sera définitivement supprimée, avec ses questions, ses participants et ses résultats.` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setToDelete(null)}>
              Annuler
            </Button>
            <Button variant="danger" onClick={remove} loading={deleting} icon={<Trash2 className="h-4 w-4" />}>
              Supprimer définitivement
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">Cette action ne peut pas être annulée. Pensez à exporter les résultats avant.</p>
      </Modal>
    </>
  );
}
