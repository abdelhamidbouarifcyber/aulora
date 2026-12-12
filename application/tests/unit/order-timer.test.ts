import { describe, expect, it } from "vitest";
import { isSameSet, moveItem, shuffle } from "@/lib/order";
import { SERVER_TIME, addTime, formatClock, idleTimer, isExpired, pauseTimer, progress, remainingMs, resumeTimer, startTimer } from "@/lib/timer";
import type { TimerState } from "@/lib/types";

describe("Ordre de passage", () => {
  const names = ["Sara", "Omar", "Lina", "Yassine", "Nora"];

  it("le tirage au sort garde tous les étudiants, sans doublon", () => {
    for (let i = 0; i < 200; i++) {
      const out = shuffle(names);
      expect(out).toHaveLength(names.length);
      expect(isSameSet(out, names)).toBe(true);
    }
  });

  it("ne modifie pas la liste d'origine", () => {
    const copy = [...names];
    shuffle(names);
    expect(names).toEqual(copy);
  });

  it("chaque étudiant a la même chance de passer en premier", () => {
    const counts: Record<string, number> = {};
    for (let i = 0; i < 10000; i++) {
      const first = shuffle(names)[0];
      counts[first] = (counts[first] ?? 0) + 1;
    }
    for (const n of names) expect(counts[n]).toBeGreaterThan(1700);
  });

  it("l'ordre manuel déplace un élément", () => {
    expect(moveItem(names, 0, 2)).toEqual(["Omar", "Lina", "Sara", "Yassine", "Nora"]);
    expect(moveItem(names, 4, 0)[0]).toBe("Nora");
    expect(moveItem(names, 9, 0)).toEqual(names);
  });
});

describe("Minuteur de présentation", () => {
  const running = (startedAt: number, remaining: number, duration = remaining): TimerState => ({ status: "running", startedAt, remainingAtStartMs: remaining, durationMs: duration });

  it("calcule le temps restant à partir de l'heure serveur", () => {
    const t = running(1_000, 60_000);
    expect(remainingMs(t, 1_000)).toBe(60_000);
    expect(remainingMs(t, 31_000)).toBe(30_000);
    expect(remainingMs(t, 100_000)).toBe(0);
    expect(isExpired(t, 61_000)).toBe(true);
    expect(progress(t, 31_000)).toBeCloseTo(0.5);
  });

  it("met en pause et reprend sans perdre de temps", () => {
    const t = running(0, 60_000);
    const paused = pauseTimer(t, 20_000);
    expect(paused.status).toBe("paused");
    expect(remainingMs(paused, 999_999)).toBe(40_000);
    const resumed = resumeTimer(paused);
    expect(resumed.startedAt).toBe(SERVER_TIME);
    expect(resumed.remainingAtStartMs).toBe(40_000);
    expect(remainingMs({ ...resumed, startedAt: 50_000 }, 60_000)).toBe(30_000);
  });

  it("refuse une durée invalide", () => {
    expect(() => startTimer(0)).toThrow();
    expect(() => startTimer(Number.NaN)).toThrow();
    expect(startTimer(5000)).toMatchObject({ status: "running", remainingAtStartMs: 5000, startedAt: SERVER_TIME });
  });

  it("ajoute du temps à un minuteur en cours", () => {
    const t = addTime(running(0, 60_000), 30_000, 10_000);
    expect(remainingMs(t, 10_000)).toBe(80_000);
  });

  it("un minuteur inactif n'est jamais expiré", () => {
    expect(isExpired(idleTimer(0), 1e12)).toBe(false);
  });

  it("affiche mm:ss arrondi à la seconde supérieure", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(59_001)).toBe("01:00");
    expect(formatClock(125_000)).toBe("02:05");
    expect(formatClock(3_725_000)).toBe("1:02:05");
  });
});
