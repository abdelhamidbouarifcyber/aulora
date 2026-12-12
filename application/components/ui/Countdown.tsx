"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { useNow } from "@/lib/hooks";
import { formatClock, progress, remainingMs } from "@/lib/timer";
import type { TimerState } from "@/lib/types";

/** Minuteur circulaire : l'arc orange se vide, puis devient rouge dans les 10 dernières secondes. */
export function CountdownRing({
  timer,
  getNow,
  size = 280,
  stroke = 14,
  label,
  className,
}: {
  timer: TimerState | null | undefined;
  getNow: () => number;
  size?: number;
  stroke?: number;
  label?: string;
  className?: string;
}) {
  const now = useNow(getNow, 200, timer?.status === "running");
  const left = remainingMs(timer, now);
  const p = progress(timer, now);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const urgent = timer?.status === "running" && left <= 10_000;
  const done = timer && timer.status !== "idle" && left <= 0;

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ring-track)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={urgent || done ? "var(--danger)" : "var(--orange)"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          animate={{ strokeDashoffset: c * p }}
          transition={{ duration: 0.25, ease: "linear" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" role="timer" aria-live="off">
        <span
          className={cn("font-display font-bold tabular leading-none", urgent || done ? "text-danger" : "text-ink")}
          style={{ fontSize: size * 0.24 }}
        >
          {formatClock(left)}
        </span>
        {(label || timer?.status === "paused" || done) && (
          <span className="mt-2 text-sm font-semibold text-muted" style={{ fontSize: Math.max(12, size * 0.055) }}>
            {done ? "Temps écoulé" : timer?.status === "paused" ? "En pause" : label}
          </span>
        )}
      </div>
    </div>
  );
}

/** Version compacte en ligne : « 00:42 » avec une barre fine. */
export function CountdownBar({ timer, getNow, className }: { timer: TimerState | null | undefined; getNow: () => number; className?: string }) {
  const now = useNow(getNow, 200, timer?.status === "running");
  const left = remainingMs(timer, now);
  const p = progress(timer, now);
  const urgent = timer?.status === "running" && left <= 10_000;
  return (
    <div className={cn("flex items-center gap-3", className)} role="timer">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3">
        <div className={cn("h-full rounded-full transition-[width] duration-200", urgent ? "bg-danger" : "bg-orange")} style={{ width: `${(1 - p) * 100}%` }} />
      </div>
      <span className={cn("min-w-14 text-right font-display text-lg font-bold tabular", urgent ? "text-danger" : "text-ink")}>{formatClock(left)}</span>
    </div>
  );
}
