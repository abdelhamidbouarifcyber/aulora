import { describe, expect, it } from "vitest";
import { DEFAULT_CRITERIA } from "@/lib/grading";
import {
  applyPatch,
  buildSessionDoc,
  canEvaluate,
  lockOrder,
  presentationAdvancePhase,
  presentationEnd,
  presentationNextStudent,
  presentationPause,
  presentationResume,
  presentationStart,
  quizEnd,
  quizGoTo,
  quizPause,
  quizResume,
  quizReveal,
  quizStart,
} from "@/lib/session";
import { SERVER_TIME, remainingMs } from "@/lib/timer";
import type { Question, Session } from "@/lib/types";
import { defaultDraft, hasErrors, validateGeneral, validateGrading, validateName } from "@/lib/validation";

let clock = 1_000_000;
const resolve = (v: unknown) => (v === SERVER_TIME ? clock : v);
const materialize = (doc: object): Session =>
  ({ ...(JSON.parse(JSON.stringify(doc).replaceAll(`"${SERVER_TIME}"`, String(clock))) as Session), id: "s1" });
const apply = (s: Session, patch: Record<string, unknown>) => applyPatch(s, patch, resolve);

const questions: Question[] = [
  { id: "q1", order: 0, type: "mcq", text: "2 + 2 ?", choices: ["3", "4"], correctIndex: 1, points: 1, timeLimitSec: 20, explanation: "Calcul." },
  { id: "q2", order: 1, type: "truefalse", text: "Le soleil est une étoile.", choices: ["Vrai", "Faux"], correctIndex: 0, points: 2, timeLimitSec: 15, explanation: "" },
];

describe("Création de session", () => {
  it("valide les paramètres généraux", () => {
    const d = defaultDraft("presentation", DEFAULT_CRITERIA);
    expect(validateGeneral(d).title).toBeDefined();
    expect(hasErrors(validateGeneral({ ...d, title: "Exposés" }))).toBe(false);
    expect(validateGeneral({ ...d, title: "x", presentationMinutes: 0 }).presentationMinutes).toBeDefined();
    expect(validateGeneral({ ...d, title: "x", questionsMinutes: -1 }).questionsMinutes).toBeDefined();
    expect(validateGeneral({ ...d, title: "x", durationMinutes: 2 }).durationMinutes).toBeDefined();
    expect(validateGeneral({ ...d, title: "x", date: "31/12/2026" }).date).toBeDefined();
  });

  it("refuse des pourcentages invalides en notation combinée", () => {
    const d = { ...defaultDraft("presentation", DEFAULT_CRITERIA), title: "Exposés", method: "combined" as const };
    expect(validateGrading({ ...d, teacherWeight: 70, studentWeight: 30 }).weights).toBeUndefined();
    expect(validateGrading({ ...d, teacherWeight: 70, studentWeight: 40 }).weights).toBeDefined();
  });

  it("valide prénom et nom", () => {
    expect(validateName("Sara", "prénom")).toBeNull();
    expect(validateName("Aït-Lahcen", "nom")).toBeNull();
    expect(validateName("  ", "prénom")).toBe("Indiquez votre prénom.");
    expect(validateName("<script>", "nom")).toMatch(/lettres/);
  });

  it("construit un document de quiz sans aucune réponse visible", () => {
    const doc = materialize(buildSessionDoc("t1", "482915", { ...defaultDraft("quiz", DEFAULT_CRITERIA), title: "Quiz" }));
    expect(doc.status).toBe("lobby");
    expect(doc.code).toBe("482915");
    expect(doc.quiz?.currentIndex).toBe(-1);
    expect(doc.presentation).toBeNull();
    expect(doc.grading.method).toBe("teacher");
  });
});

describe("Déroulement d'un quiz", () => {
  const base = materialize(buildSessionDoc("t1", "482915", { ...defaultDraft("quiz", DEFAULT_CRITERIA), title: "Quiz", showCorrectionToStudents: true }));

  it("refuse de démarrer sans question", () => {
    expect(() => quizStart([])).toThrow(/au moins une question/);
  });

  it("démarre sur la première question sans divulguer la réponse", () => {
    const s = apply(base, quizStart(questions));
    expect(s.status).toBe("live");
    expect(s.quiz!.current!.id).toBe("q1");
    expect(s.quiz!.current!.correctIndex).toBeNull();
    expect(s.quiz!.timer.startedAt).toBe(clock);
    expect(remainingMs(s.quiz!.timer, clock + 5000)).toBe(15_000);
  });

  it("pause, reprise, correction, question suivante puis fin", () => {
    let s = apply(base, quizStart(questions));
    clock += 5000;
    s = apply(s, quizPause(s, clock));
    expect(s.status).toBe("paused");
    expect(s.quiz!.timer.remainingAtStartMs).toBe(15_000);
    clock += 60_000;
    s = apply(s, quizResume(s));
    expect(s.status).toBe("live");
    expect(remainingMs(s.quiz!.timer, clock)).toBe(15_000);
    s = apply(s, quizReveal(s, questions[0], clock, true));
    expect(s.quiz!.phase).toBe("review");
    expect(s.quiz!.current!.correctIndex).toBe(1);
    s = apply(s, quizGoTo(questions, 1));
    expect(s.quiz!.current!.id).toBe("q2");
    expect(s.quiz!.current!.correctIndex).toBeNull();
    s = apply(s, quizEnd());
    expect(s.status).toBe("ended");
    expect(s.endedAt).toBe(clock);
  });

  it("la correction reste cachée si l'enseignant ne la partage pas", () => {
    const s0 = apply(base, quizStart(questions));
    const s = apply(s0, quizReveal(s0, questions[0], clock, false));
    expect(s.quiz!.phase).toBe("review");
    expect(s.quiz!.current!.correctIndex).toBeNull();
  });
});

describe("Déroulement des présentations", () => {
  const draft = { ...defaultDraft("presentation", DEFAULT_CRITERIA), title: "Exposés", preparationMinutes: 1, presentationMinutes: 5, questionsMinutes: 2 };
  const base = materialize(buildSessionDoc("t1", "123456", draft));
  const queue = [
    { id: "sara", name: "Sara" },
    { id: "omar", name: "Omar" },
  ];

  it("exige un ordre validé avant de commencer", () => {
    expect(() => presentationStart(base)).toThrow(/ordre de passage/);
    expect(() => lockOrder([], "manual")).toThrow();
  });

  it("enchaîne préparation, présentation, questions puis étudiant suivant", () => {
    let s = apply(base, lockOrder(queue, "random"));
    expect(s.presentation!.orderLocked).toBe(true);
    expect(s.presentation!.orderMode).toBe("random");
    s = apply(s, presentationStart(s));
    expect(s.presentation!.currentId).toBe("sara");
    expect(s.presentation!.phase).toBe("preparation");
    expect(s.presentation!.timer.durationMs).toBe(60_000);
    s = apply(s, presentationAdvancePhase(s));
    expect(s.presentation!.phase).toBe("presentation");
    expect(s.presentation!.timer.durationMs).toBe(300_000);
    clock += 100_000;
    s = apply(s, presentationPause(s, clock));
    expect(remainingMs(s.presentation!.timer, clock + 999_999)).toBe(200_000);
    s = apply(s, presentationResume(s, clock));
    s = apply(s, presentationAdvancePhase(s));
    expect(s.presentation!.phase).toBe("questions");
    s = apply(s, presentationAdvancePhase(s));
    expect(s.presentation!.currentId).toBe("omar");
    expect(s.presentation!.doneIds).toEqual(["sara"]);
    s = apply(s, presentationNextStudent(s));
    expect(s.presentation!.phase).toBe("done");
    expect(s.presentation!.doneIds).toEqual(["sara", "omar"]);
    s = apply(s, presentationEnd(s));
    expect(s.status).toBe("ended");
  });

  it("interdit l'auto-évaluation et l'évaluation d'un étudiant pas encore passé", () => {
    let s = materialize(buildSessionDoc("t1", "123456", { ...draft, method: "combined" }));
    s = apply(s, lockOrder(queue, "manual"));
    s = apply(s, presentationStart(s));
    expect(canEvaluate(s, "omar", "sara")).toBe(true);
    expect(canEvaluate(s, "sara", "sara")).toBe(false);
    expect(canEvaluate(s, "sara", "omar")).toBe(false);
    const teacherOnly = { ...s, grading: { ...s.grading, method: "teacher" as const } };
    expect(canEvaluate(teacherOnly, "omar", "sara")).toBe(false);
    const ended = apply(s, presentationEnd(s));
    expect(canEvaluate(ended, "omar", "sara")).toBe(false);
  });
});
