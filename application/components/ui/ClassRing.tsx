"use client";

import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";

export type RingState = "joined" | "ready" | "done";

export interface RingMember {
  id: string;
  name: string;
  state: RingState;
}

const COLORS: Record<RingState, string> = {
  joined: "var(--line-strong)",
  ready: "var(--sky)",
  done: "var(--orange)",
};

/**
 * La classe vue du dessus : chaque étudiant est un point sur l'anneau.
 * Gris = connecté, bleu ciel = prêt, orange = a terminé / a répondu.
 */
export function ClassRing({
  members,
  size = 260,
  center,
  className,
  showInitials = true,
}: {
  members: RingMember[];
  size?: number;
  center?: React.ReactNode;
  className?: string;
  showInitials?: boolean;
}) {
  const n = members.length;
  const r = size / 2 - 22;
  const dot = n > 40 ? 12 : n > 24 ? 18 : 26;
  return (
    <div className={cn("relative", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={1.5} strokeDasharray="2 6" />
      </svg>
      <ul aria-label="Participants" className="absolute inset-0">
        <AnimatePresence>
          {members.map((m, i) => {
            const a = (i / Math.max(n, 1)) * Math.PI * 2 - Math.PI / 2;
            const x = size / 2 + r * Math.cos(a) - dot / 2;
            const y = size / 2 + r * Math.sin(a) - dot / 2;
            return (
              <motion.li
                key={m.id}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1, left: x, top: y }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 24 }}
                className="absolute flex items-center justify-center rounded-full text-[10px] font-bold text-black"
                style={{ width: dot, height: dot, background: COLORS[m.state] }}
                title={`${m.name} — ${m.state === "done" ? "terminé" : m.state === "ready" ? "prêt" : "connecté"}`}
              >
                {showInitials && dot >= 24 ? initials(m.name) : null}
                <span className="sr-only">
                  {m.name} : {m.state === "done" ? "terminé" : m.state === "ready" ? "prêt" : "connecté"}
                </span>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      <div className="absolute inset-0 flex items-center justify-center p-12 text-center">{center}</div>
    </div>
  );
}

export function RingLegend({ counts }: { counts: { joined: number; ready: number; done: number; doneLabel?: string } }) {
  const items = [
    { color: COLORS.joined, label: "Connectés", value: counts.joined },
    { color: COLORS.ready, label: "Prêts", value: counts.ready },
    { color: COLORS.done, label: counts.doneLabel ?? "Terminé", value: counts.done },
  ];
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-2">
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full" style={{ background: it.color }} aria-hidden />
          <dt className="text-sm text-muted">{it.label}</dt>
          <dd className="font-display text-lg font-bold tabular">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
