import { buildGradingConfig } from "./grading";
import { toPublicQuestion } from "./quiz";
import { SERVER_TIME, idleTimer, pauseTimer, remainingMs, resumeTimer, startTimer } from "./timer";
import type { PresentationPhase, PresentationState, QueueEntry, Question, QuizState, Session } from "./types";
import type { SessionDraft } from "./validation";

/** Mise à jour partielle : clés en notation pointée (« quiz.phase »), comme Firestore. */
export type SessionPatch = Record<string, unknown>;

export type NewSessionDoc = Omit<Session, "id" | "createdAt" | "updatedAt"> & {
  createdAt: typeof SERVER_TIME;
  updatedAt: typeof SERVER_TIME;
};

export function buildSessionDoc(teacherId: string, code: string, d: SessionDraft): NewSessionDoc {
  const grading =
    d.type === "quiz"
      ? buildGradingConfig({ method: "teacher", teacherWeight: 100, studentWeight: 0, scaleMax: d.scaleMax, criteria: [] })
      : buildGradingConfig({
          method: d.method,
          teacherWeight: d.teacherWeight,
          studentWeight: d.studentWeight,
          scaleMax: d.scaleMax,
          criteria: d.criteria,
        });

  const quiz: QuizState | null =
    d.type === "quiz"
      ? {
          currentIndex: -1,
          questionCount: 0,
          phase: "waiting",
          current: null,
          timer: idleTimer(),
          showCorrectionToStudents: d.showCorrectionToStudents,
        }
      : null;

  const presentation: PresentationState | null =
    d.type === "presentation"
      ? {
          orderMode: d.orderMode,
          orderLocked: false,
          queue: [],
          queueIds: [],
          currentIndex: -1,
          currentId: null,
          doneIds: [],
          phase: "waiting",
          timer: idleTimer(),
          preparationSec: Math.round(d.preparationMinutes * 60),
          presentationSec: Math.round(d.presentationMinutes * 60),
          questionsSec: Math.round(d.questionsMinutes * 60),
        }
      : null;

  return {
    teacherId,
    type: d.type,
    title: d.title.trim(),
    description: d.description.trim(),
    className: d.className.trim(),
    date: d.date,
    durationMinutes: d.durationMinutes,
    code,
    status: "lobby",
    grading,
    quiz,
    presentation,
    resultsPublished: false,
    createdAt: SERVER_TIME,
    updatedAt: SERVER_TIME,
    endedAt: null,
  };
}

const touch = { updatedAt: SERVER_TIME };

/* ----------------------------------------------------------------- Quiz */

export function quizGoTo(questions: readonly Question[], index: number): SessionPatch {
  const sorted = [...questions].sort((a, b) => a.order - b.order);
  const q = sorted[index];
  if (!q) throw new Error("Question introuvable.");
  return {
    status: "live",
    "quiz.currentIndex": index,
    "quiz.questionCount": sorted.length,
    "quiz.phase": "question",
    "quiz.current": toPublicQuestion(q, index),
    "quiz.timer": startTimer(q.timeLimitSec * 1000),
    ...touch,
  };
}

export function quizStart(questions: readonly Question[]): SessionPatch {
  if (questions.length === 0) throw new Error("Ajoutez au moins une question avant de lancer le quiz.");
  return quizGoTo(questions, 0);
}

/** Passe en mode correction. La bonne réponse n'est copiée pour les étudiants que si l'enseignant l'a choisi. */
export function quizReveal(session: Session, question: Question, now: number, shareWithStudents: boolean): SessionPatch {
  const timer = session.quiz?.timer;
  const patch: SessionPatch = {
    status: "live",
    "quiz.phase": "review",
    "quiz.timer": timer ? { ...pauseTimer(timer, now), remainingAtStartMs: 0 } : idleTimer(),
    ...touch,
  };
  if (shareWithStudents) {
    patch["quiz.current.correctIndex"] = question.correctIndex;
    patch["quiz.current.explanation"] = question.explanation || null;
  }
  return patch;
}

export function quizPause(session: Session, now: number): SessionPatch {
  const timer = session.quiz?.timer;
  if (!timer) return { status: "paused", ...touch };
  return { status: "paused", "quiz.timer": pauseTimer(timer, now), ...touch };
}

export function quizResume(session: Session): SessionPatch {
  const timer = session.quiz?.timer;
  const patch: SessionPatch = { status: "live", ...touch };
  if (timer && timer.status === "paused" && timer.remainingAtStartMs > 0) patch["quiz.timer"] = resumeTimer(timer);
  return patch;
}

export function quizEnd(): SessionPatch {
  return {
    status: "ended",
    "quiz.phase": "done",
    "quiz.timer": idleTimer(),
    endedAt: SERVER_TIME,
    ...touch,
  };
}

/* --------------------------------------------------------- Présentation */

export function lockOrder(queue: QueueEntry[], mode: "manual" | "random"): SessionPatch {
  if (queue.length === 0) throw new Error("Aucun étudiant dans l'ordre de passage.");
  return {
    "presentation.queue": queue,
    "presentation.queueIds": queue.map((q) => q.id),
    "presentation.orderMode": mode,
    "presentation.orderLocked": true,
    ...touch,
  };
}

export function unlockOrder(): SessionPatch {
  return { "presentation.orderLocked": false, ...touch };
}

/** Première étape disponible pour un présentateur (préparation si elle est prévue). */
export function firstPhase(p: Pick<PresentationState, "preparationSec">): PresentationPhase {
  return p.preparationSec > 0 ? "preparation" : "presentation";
}

export function phaseDurationSec(p: PresentationState, phase: PresentationPhase): number {
  if (phase === "preparation") return p.preparationSec;
  if (phase === "presentation") return p.presentationSec;
  if (phase === "questions") return p.questionsSec;
  return 0;
}

/** Étape suivante pour le présentateur en cours, ou null s'il a terminé. */
export function nextPhase(p: PresentationState): PresentationPhase | null {
  if (p.phase === "preparation") return "presentation";
  if (p.phase === "presentation") return p.questionsSec > 0 ? "questions" : null;
  return null;
}

function startPresenter(p: PresentationState, index: number): SessionPatch {
  const entry = p.queue[index];
  const phase = firstPhase(p);
  return {
    status: "live",
    "presentation.currentIndex": index,
    "presentation.currentId": entry.id,
    "presentation.phase": phase,
    "presentation.timer": startTimer(phaseDurationSec(p, phase) * 1000),
    ...touch,
  };
}

export function presentationStart(session: Session): SessionPatch {
  const p = session.presentation;
  if (!p || !p.orderLocked || p.queue.length === 0) throw new Error("Validez d'abord l'ordre de passage.");
  return startPresenter(p, 0);
}

export function presentationAdvancePhase(session: Session): SessionPatch {
  const p = session.presentation!;
  const next = nextPhase(p);
  if (!next) return presentationNextStudent(session);
  return {
    status: "live",
    "presentation.phase": next,
    "presentation.timer": startTimer(phaseDurationSec(p, next) * 1000),
    ...touch,
  };
}

export function presentationNextStudent(session: Session): SessionPatch {
  const p = session.presentation!;
  const doneIds = p.currentId && !p.doneIds.includes(p.currentId) ? [...p.doneIds, p.currentId] : p.doneIds;
  const nextIndex = p.currentIndex + 1;
  if (nextIndex >= p.queue.length) {
    return {
      status: "live",
      "presentation.doneIds": doneIds,
      "presentation.currentId": null,
      "presentation.currentIndex": p.queue.length,
      "presentation.phase": "done",
      "presentation.timer": idleTimer(),
      ...touch,
    };
  }
  return { ...startPresenter(p, nextIndex), "presentation.doneIds": doneIds };
}

export function presentationPause(session: Session, now: number): SessionPatch {
  const t = session.presentation?.timer;
  return t ? { status: "paused", "presentation.timer": pauseTimer(t, now), ...touch } : { status: "paused", ...touch };
}

export function presentationResume(session: Session, now: number): SessionPatch {
  const t = session.presentation?.timer;
  const patch: SessionPatch = { status: "live", ...touch };
  if (t && t.status === "paused" && remainingMs(t, now) > 0) patch["presentation.timer"] = resumeTimer(t);
  return patch;
}

export function presentationEnd(session: Session): SessionPatch {
  const p = session.presentation!;
  const doneIds = p.currentId && !p.doneIds.includes(p.currentId) ? [...p.doneIds, p.currentId] : p.doneIds;
  return {
    status: "ended",
    "presentation.doneIds": doneIds,
    "presentation.currentId": null,
    "presentation.phase": "done",
    "presentation.timer": idleTimer(),
    endedAt: SERVER_TIME,
    ...touch,
  };
}

/** Un étudiant peut évaluer un présentateur en cours ou déjà passé, jamais lui-même. */
export function canEvaluate(session: Session, evaluatorId: string, presenterId: string): boolean {
  const p = session.presentation;
  if (!p || session.grading.method === "teacher") return false;
  if (evaluatorId === presenterId) return false;
  if (session.status === "ended") return false;
  return p.currentId === presenterId || p.doneIds.includes(presenterId);
}

export const PHASE_LABEL: Record<PresentationPhase, string> = {
  waiting: "En attente",
  preparation: "Préparation",
  presentation: "Présentation",
  questions: "Questions",
  done: "Terminé",
};

/** Applique un patch en notation pointée sur un objet (utilisé par le mode démo et les tests). */
export function applyPatch<T extends object>(target: T, patch: SessionPatch, resolve: (v: unknown) => unknown = (v) => v): T {
  const out = structuredClone(target) as Record<string, unknown>;
  for (const [path, raw] of Object.entries(patch)) {
    const keys = path.split(".");
    let node = out;
    for (let i = 0; i < keys.length - 1; i++) {
      const k = keys[i];
      if (node[k] == null || typeof node[k] !== "object") node[k] = {};
      node = node[k] as Record<string, unknown>;
    }
    node[keys[keys.length - 1]] = resolveDeep(raw, resolve);
  }
  return out as T;
}

function resolveDeep(v: unknown, resolve: (v: unknown) => unknown): unknown {
  if (v === SERVER_TIME) return resolve(v);
  if (Array.isArray(v)) return v.map((x) => resolveDeep(x, resolve));
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolveDeep(x, resolve)]));
  }
  return v;
}
