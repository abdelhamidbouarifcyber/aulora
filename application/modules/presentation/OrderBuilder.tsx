"use client";

import { Reorder, useDragControls } from "framer-motion";
import { ArrowDown, ArrowUp, Dices, GripVertical, Lock, Unlock } from "lucide-react";
import { useMemo, useState } from "react";
import { useBackend } from "@/components/providers/BackendProvider";
import { Button, IconButton } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Feedback";
import { Segmented } from "@/components/ui/Segmented";
import { useToast } from "@/components/ui/Toast";
import { friendlyError } from "@/lib/errors";
import { moveItem, shuffle } from "@/lib/order";
import { lockOrder, unlockOrder } from "@/lib/session";
import type { OrderMode, Participant, QueueEntry, Session } from "@/lib/types";

/** Ordre de passage : manuel (glisser-déposer ou flèches) ou tiré au sort. Visible avant de commencer. */
export function OrderBuilder({ session, participants }: { session: Session; participants: Participant[] }) {
  const backend = useBackend();
  const toast = useToast();
  const p = session.presentation!;
  const [mode, setMode] = useState<OrderMode>(p.orderMode);
  // Ordre choisi par l'enseignant (identifiants). Les arrivées sont ajoutées à la fin, les départs retirés.
  const [order, setOrder] = useState<string[]>(() => (p.queue.length ? p.queueIds : participants.map((x) => x.id)));
  // Ensemble d'étudiants au moment du dernier tirage : si quelqu'un arrive ensuite, il faut retirer au sort.
  const [drawnFor, setDrawnFor] = useState<string | null>(p.orderMode === "random" && p.queue.length ? [...p.queueIds].sort().join(",") : null);
  const [busy, setBusy] = useState(false);

  const queue: QueueEntry[] = useMemo(() => {
    const names = new Map(participants.map((x) => [x.id, x.displayName]));
    const kept = order.filter((id) => names.has(id));
    const added = participants.filter((x) => !order.includes(x.id)).map((x) => x.id);
    return [...kept, ...added].map((id) => ({ id, name: names.get(id)! }));
  }, [order, participants]);
  const setQueue = (q: QueueEntry[]) => setOrder(q.map((e) => e.id));

  const presentKey = participants.map((x) => x.id).sort().join(",");
  const drawn = drawnFor != null && drawnFor === presentKey;
  const locked = p.orderLocked;
  const list = locked ? p.queue : queue;
  const canLock = list.length > 0 && (mode === "manual" || drawn);

  const draw = () => {
    setQueue(shuffle(queue));
    setDrawnFor(presentKey);
  };

  const save = async () => {
    setBusy(true);
    try {
      await backend.updateSession(session.id, lockOrder(queue, mode));
      toast.success("Ordre de passage validé.");
    } catch (err) {
      toast.error(err instanceof Error && !("code" in err) ? err.message : friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const unlock = async () => {
    setBusy(true);
    try {
      setOrder(p.queueIds);
      await backend.updateSession(session.id, unlockOrder());
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const modeHint = useMemo(
    () =>
      mode === "manual"
        ? "Faites glisser les noms (ou utilisez les flèches) pour choisir l'ordre."
        : drawn
          ? "Voici l'ordre tiré au sort. Vous pouvez relancer le tirage avant de valider."
          : "Cliquez sur « Tirer au sort » pour générer l'ordre de passage.",
    [mode, drawn],
  );

  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="order-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="order-title" className="text-xl font-bold">
            Ordre de passage
          </h2>
          <p className="text-sm text-muted">{locked ? `Validé (${p.orderMode === "manual" ? "manuel" : "aléatoire"}). Les étudiants le voient dans la salle.` : modeHint}</p>
        </div>
        {!locked && (
          <Segmented
            label="Mode d'ordre de passage"
            value={mode}
            onChange={(m) => {
              setMode(m);
              if (m === "random") setDrawnFor(null);
            }}
            options={[
              { value: "manual", label: "Manuel" },
              { value: "random", label: "Aléatoire" },
            ]}
          />
        )}
      </div>

      {list.length === 0 ? (
        <Callout className="mt-5">Aucun étudiant pour l&apos;instant. Ils apparaîtront ici dès qu&apos;ils rejoindront avec le code.</Callout>
      ) : locked || mode === "random" ? (
        <ol className="mt-5 grid gap-2 sm:grid-cols-2" data-testid="order-list">
          {list.map((e, i) => (
            <li key={e.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-3 font-display text-sm font-bold">{i + 1}</span>
              <span className={mode === "random" && !drawn && !locked ? "text-muted" : "font-semibold"}>{e.name}</span>
            </li>
          ))}
        </ol>
      ) : (
        <Reorder.Group axis="y" values={queue} onReorder={setQueue} className="mt-5 space-y-2" data-testid="order-list">
          {queue.map((e, i) => (
            <OrderItem key={e.id} entry={e} index={i} count={queue.length} onMove={(from, to) => setQueue(moveItem(queue, from, to))} />
          ))}
        </Reorder.Group>
      )}

      <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
        {locked ? (
          session.presentation!.currentIndex < 0 && (
            <Button variant="outline" icon={<Unlock className="h-4 w-4" />} onClick={unlock} loading={busy}>
              Modifier l&apos;ordre
            </Button>
          )
        ) : (
          <>
            {mode === "random" && (
              <Button variant="secondary" icon={<Dices className="h-4 w-4" />} onClick={draw} disabled={queue.length === 0} data-testid="draw-order">
                {drawn ? "Relancer le tirage" : "Tirer au sort"}
              </Button>
            )}
            <Button icon={<Lock className="h-4 w-4" />} onClick={save} loading={busy} disabled={!canLock} data-testid="lock-order">
              Valider l&apos;ordre
            </Button>
          </>
        )}
      </div>
    </section>
  );
}

function OrderItem({ entry, index, count, onMove }: { entry: QueueEntry; index: number; count: number; onMove: (from: number, to: number) => void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={entry} dragListener={false} dragControls={controls} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2">
      <button type="button" aria-label={`Glisser ${entry.name}`} onPointerDown={(e) => controls.start(e)} className="cursor-grab touch-none text-muted hover:text-ink active:cursor-grabbing">
        <GripVertical className="h-5 w-5" />
      </button>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-3 font-display text-sm font-bold">{index + 1}</span>
      <span className="flex-1 font-semibold">{entry.name}</span>
      <IconButton label={`Monter ${entry.name}`} disabled={index === 0} onClick={() => onMove(index, index - 1)} className="h-8 w-8">
        <ArrowUp className="h-4 w-4" />
      </IconButton>
      <IconButton label={`Descendre ${entry.name}`} disabled={index === count - 1} onClick={() => onMove(index, index + 1)} className="h-8 w-8">
        <ArrowDown className="h-4 w-4" />
      </IconButton>
    </Reorder.Item>
  );
}
