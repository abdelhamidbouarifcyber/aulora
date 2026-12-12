"use client";

import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { PublicQuestion } from "@/lib/types";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** Une question telle que la voit l'étudiant. */
export function QuestionCard({
  question,
  total,
  selected,
  onSelect,
  disabled,
  highlightCorrect,
  submittedChoice,
}: {
  question: PublicQuestion;
  total: number;
  selected: number | null;
  onSelect: (i: number) => void;
  disabled?: boolean;
  /** Index de la bonne réponse à mettre en évidence (correction affichée). */
  highlightCorrect?: number | null;
  /** Réponse déjà envoyée. */
  submittedChoice?: number | null;
}) {
  const reveal = highlightCorrect != null;
  return (
    <div>
      <div className="flex items-center justify-between text-sm font-semibold text-muted">
        <span>
          Question {question.index + 1} / {total}
        </span>
        <span>
          {question.points} pt{question.points > 1 ? "s" : ""}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden>
        <div className="h-full rounded-full bg-night dark:bg-sky" style={{ width: `${((question.index + 1) / Math.max(total, 1)) * 100}%` }} />
      </div>
      <h2 className="mt-5 text-2xl font-bold sm:text-3xl">{question.text}</h2>
      <div role="radiogroup" aria-label="Réponses" className={cn("mt-6 grid gap-3", question.type === "truefalse" ? "grid-cols-2" : "sm:grid-cols-2")}>
        {question.choices.map((c, i) => {
          const isSelected = selected === i || submittedChoice === i;
          const isCorrect = reveal && highlightCorrect === i;
          const isWrongPick = reveal && submittedChoice === i && highlightCorrect !== i;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onSelect(i)}
              data-testid={`choice-${i}`}
              className={cn(
                "flex min-h-16 items-center gap-3 rounded-[var(--radius-panel)] border-2 bg-surface px-4 py-3 text-left text-lg font-semibold transition-[border-color,background-color,transform] active:scale-[0.99] disabled:cursor-default",
                isCorrect
                  ? "border-success bg-success-soft"
                  : isWrongPick
                    ? "border-danger bg-danger-soft"
                    : isSelected
                      ? "border-night bg-surface-2 dark:border-sky"
                      : "border-line hover:border-line-strong disabled:hover:border-line",
              )}
            >
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-base font-bold",
                  isCorrect ? "bg-success text-white" : isWrongPick ? "bg-danger text-white" : isSelected ? "bg-night text-white dark:bg-sky dark:text-black" : "bg-surface-3 text-ink-2",
                )}
              >
                {isCorrect ? <Check className="h-5 w-5" /> : isWrongPick ? <X className="h-5 w-5" /> : question.type === "truefalse" ? (i === 0 ? "V" : "F") : LETTERS[i]}
              </span>
              <span className="flex-1">{c}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
