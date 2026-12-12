import { AlertTriangle, Info, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { STATUS_LABEL } from "@/lib/format";
import type { SessionStatus } from "@/lib/types";

export function Spinner({ className, label = "Chargement…" }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn("inline-flex items-center gap-2 text-muted", className)}>
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      <span className="text-sm">{label}</span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}

/** Écran vide : une illustration en gradins, un message clair et une action. */
export function EmptyState({
  title,
  children,
  action,
  className,
  icon,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <div className={cn("tiers flex flex-col items-center justify-center rounded-[var(--radius-panel)] border border-dashed border-line-strong px-6 py-12 text-center", className)}>
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-ink-2 shadow-lift">
        {icon ?? (
          <svg viewBox="0 0 64 64" className="h-8 w-8" aria-hidden>
            <path d="M54.83 35.42A24 24 0 0 1 9.17 35.42" fill="none" stroke="var(--line-strong)" strokeWidth="6" strokeLinecap="round" />
            <path d="M46.27 32.64A15 15 0 0 1 17.73 32.64" fill="none" stroke="var(--line-strong)" strokeWidth="6" strokeLinecap="round" />
            <circle cx="32" cy="26" r="8.5" fill="none" stroke="var(--orange)" strokeWidth="3" strokeDasharray="4 4" />
          </svg>
        )}
      </div>
      <h3 className="text-lg font-bold text-ink">{title}</h3>
      {children && <div className="mt-1.5 max-w-md text-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Callout({ tone = "info", title, children, className }: { tone?: "info" | "warning" | "danger"; title?: string; children: ReactNode; className?: string }) {
  const Icon = tone === "info" ? Info : AlertTriangle;
  return (
    <div
      role={tone === "danger" ? "alert" : undefined}
      className={cn(
        "flex gap-3 rounded-2xl border px-4 py-3 text-sm",
        tone === "info" && "border-live/40 bg-live-soft text-ink",
        tone === "warning" && "border-warning/30 bg-warning-soft text-ink",
        tone === "danger" && "border-danger/30 bg-danger-soft text-ink",
        className,
      )}
    >
      <Icon
        className={cn("mt-0.5 h-5 w-5 shrink-0", tone === "info" ? "text-live-ink" : tone === "warning" ? "text-warning" : "text-danger")}
        aria-hidden
      />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <div className="text-ink-2">{children}</div>
      </div>
    </div>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "live" | "accent" | "success" | "danger" | "warning"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        tone === "neutral" && "bg-surface-3 text-ink-2",
        tone === "live" && "bg-live-soft text-live-ink",
        tone === "accent" && "bg-accent-soft text-ink",
        tone === "success" && "bg-success-soft text-success",
        tone === "danger" && "bg-danger-soft text-danger",
        tone === "warning" && "bg-warning-soft text-warning",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: SessionStatus }) {
  const tone = status === "live" ? "live" : status === "paused" ? "warning" : status === "ended" ? "neutral" : "accent";
  return (
    <Badge tone={tone}>
      {status === "live" && <span className="live-dot h-1.5 w-1.5 rounded-full bg-sky" aria-hidden />}
      {STATUS_LABEL[status]}
    </Badge>
  );
}
