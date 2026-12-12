"use client";

import { UserMinus } from "lucide-react";
import { useState } from "react";
import { useBackend } from "@/components/providers/BackendProvider";
import { Button, IconButton } from "@/components/ui/Button";
import { ClassRing, RingLegend, type RingMember } from "@/components/ui/ClassRing";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatCode } from "@/lib/code";
import { friendlyError } from "@/lib/errors";
import { formatRelative } from "@/lib/format";
import type { Participant, Session } from "@/lib/types";

/** Salle en direct : qui est là, qui est prêt, qui a terminé. */
export function Lobby({
  session,
  participants,
  doneIds,
  doneLabel = "Terminé",
  compact = false,
}: {
  session: Session;
  participants: Participant[];
  doneIds?: Set<string>;
  doneLabel?: string;
  compact?: boolean;
}) {
  const backend = useBackend();
  const toast = useToast();
  const [toRemove, setToRemove] = useState<Participant | null>(null);

  const members: RingMember[] = participants.map((p) => ({
    id: p.id,
    name: p.displayName,
    state: (doneIds ? doneIds.has(p.id) : p.completed) ? "done" : p.ready ? "ready" : "joined",
  }));
  const counts = {
    joined: participants.length,
    ready: participants.filter((p) => p.ready).length,
    done: members.filter((m) => m.state === "done").length,
    doneLabel,
  };

  return (
    <div className={compact ? "" : "grid gap-6 lg:grid-cols-[auto_1fr] lg:items-start"}>
      <div className="flex flex-col items-center">
        <ClassRing
          members={members}
          size={compact ? 220 : 300}
          center={
            <div>
              <p className="text-xs font-semibold text-muted">Code</p>
              <p className="font-display text-3xl font-extrabold tabular sm:text-4xl" data-testid="lobby-code">
                {formatCode(session.code)}
              </p>
              <p className="mt-1 text-sm text-muted">
                {participants.length} étudiant{participants.length > 1 ? "s" : ""}
              </p>
            </div>
          }
        />
        <div className="mt-4">
          <RingLegend counts={counts} />
        </div>
      </div>
      {!compact && (
        <div className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <h3 className="font-bold">Participants</h3>
            <span className="text-sm text-muted">Mise à jour en direct</span>
          </div>
          {participants.length === 0 ? (
            <p className="px-5 py-10 text-center text-muted">
              En attente des étudiants… Ils rejoignent avec le code <strong className="font-display tabular text-ink">{formatCode(session.code)}</strong>.
            </p>
          ) : (
            <ul className="max-h-[22rem] divide-y divide-line overflow-y-auto" data-testid="participant-list">
              {participants.map((p) => {
                const m = members.find((x) => x.id === p.id)!;
                return (
                  <li key={p.id} className="flex items-center gap-3 px-5 py-2.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: m.state === "done" ? "var(--orange)" : m.state === "ready" ? "var(--sky)" : "var(--line-strong)" }}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1 truncate font-semibold">{p.displayName}</span>
                    <span className="hidden text-xs text-muted sm:inline">{m.state === "done" ? doneLabel : m.state === "ready" ? "Prêt" : `Arrivé ${formatRelative(p.joinedAt)}`}</span>
                    {session.status !== "ended" && (
                      <IconButton label={`Retirer ${p.displayName}`} onClick={() => setToRemove(p)} className="h-8 w-8 hover:text-danger">
                        <UserMinus className="h-4 w-4" />
                      </IconButton>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      <Modal
        open={toRemove != null}
        onClose={() => setToRemove(null)}
        title={`Retirer ${toRemove?.displayName ?? ""} ?`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setToRemove(null)}>
              Annuler
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (!toRemove) return;
                try {
                  await backend.removeParticipant(session.id, toRemove.id);
                  toast.success("Participant retiré.");
                } catch (err) {
                  toast.error(friendlyError(err));
                }
                setToRemove(null);
              }}
            >
              Retirer
            </Button>
          </>
        }
      >
        <p className="text-ink-2">Utile pour un doublon ou une erreur de nom. L&apos;étudiant pourra rejoindre à nouveau avec le code.</p>
      </Modal>
    </div>
  );
}
