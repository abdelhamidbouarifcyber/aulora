"use client";

import { useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { normalizeCode } from "@/lib/code";

/**
 * Saisie du code à 6 chiffres : un seul champ (copier-coller et clavier mobile fiables),
 * affiché sous forme de six cases.
 */
export function CodeInput({
  value,
  onChange,
  onComplete,
  invalid,
  size = "lg",
  autoFocus,
  label = "Code de la session",
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  invalid?: boolean;
  size?: "md" | "lg";
  autoFocus?: boolean;
  label?: string;
}) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const digits = value.padEnd(6, " ").split("");
  const active = Math.min(value.length, 5);

  return (
    <div className="relative" onClick={() => ref.current?.focus()}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        value={value}
        autoFocus={autoFocus}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={7}
        aria-invalid={invalid || undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const v = normalizeCode(e.target.value);
          onChange(v);
          if (v.length === 6) onComplete?.(v);
        }}
        className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
        data-testid="code-input"
      />
      <div className="flex items-center gap-1.5 sm:gap-2" aria-hidden>
        {digits.map((d, i) => (
          <div key={i} className={cn("flex items-center", i === 3 && "ml-2 sm:ml-3")}>
            <span
              className={cn(
                "flex items-center justify-center rounded-[14px] border-2 bg-surface font-display font-bold tabular text-ink transition-colors",
                size === "lg" ? "h-16 w-12 text-3xl sm:h-[4.5rem] sm:w-14 sm:text-4xl" : "h-12 w-10 text-2xl",
                invalid ? "border-danger" : focused && i === active ? "border-sky ring-4 ring-sky/20" : d.trim() ? "border-night dark:border-sky" : "border-line-strong",
              )}
            >
              {d.trim()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
