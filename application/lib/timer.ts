import type { TimerState } from "./types";

/** Valeur spéciale remplacée par l'heure du serveur au moment de l'écriture. */
export const SERVER_TIME = "__SERVER_TIME__" as const;
export type ServerTime = typeof SERVER_TIME;

export function idleTimer(durationMs = 0): TimerState {
  return { status: "idle", startedAt: null, remainingAtStartMs: durationMs, durationMs };
}

/** Temps restant en millisecondes (jamais négatif). `now` doit être une heure serveur estimée. */
export function remainingMs(timer: TimerState | null | undefined, now: number): number {
  if (!timer) return 0;
  if (timer.status !== "running" || timer.startedAt == null) {
    return Math.max(0, timer.remainingAtStartMs);
  }
  return Math.max(0, timer.remainingAtStartMs - (now - timer.startedAt));
}

export function isExpired(timer: TimerState | null | undefined, now: number): boolean {
  if (!timer || timer.status === "idle") return false;
  return remainingMs(timer, now) <= 0;
}

/** Progression de 0 à 1. */
export function progress(timer: TimerState | null | undefined, now: number): number {
  if (!timer || timer.durationMs <= 0) return 0;
  return Math.min(1, Math.max(0, 1 - remainingMs(timer, now) / timer.durationMs));
}

/** Nouveau minuteur démarré. `startedAt` vaut SERVER_TIME : le service le remplace par l'heure serveur. */
export function startTimer(durationMs: number): Omit<TimerState, "startedAt"> & { startedAt: ServerTime } {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    throw new Error("La durée du minuteur doit être positive.");
  }
  const ms = Math.round(durationMs);
  return { status: "running", startedAt: SERVER_TIME, remainingAtStartMs: ms, durationMs: ms };
}

export function pauseTimer(timer: TimerState, now: number): TimerState {
  if (timer.status !== "running") return timer;
  return { ...timer, status: "paused", startedAt: null, remainingAtStartMs: Math.round(remainingMs(timer, now)) };
}

export function resumeTimer(timer: TimerState): Omit<TimerState, "startedAt"> & { startedAt: ServerTime } {
  return { ...timer, status: "running", startedAt: SERVER_TIME };
}

/** Ajoute (ou retire) du temps sans dépasser zéro. */
export function addTime(timer: TimerState, deltaMs: number, now: number): TimerState {
  const remaining = Math.max(0, remainingMs(timer, now) + deltaMs);
  if (timer.status === "running") {
    return {
      ...timer,
      remainingAtStartMs: remaining + (now - (timer.startedAt ?? now)),
      durationMs: Math.max(timer.durationMs + deltaMs, remaining),
    };
  }
  return { ...timer, remainingAtStartMs: remaining, durationMs: Math.max(timer.durationMs + deltaMs, remaining) };
}

/** Format « mm:ss » (ou « h:mm:ss » au-delà d'une heure). Arrondi au supérieur pour ne jamais afficher 00:00 trop tôt. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
