import { cn } from "@/lib/cn";

/**
 * Marque Aulora : deux gradins (la classe) et un soleil levant (l'aube, l'idée qui émerge).
 * Aucune lettre — lisible dès 16 px.
 */
export function LogoMark({ className, title = "Aulora", tone = "auto" }: { className?: string; title?: string; tone?: "auto" | "light" | "dark" }) {
  const outer = tone === "dark" ? "var(--sky)" : tone === "light" ? "var(--night)" : undefined;
  const inner = tone === "dark" ? "var(--grey)" : tone === "light" ? "var(--sky)" : undefined;
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label={title} className={cn("shrink-0", className)}>
      <path
        d="M54.83 35.42A24 24 0 0 1 9.17 35.42"
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        className={outer ? undefined : "stroke-night dark:stroke-sky"}
        style={outer ? { stroke: outer } : undefined}
      />
      <path
        d="M46.27 32.64A15 15 0 0 1 17.73 32.64"
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        className={inner ? undefined : "stroke-sky dark:stroke-grey"}
        style={inner ? { stroke: inner } : undefined}
      />
      <circle cx="32" cy="26" r="8.5" fill="var(--orange)" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="h-9 w-9" />
      {!compact && <span className="font-display text-[1.45rem] font-bold tracking-tight text-ink">Aulora</span>}
    </span>
  );
}
