import type {
  Criterion,
  Evaluation,
  GradingConfig,
  GradingMethod,
  Participant,
  QueueEntry,
  ResultRow,
} from "./types";

export const DEFAULT_CRITERIA: Criterion[] = [
  { id: "maitrise", label: "Maîtrise du sujet", maxPoints: 5 },
  { id: "organisation", label: "Organisation", maxPoints: 4 },
  { id: "explication", label: "Qualité de l'explication", maxPoints: 4 },
  { id: "communication", label: "Communication", maxPoints: 4 },
  { id: "questions", label: "Réponse aux questions", maxPoints: 3 },
];

export const MAX_CRITERIA = 8;

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Les pourcentages doivent être des entiers entre 0 et 100 dont la somme vaut 100. */
export function validateWeights(teacherWeight: number, studentWeight: number): string | null {
  const ok = (n: number) => Number.isInteger(n) && n >= 0 && n <= 100;
  if (!ok(teacherWeight) || !ok(studentWeight)) return "Les pourcentages doivent être des nombres entiers entre 0 et 100.";
  if (teacherWeight + studentWeight !== 100) return "Le total des pourcentages doit être égal à 100 %.";
  return null;
}

/** Pondérations effectives selon la méthode choisie. */
export function effectiveWeights(method: GradingMethod, teacherWeight: number, studentWeight: number) {
  if (method === "teacher") return { teacher: 100, student: 0 };
  if (method === "students") return { teacher: 0, student: 100 };
  return { teacher: teacherWeight, student: studentWeight };
}

export function criteriaTotal(criteria: readonly Criterion[]): number {
  return criteria.reduce((sum, c) => sum + c.maxPoints, 0);
}

export function validateCriteria(criteria: readonly Criterion[]): string | null {
  if (criteria.length === 0) return "Ajoutez au moins un critère d'évaluation.";
  if (criteria.length > MAX_CRITERIA) return `Vous pouvez définir ${MAX_CRITERIA} critères au maximum.`;
  const labels = new Set<string>();
  for (const c of criteria) {
    const label = c.label.trim();
    if (!label) return "Chaque critère doit avoir un nom.";
    if (labels.has(label.toLowerCase())) return `Le critère « ${label} » apparaît deux fois.`;
    labels.add(label.toLowerCase());
    if (!Number.isFinite(c.maxPoints) || c.maxPoints <= 0 || c.maxPoints > 100) {
      return `Les points du critère « ${label} » doivent être compris entre 1 et 100.`;
    }
  }
  return null;
}

export function buildGradingConfig(input: {
  method: GradingMethod;
  teacherWeight: number;
  studentWeight: number;
  scaleMax: number;
  criteria: Criterion[];
}): GradingConfig {
  const w = effectiveWeights(input.method, input.teacherWeight, input.studentWeight);
  const criteria = input.criteria.map((c) => ({ ...c, label: c.label.trim(), maxPoints: Number(c.maxPoints) }));
  return {
    method: input.method,
    teacherWeight: w.teacher,
    studentWeight: w.student,
    scaleMax: input.scaleMax,
    criteria,
    criteriaIds: criteria.map((c) => c.id),
    criteriaTotal: criteriaTotal(criteria),
  };
}

/**
 * Additionne les points d'une grille. Chaque note est bornée entre 0 et le maximum du critère :
 * une valeur trafiquée ne peut donc jamais dépasser le barème.
 */
export function scoreFromCriteria(scores: Record<string, number>, criteria: readonly Criterion[]): number {
  let total = 0;
  for (const c of criteria) {
    const raw = Number(scores[c.id]);
    if (!Number.isFinite(raw)) continue;
    total += Math.min(c.maxPoints, Math.max(0, raw));
  }
  return round2(total);
}

/** Ramène des points sur l'échelle choisie (ex. 14/20 points de grille → note sur 20). */
export function toScale(points: number, maxPoints: number, scaleMax: number): number {
  if (maxPoints <= 0) return 0;
  return round2(Math.min(scaleMax, Math.max(0, (points / maxPoints) * scaleMax)));
}

/** Note combinée. Si une des deux notes manque, on utilise celle qui existe (et on le signale ailleurs). */
export function combineGrades(
  teacherGrade: number | null,
  studentGrade: number | null,
  teacherWeight: number,
  studentWeight: number,
): number | null {
  if (teacherGrade == null && studentGrade == null) return null;
  if (teacherWeight === 0) return studentGrade;
  if (studentWeight === 0) return teacherGrade;
  if (teacherGrade == null) return studentGrade;
  if (studentGrade == null) return teacherGrade;
  return round2((teacherGrade * teacherWeight + studentGrade * studentWeight) / 100);
}

export function average(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return round2(values.reduce((a, b) => a + b, 0) / values.length);
}

/** Résultats d'une session de présentations. Les auto-évaluations sont ignorées par sécurité. */
export function computePresentationResults(args: {
  grading: GradingConfig;
  queue: readonly QueueEntry[];
  teacherEvaluations: readonly Evaluation[];
  peerEvaluations: readonly Evaluation[];
  overrides?: Record<string, number | null | undefined>;
}): ResultRow[] {
  const { grading, queue, teacherEvaluations, peerEvaluations, overrides = {} } = args;
  const w = effectiveWeights(grading.method, grading.teacherWeight, grading.studentWeight);
  const max = criteriaTotal(grading.criteria);

  return queue.map((p) => {
    const teacherEval = teacherEvaluations.find((e) => e.presenterId === p.id);
    const peers = peerEvaluations.filter((e) => e.presenterId === p.id && e.evaluatorId !== p.id);

    const teacherGrade =
      w.teacher > 0 && teacherEval ? toScale(scoreFromCriteria(teacherEval.scores, grading.criteria), max, grading.scaleMax) : null;
    const studentGrade =
      w.student > 0 ? average(peers.map((e) => toScale(scoreFromCriteria(e.scores, grading.criteria), max, grading.scaleMax))) : null;

    const computed = combineGrades(teacherGrade, studentGrade, w.teacher, w.student);
    const override = overrides[p.id];
    const hasOverride = override != null && Number.isFinite(override);
    const finalGrade = hasOverride ? round2(Math.min(grading.scaleMax, Math.max(0, override as number))) : computed;

    const needsTeacher = w.teacher > 0;
    const needsStudents = w.student > 0;
    const complete = (!needsTeacher || teacherGrade != null) && (!needsStudents || studentGrade != null);
    const status: ResultRow["status"] = computed == null && !hasOverride ? "absent" : complete ? "complet" : "partiel";

    return {
      participantId: p.id,
      displayName: p.name,
      teacherGrade,
      studentGrade,
      peerCount: peers.length,
      teacherWeight: w.teacher,
      studentWeight: w.student,
      computedGrade: computed,
      finalGrade,
      adjusted: hasOverride && override !== computed,
      scaleMax: grading.scaleMax,
      status,
    };
  });
}

export function participantsToQueue(participants: readonly Participant[]): QueueEntry[] {
  return participants.map((p) => ({ id: p.id, name: p.displayName }));
}
