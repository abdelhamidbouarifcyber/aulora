"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/cn";

/** Histogramme horizontal simple et accessible (les valeurs sont aussi lisibles en texte). */
export function BarList({
  items,
  max,
  className,
  format = (v) => v.toLocaleString("fr-FR", { maximumFractionDigits: 2 }),
  highlightIndex,
}: {
  items: { label: string; value: number; hint?: string }[];
  max?: number;
  className?: string;
  format?: (v: number) => string;
  highlightIndex?: number | null;
}) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className={cn("space-y-3", className)}>
      {items.map((it, i) => (
        <li key={`${it.label}-${i}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-semibold text-ink-2">{it.label}</span>
            <span className="shrink-0 font-display font-bold tabular text-ink">
              {format(it.value)}
              {it.hint && <span className="ml-1 font-sans text-xs font-normal text-muted">{it.hint}</span>}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-3">
            <motion.div
              className={cn("h-full rounded-full", highlightIndex === i ? "bg-success" : "bg-night dark:bg-sky")}
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, (it.value / top) * 100)}%` }}
              transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Colonnes verticales : distribution des notes ou moyennes par session. */
export function Columns({
  items,
  max,
  height = 160,
  className,
  valueFormat = (v) => v.toLocaleString("fr-FR", { maximumFractionDigits: 1 }),
}: {
  items: { label: string; value: number | null }[];
  max: number;
  height?: number;
  className?: string;
  valueFormat?: (v: number) => string;
}) {
  return (
    <div className={cn("flex items-end gap-3", className)} style={{ height: height + 44 }} role="img" aria-label={items.map((i) => `${i.label} : ${i.value == null ? "aucune donnée" : valueFormat(i.value)}`).join(", ")}>
      {items.map((it, i) => {
        const h = it.value == null ? 4 : Math.max(6, (it.value / Math.max(max, 1)) * height);
        return (
          <div key={`${it.label}-${i}`} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <span className="font-display text-sm font-bold tabular text-ink">{it.value == null ? "—" : valueFormat(it.value)}</span>
            <motion.div
              className={cn("w-full max-w-14 rounded-t-[10px] rounded-b-[4px]", it.value == null ? "bg-surface-3" : i === items.length - 1 ? "bg-orange" : "bg-night dark:bg-sky")}
              initial={{ height: 4 }}
              animate={{ height: h }}
              transition={{ duration: 0.7, delay: i * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
            />
            <span className="w-full truncate text-center text-xs text-muted" title={it.label}>
              {it.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Anneau de progression (taux de participation, de réussite…). */
export function Meter({ value, size = 64, label }: { value: number; size?: number; label: string }) {
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`${label} : ${Math.round(v * 100)} %`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ring-track)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--sky)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ duration: 0.8 }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-sm font-bold tabular">{Math.round(v * 100)}%</span>
    </div>
  );
}
