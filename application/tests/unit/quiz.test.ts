import { describe, expect, it } from "vitest";
import { choiceDistribution, computeQuizResults, emptyQuestion, toPublicQuestion, validateQuestion } from "@/lib/quiz";
import type { Participant, Question, QuizResponse } from "@/lib/types";

const q = (id: string, correctIndex: number, points = 1, order = 0): Question => ({
  id,
  order,
  type: "mcq",
  text: `Question ${id}`,
  choices: ["A", "B", "C"],
  correctIndex,
  points,
  timeLimitSec: 30,
  explanation: "Parce que.",
});
const p = (id: string): Participant => ({
  id,
  firstName: id,
  lastName: "Test",
  displayName: `${id} Test`,
  teacherId: "t1",
  sessionId: "s1",
  joinedAt: 0,
  ready: false,
  completed: false,
  lastSeenAt: null,
});
const r = (participantId: string, questionId: string, choiceIndex: number, answeredAt = 1): QuizResponse => ({
  id: `${participantId}_${questionId}`,
  participantId,
  questionId,
  choiceIndex,
  answeredAt,
});

describe("Questions de quiz", () => {
  it("accepte une question QCM complète", () => {
    expect(validateQuestion({ ...q("1", 1), text: "Capitale ?" })).toEqual([]);
  });

  it("refuse les questions incomplètes", () => {
    const errs = validateQuestion({ ...emptyQuestion("mcq", 0) });
    expect(errs).toContain("Écrivez l'intitulé de la question.");
    expect(errs).toContain("Toutes les réponses doivent être remplies.");
  });

  it("refuse les doublons, une bonne réponse hors limites et un temps invalide", () => {
    expect(validateQuestion({ ...q("1", 0), choices: ["Oui", "oui"] })).toContain("Deux réponses sont identiques.");
    expect(validateQuestion({ ...q("1", 5) })).toContain("Choisissez la bonne réponse.");
    expect(validateQuestion({ ...q("1", 0), timeLimitSec: 2 })).toContain("Le temps doit être compris entre 5 et 600 secondes.");
    expect(validateQuestion({ ...q("1", 0), points: 0 })).toContain("Les points doivent être compris entre 1 et 100.");
  });

  it("une question Vrai / Faux a exactement deux réponses", () => {
    const tf = { ...emptyQuestion("truefalse", 0), text: "La Terre est ronde." };
    expect(tf.choices).toEqual(["Vrai", "Faux"]);
    expect(validateQuestion(tf)).toEqual([]);
    expect(validateQuestion({ ...tf, choices: ["Vrai", "Faux", "Peut-être"] })).toContain("Une question Vrai / Faux a exactement deux réponses.");
  });

  it("la version publique ne contient jamais la bonne réponse", () => {
    const pub = toPublicQuestion(q("1", 2), 0);
    expect(pub.correctIndex).toBeNull();
    expect(pub.explanation).toBeNull();
    expect(JSON.stringify(pub)).not.toContain("Parce que");
  });
});

describe("Notation automatique du quiz", () => {
  const questions = [q("a", 0, 2, 0), q("b", 1, 1, 1), q("c", 2, 1, 2)];

  it("additionne les points et convertit sur l'échelle", () => {
    const rows = computeQuizResults({
      questions,
      participants: [p("sara"), p("youssef")],
      responses: [r("sara", "a", 0), r("sara", "b", 1), r("sara", "c", 0), r("youssef", "a", 1)],
      scaleMax: 20,
    });
    const sara = rows.find((x) => x.participantId === "sara")!;
    expect(sara.quizPoints).toBe(3);
    expect(sara.quizMaxPoints).toBe(4);
    expect(sara.correctCount).toBe(2);
    expect(sara.finalGrade).toBe(15);
    expect(sara.status).toBe("complet");
    const youssef = rows.find((x) => x.participantId === "youssef")!;
    expect(youssef.finalGrade).toBe(0);
    expect(youssef.status).toBe("partiel");
  });

  it("ignore une réponse en double (seule la première compte)", () => {
    const rows = computeQuizResults({
      questions,
      participants: [p("sara")],
      responses: [r("sara", "a", 1, 1), r("sara", "a", 0, 2)],
      scaleMax: 20,
    });
    expect(rows[0].quizPoints).toBe(0);
    expect(rows[0].answeredCount).toBe(1);
  });

  it("marque absent un étudiant sans réponse et applique un ajustement", () => {
    const rows = computeQuizResults({ questions, participants: [p("lina")], responses: [], scaleMax: 10, overrides: { lina: 7.5 } });
    expect(rows[0].status).toBe("absent");
    expect(rows[0].computedGrade).toBe(0);
    expect(rows[0].finalGrade).toBe(7.5);
    expect(rows[0].adjusted).toBe(true);
  });

  it("borne un ajustement à l'échelle", () => {
    const rows = computeQuizResults({ questions, participants: [p("lina")], responses: [], scaleMax: 20, overrides: { lina: 35 } });
    expect(rows[0].finalGrade).toBe(20);
  });

  it("compte la répartition des réponses une fois par étudiant", () => {
    expect(choiceDistribution([r("a", "a", 0), r("b", "a", 2), r("a", "a", 1)], "a", 3)).toEqual([1, 0, 1]);
  });
});
