"use client";

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const control =
  "w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 text-ink placeholder:text-muted/80 transition-[border-color,box-shadow] focus:border-sky focus:outline-none focus:ring-4 focus:ring-sky/25 disabled:opacity-60 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/15";

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
  className,
  optional,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  htmlFor?: string;
  className?: string;
  optional?: boolean;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink-2">
        {label}
        {optional && <span className="ml-1.5 font-normal text-muted">(facultatif)</span>}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: ReactNode; error?: string | null; optional?: boolean; wrapperClassName?: string };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, optional, className, wrapperClassName, id, ...rest },
  ref,
) {
  const auto = useId();
  const inputId = id ?? auto;
  const el = <input ref={ref} id={inputId} aria-invalid={error ? true : undefined} className={cn(control, "h-11", className)} {...rest} />;
  if (!label) return el;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={inputId} optional={optional} className={wrapperClassName}>
      {el}
    </Field>
  );
});

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: ReactNode; error?: string | null; optional?: boolean };

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, optional, className, id, ...rest },
  ref,
) {
  const auto = useId();
  const inputId = id ?? auto;
  const el = (
    <textarea ref={ref} id={inputId} aria-invalid={error ? true : undefined} className={cn(control, "min-h-24 py-2.5", className)} {...rest} />
  );
  if (!label) return el;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={inputId} optional={optional}>
      {el}
    </Field>
  );
});

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label?: string; hint?: ReactNode; error?: string | null };

export function Select({ label, hint, error, className, id, children, ...rest }: SelectProps) {
  const auto = useId();
  const inputId = id ?? auto;
  const el = (
    <select id={inputId} aria-invalid={error ? true : undefined} className={cn(control, "h-11 pr-8", className)} {...rest}>
      {children}
    </select>
  );
  if (!label) return el;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={inputId}>
      {el}
    </Field>
  );
}

/** Champ numérique qui renvoie un nombre (NaN si vide). */
export function NumberInput({
  value,
  onValueChange,
  ...rest
}: Omit<InputProps, "value" | "onChange" | "type"> & { value: number; onValueChange: (n: number) => void }) {
  return (
    <Input
      type="number"
      inputMode="decimal"
      value={Number.isFinite(value) ? value : ""}
      onChange={(e) => onValueChange(e.target.value === "" ? Number.NaN : Number(e.target.value))}
      {...rest}
    />
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id} className="font-semibold text-ink">
          {label}
        </label>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors",
          checked ? "bg-night dark:bg-sky" : "bg-surface-3",
        )}
      >
        <span
          className={cn(
            "absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform",
            checked && "translate-x-5",
          )}
        />
      </button>
    </div>
  );
}
