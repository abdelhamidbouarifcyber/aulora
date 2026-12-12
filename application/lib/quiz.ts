import { round2, toScale } from "./grading";
import type { Participant, PublicQuestion, Question, QuestionType, QuizResponse, ResultRow } from "./types";

export const TRUE_FALSE_CHOICES = ["Vrai", "Faux"];
export const MIN_CHOICES = 2;
export const MAX_CHOICES = 6;
export const MIN_TIME_LIMIT = 5;
export const MAX_TIME_LIMIT = 600;

export function emptyQuestion(type: QuestionType, order: number): Omit<Question, "id"> {
  return {
    order,
    type,
    text: "",
    choices: type === "truefalse" ? [...TRUE_FALSE_CHOICES] : ["", ""],
    correctIndex: 0,
    points: 1,
    timeLimitSec: type === "truefalse" ? 20 : 30,
    explanation: "",
  };
}

/** Renvoie la liste des problèmes d'une question (vide si elle est valide). */
export function validateQuestion(q: Omit<Question, "id" | "order">): string[] {
  const errors: string[] = [];
  if (!q.text.trim()) errors.push("Écrivez l'intitulé de la question.");
  if (q.text.length > 500) errors.push("L'intitulé ne doit pas dépasser 500 caractères.");
  if (q.type === "truefalse") {
    if (q.choices.length !== 2) errors.push("Une question Vrai / Faux a exactement deux réponses.");
  } else {
    if (q.choices.length < MIN_CHOICES) errors.push(`Ajoutez au moins ${MIN_CHOICES} réponses.`);
    if (q.choices.length > MAX_CHOICES) errors.push(`${MAX_CHOICES} réponses au maximum.`);
    if (q.choices.some((c) => !c.trim())) errors.push("Toutes les réponses doivent être remplies.");
    const normalized = q.choices.map((c) => c.trim().toLowerCase());
    if (new Set(normalized).size !== normalized.length) errors.push("Deux réponses sont identiques.");
  }
  if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex >= q.choices.length) {
    errors.push("Choisissez la bonne réponse.");
  }
  if (!Number.isFinite(q.points) || q.points <= 0 || q.points > 100) errors.push("Les points doivent être compris entre 1 et 100.");
  if (!Number.isInteger(q.timeLimitSec) || q.timeLimitSec < MIN_TIME_LIMIT || q.timeLimitSec > MAX_TIME_LIMIT) {
    errors.push(`Le temps doit être compris entre ${MIN_TIME_LIMIT} et ${MAX_TIME_LIMIT} secondes.`);
  }
  return errors;
}

/** Copie publique d'une question : la bonne réponse et l'explication ne sont jamais incluses. */
export function toPublicQuestion(q: Question, index: number): PublicQuestion {
  return {
    id: q.id,
    index,
    type: q.type,
    text: q.text,
    choices: [...q.choices],
    points: q.points,
    timeLimitSec: q.timeLimitSec,
    correctIndex: null,
    explanation: null,
  };
}

export function isCorrect(q: Pick<Question, "correctIndex">, choiceIndex: number): boolean {
  return q.correctIndex === choiceIndex;
}

/**
 * Note chaque participant. Une seule réponse par question est prise en compte : la plus ancienne
 * (protection supplémentaire contre les doublons, déjà bloqués par les règles Firestore).
 */
export function computeQuizResults(args: {
  questions: readonly Question[];
  responses: readonly QuizResponse[];
  participants: readonly Participant[];
  scaleMax: number;
  overrides?: Record<string, number | null | undefined>;
}): ResultRow[] {
  const { questions, responses, participants, scaleMax, overrides = {} } = args;
  const maxPoints = questions.reduce((s, q) => s + q.points, 0);
  const byQuestion = new Map(questions.map((q) => [q.id, q]));

  return participants.map((p) => {
    const mine = responses
      .filter((r) => r.participantId === p.id && byQuestion.has(r.questionId))
      .sort((a, b) => a.answeredAt - b.answeredAt);
    const seen = new Set<string>();
    let points = 0;
    let correct = 0;
    for (const r of mine) {
      if (seen.has(r.questionId)) continue;
      seen.add(r.questionId);
      const q = byQuestion.get(r.questionId)!;
      if (isCorrect(q, r.choiceIndex)) {
        points += q.points;
        correct += 1;
      }
    }
    const computed = maxPoints > 0 ? toScale(points, maxPoints, scaleMax) : null;
    const override = overrides[p.id];
    const hasOverride = override != null && Number.isFinite(override);
    const finalGrade = hasOverride ? round2(Math.min(scaleMax, Math.max(0, override as number))) : computed;
    const answered = seen.size;
    return {
      participantId: p.id,
      displayName: p.displayName,
      quizPoints: round2(points),
      quizMaxPoints: maxPoints,
      correctCount: correct,
      answeredCount: answered,
      computedGrade: computed,
      finalGrade,
      adjusted: hasOverride && override !== computed,
      scaleMax,
      status: answered === 0 ? "absent" : answered < questions.length ? "partiel" : "complet",
    };
  });
}

/** Répartition des réponses par choix (pour l'affichage enseignant). */
export function choiceDistribution(responses: readonly QuizResponse[], questionId: string, choiceCount: number): number[] {
  const counts = new Array(choiceCount).fill(0);
  const seen = new Set<string>();
  for (const r of responses) {
    if (r.questionId !== questionId || seen.has(r.participantId)) continue;
    seen.add(r.participantId);
    if (r.choiceIndex >= 0 && r.choiceIndex < choiceCount) counts[r.choiceIndex] += 1;
  }
  return counts;
}

export function responseId(participantId: string, questionId: string): string {
  return `${participantId}_${questionId}`;
}
