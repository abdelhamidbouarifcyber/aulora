import { describe, expect, it } from "vitest";
import {
  DEFAULT_CRITERIA,
  buildGradingConfig,
  combineGrades,
  computePresentationResults,
  effectiveWeights,
  scoreFromCriteria,
  toScale,
  validateCriteria,
  validateWeights,
} from "@/lib/grading";
import type { Evaluation, GradingMethod } from "@/lib/types";

const criteria = [
  { id: "a", label: "Maîtrise", maxPoints: 10 },
  { id: "b", label: "Communication", maxPoints: 10 },
];
const grading = (method: GradingMethod, t = 50, s = 50) => buildGradingConfig({ method, teacherWeight: t, studentWeight: s, scaleMax: 20, criteria });
const ev = (evaluatorId: string, presenterId: string, a: number, b: number): Evaluation => ({
  id: `${evaluatorId}_${presenterId}`,
  evaluatorId,
  presenterId,
  scores: { a, b },
  total: a + b,
  createdAt: 0,
});
const queue = [
  { id: "sara", name: "Sara B." },
  { id: "omar", name: "Omar K." },
];

describe("Pourcentages de notation", () => {
  it("accepte 50/50 et 70/30", () => {
    expect(validateWeights(50, 50)).toBeNull();
    expect(validateWeights(70, 30)).toBeNull();
    expect(validateWeights(100, 0)).toBeNull();
  });
  it("refuse un total différent de 100 ou des valeurs invalides", () => {
    expect(validateWeights(60, 30)).toBe("Le total des pourcentages doit être égal à 100 %.");
    expect(validateWeights(120, -20)).toMatch(/entiers entre 0 et 100/);
    expect(validateWeights(Number.NaN, 50)).toMatch(/entiers/);
    expect(validateWeights(33.5, 66.5)).toMatch(/entiers/);
  });
  it("applique la méthode choisie", () => {
    expect(effectiveWeights("teacher", 30, 70)).toEqual({ teacher: 100, student: 0 });
    expect(effectiveWeights("students", 30, 70)).toEqual({ teacher: 0, student: 100 });
    expect(effectiveWeights("combined", 70, 30)).toEqual({ teacher: 70, student: 30 });
  });
});

describe("Critères d'évaluation", () => {
  it("les critères par défaut sont valides", () => {
    expect(validateCriteria(DEFAULT_CRITERIA)).toBeNull();
  });
  it("détecte les critères vides, en double ou mal notés", () => {
    expect(validateCriteria([])).toMatch(/au moins un critère/);
    expect(validateCriteria([{ id: "x", label: " ", maxPoints: 4 }])).toMatch(/nom/);
    expect(validateCriteria([{ id: "x", label: "Clarté", maxPoints: 4 }, { id: "y", label: "clarté", maxPoints: 2 }])).toMatch(/deux fois/);
    expect(validateCriteria([{ id: "x", label: "Clarté", maxPoints: 0 }])).toMatch(/entre 1 et 100/);
  });
  it("borne chaque note au maximum du critère (protection contre une note trafiquée)", () => {
    expect(scoreFromCriteria({ a: 999, b: -5 }, criteria)).toBe(10);
    expect(scoreFromCriteria({ a: 7, b: 6.5 }, criteria)).toBe(13.5);
    expect(scoreFromCriteria({ a: 7, inconnu: 50 } as Record<string, number>, criteria)).toBe(7);
  });
  it("convertit sur l'échelle", () => {
    expect(toScale(15, 20, 20)).toBe(15);
    expect(toScale(15, 20, 10)).toBe(7.5);
    expect(toScale(7, 9, 20)).toBe(15.56);
  });
});

describe("Notation des présentations", () => {
  it("notation enseignant seule", () => {
    const rows = computePresentationResults({ grading: grading("teacher"), queue, teacherEvaluations: [ev("prof", "sara", 8, 8)], peerEvaluations: [ev("omar", "sara", 2, 2)] });
    expect(rows[0].teacherGrade).toBe(16);
    expect(rows[0].studentGrade).toBeNull();
    expect(rows[0].finalGrade).toBe(16);
    expect(rows[1].status).toBe("absent");
  });

  it("notation par les étudiants : moyenne des camarades", () => {
    const rows = computePresentationResults({
      grading: grading("students"),
      queue,
      teacherEvaluations: [],
      peerEvaluations: [ev("omar", "sara", 10, 10), ev("lina", "sara", 6, 6)],
    });
    expect(rows[0].studentGrade).toBe(16);
    expect(rows[0].peerCount).toBe(2);
    expect(rows[0].finalGrade).toBe(16);
  });

  it("ignore une auto-évaluation", () => {
    const rows = computePresentationResults({
      grading: grading("students"),
      queue,
      teacherEvaluations: [],
      peerEvaluations: [ev("sara", "sara", 10, 10), ev("omar", "sara", 5, 5)],
    });
    expect(rows[0].peerCount).toBe(1);
    expect(rows[0].studentGrade).toBe(10);
  });

  it("notation combinée 50/50 par défaut", () => {
    const rows = computePresentationResults({
      grading: grading("combined"),
      queue,
      teacherEvaluations: [ev("prof", "sara", 8, 8)],
      peerEvaluations: [ev("omar", "sara", 6, 6)],
    });
    expect(rows[0].finalGrade).toBe(14);
    expect(rows[0].teacherWeight).toBe(50);
    expect(rows[0].status).toBe("complet");
  });

  it("notation combinée personnalisée 70/30", () => {
    const rows = computePresentationResults({
      grading: grading("combined", 70, 30),
      queue,
      teacherEvaluations: [ev("prof", "sara", 9, 9)],
      peerEvaluations: [ev("omar", "sara", 5, 5), ev("lina", "sara", 7, 7)],
    });
    // enseignant 18, étudiants 12 → 0,7 × 18 + 0,3 × 12 = 16,2
    expect(rows[0].finalGrade).toBe(16.2);
  });

  it("utilise la note disponible et signale un résultat partiel", () => {
    const rows = computePresentationResults({ grading: grading("combined", 70, 30), queue, teacherEvaluations: [ev("prof", "omar", 5, 5)], peerEvaluations: [] });
    expect(rows[1].finalGrade).toBe(10);
    expect(rows[1].status).toBe("partiel");
  });

  it("applique un ajustement validé par l'enseignant", () => {
    const rows = computePresentationResults({
      grading: grading("teacher"),
      queue,
      teacherEvaluations: [ev("prof", "sara", 5, 5)],
      peerEvaluations: [],
      overrides: { sara: 12 },
    });
    expect(rows[0].computedGrade).toBe(10);
    expect(rows[0].finalGrade).toBe(12);
    expect(rows[0].adjusted).toBe(true);
  });

  it("combineGrades gère les cas limites", () => {
    expect(combineGrades(null, null, 50, 50)).toBeNull();
    expect(combineGrades(12, null, 50, 50)).toBe(12);
    expect(combineGrades(10, 20, 0, 100)).toBe(20);
  });
});
