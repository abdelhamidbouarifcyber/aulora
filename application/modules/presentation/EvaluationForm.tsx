"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { scoreFromCriteria, toScale } from "@/lib/grading";
import type { GradingConfig } from "@/lib/types";

/** Grille d'évaluation par critères. Chaque critère se note de 0 à son maximum. */
export function EvaluationForm({
  grading,
  initial,
  onSubmit,
  submitLabel,
  disabled,
  busy,
}: {
  grading: GradingConfig;
  initial?: Record<string, number> | null;
  onSubmit: (scores: Record<string, number>, total: number) => void | Promise<void>;
  submitLabel: string;
  disabled?: boolean;
  busy?: boolean;
}) {
  // Le parent change la `key` du formulaire quand il faut repartir de zéro (autre étudiant, note mise à jour).
  const [scores, setScores] = useState<Record<string, number>>(() => initial ?? {});

  const complete = grading.criteria.every((c) => Number.isFinite(scores[c.id]));
  const total = scoreFromCriteria(scores, grading.criteria);
  const grade = toScale(total, grading.criteriaTotal, grading.scaleMax);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (complete) void onSubmit(scores, total);
      }}
      className="space-y-5"
    >
      {grading.criteria.map((c) => {
        const steps = c.maxPoints <= 10 ? Array.from({ length: c.maxPoints + 1 }, (_, i) => i) : null;
        return (
          <fieldset key={c.id} disabled={disabled}>
            <legend className="mb-2 flex w-full items-baseline justify-between gap-3">
              <span className="font-semibold">{c.label}</span>
              <span className="text-sm text-muted tabular">
                {Number.isFinite(scores[c.id]) ? scores[c.id] : "—"} / {c.maxPoints}
              </span>
            </legend>
            {steps ? (
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={c.label}>
                {steps.map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={scores[c.id] === v}
                    aria-label={`${v} sur ${c.maxPoints}`}
                    onClick={() => setScores((s) => ({ ...s, [c.id]: v }))}
                    className={cn(
                      "h-11 min-w-11 rounded-xl border-2 px-2 font-display text-lg font-bold tabular transition-colors disabled:opacity-60",
                      scores[c.id] === v ? "border-night bg-night text-white dark:border-sky dark:bg-sky dark:text-black" : "border-line bg-surface hover:border-line-strong",
                    )}
                  >
                    {v}
                  </button>
                ))}
              </div>
            ) : (
              <input
                type="range"
                min={0}
                max={c.maxPoints}
                step={1}
                value={scores[c.id] ?? 0}
                onChange={(e) => setScores((s) => ({ ...s, [c.id]: Number(e.target.value) }))}
                className="w-full accent-[var(--orange)]"
                aria-label={c.label}
              />
            )}
          </fieldset>
        );
      })}
      <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          Total : <strong className="font-display text-lg text-ink tabular">{total}</strong> / {grading.criteriaTotal} points, soit{" "}
          <strong className="font-display text-lg text-ink tabular">{grade.toLocaleString("fr-FR")}</strong> / {grading.scaleMax}
        </p>
        <Button type="submit" disabled={!complete || disabled} loading={busy} data-testid="submit-evaluation">
          {submitLabel}
        </Button>
      </div>
      {!complete && !disabled && <p className="text-sm text-muted">Notez chaque critère pour pouvoir valider.</p>}
    </form>
  );
}
