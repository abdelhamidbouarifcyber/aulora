import type { ActivityType, GradingMethod, Session, SessionStatus } from "./types";

export const STATUS_LABEL: Record<SessionStatus, string> = {
  lobby: "Salle ouverte",
  live: "En direct",
  paused: "En pause",
  ended: "Terminée",
};

export const ACTIVITY_LABEL: Record<ActivityType, string> = {
  quiz: "Quiz",
  presentation: "Présentation",
};

export const METHOD_LABEL: Record<GradingMethod, string> = {
  teacher: "Notation par l'enseignant",
  students: "Notation par les étudiants",
  combined: "Notation combinée",
};

export function formatDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function formatShortDate(ms: number | string): string {
  const d = typeof ms === "string" ? new Date(`${ms}T12:00:00`) : new Date(ms);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

export function formatRelative(ms: number, now = Date.now()): string {
  const diff = Math.round((now - ms) / 1000);
  if (diff < 45) return "à l'instant";
  if (diff < 3600) return `il y a ${Math.round(diff / 60)} min`;
  if (diff < 86400) return `il y a ${Math.round(diff / 3600)} h`;
  const days = Math.round(diff / 86400);
  if (days < 7) return `il y a ${days} j`;
  return formatShortDate(ms);
}

export function formatGrade(value: number | null | undefined, scale: number): string {
  if (value == null) return "—";
  return `${value.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} / ${scale}`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value == null) return "—";
  return value.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

export function minutesLabel(min: number): string {
  if (min < 1) return `${Math.round(min * 60)} s`;
  const whole = Math.floor(min);
  const sec = Math.round((min - whole) * 60);
  return sec ? `${whole} min ${sec} s` : `${whole} min`;
}

export function plural(n: number, one: string, many: string): string {
  return `${n.toLocaleString("fr-FR")} ${n > 1 ? many : one}`;
}

/** Une session encore ouverte dont la date prévue est dépassée depuis plus d'un jour est considérée expirée. */
export function isSessionExpired(s: Pick<Session, "status" | "date">, now = Date.now()): boolean {
  if (s.status !== "lobby") return false;
  const day = Date.parse(`${s.date}T23:59:59`);
  if (Number.isNaN(day)) return false;
  return now - day > 24 * 3600 * 1000;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
