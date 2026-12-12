"use client";

import { cn } from "@/lib/cn";

/** Répartition enseignant / étudiants. Le curseur garantit un total de 100 %. */
export function WeightsEditor({
  teacher,
  student,
  onChange,
  error,
}: {
  teacher: number;
  student: number;
  onChange: (t: number, s: number) => void;
  error?: string;
}) {
  const presets = [50, 60, 70, 80];
  return (
    <div className="rounded-[var(--radius-panel)] border border-line p-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Enseignant</p>
          <p className="font-display text-4xl font-bold tabular text-ink" data-testid="teacher-weight">
            {Number.isFinite(teacher) ? teacher : "—"} %
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted">Étudiants</p>
          <p className="font-display text-4xl font-bold tabular text-live-ink" data-testid="student-weight">
            {Number.isFinite(student) ? student : "—"} %
          </p>
        </div>
      </div>
      <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-surface-3" aria-hidden>
        <div className="bg-night transition-[width] dark:bg-grey" style={{ width: `${Math.max(0, Math.min(100, teacher))}%` }} />
        <div className="bg-sky transition-[width]" style={{ width: `${Math.max(0, Math.min(100, student))}%` }} />
      </div>
      <label className="mt-4 block">
        <span className="sr-only">Part de l&apos;enseignant en pourcentage</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={Number.isFinite(teacher) ? teacher : 50}
          onChange={(e) => {
            const t = Number(e.target.value);
            onChange(t, 100 - t);
          }}
          className="w-full accent-[var(--orange)]"
        />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p, 100 - p)}
            className={cn(
              "rounded-full border px-3 py-1 font-display text-sm font-semibold tabular",
              teacher === p ? "border-night bg-night text-white dark:border-sky dark:bg-sky dark:text-black" : "border-line-strong text-ink-2 hover:border-ink-2",
            )}
          >
            {p} / {100 - p}
          </button>
        ))}
        <span className="ml-auto flex items-center gap-2 text-sm text-muted">
          <label htmlFor="w-teacher">Saisie libre</label>
          <input
            id="w-teacher"
            type="number"
            min={0}
            max={100}
            value={Number.isFinite(teacher) ? teacher : ""}
            onChange={(e) => {
              const t = e.target.value === "" ? Number.NaN : Number(e.target.value);
              onChange(t, Number.isFinite(t) ? 100 - t : Number.NaN);
            }}
            className="h-9 w-20 rounded-lg border border-line-strong bg-surface px-2 font-display font-bold tabular text-ink"
            aria-label="Pourcentage enseignant"
          />
        </span>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
