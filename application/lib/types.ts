// Modèle de données partagé par l'interface, les services et les tests.
// Les dates/horodatages sont toujours exprimés en millisecondes (epoch) côté application.

export type ActivityType = "quiz" | "presentation";
export type SessionStatus = "lobby" | "live" | "paused" | "ended";
export type GradingMethod = "teacher" | "students" | "combined";
export type QuestionType = "mcq" | "truefalse";
export type OrderMode = "manual" | "random";

/** Minuteur partagé : l'heure de départ vient du serveur, la durée restante est figée à chaque pause. */
export interface TimerState {
  status: "idle" | "running" | "paused";
  /** Heure serveur (ms) du dernier démarrage/reprise. */
  startedAt: number | null;
  /** Temps restant (ms) au moment du dernier démarrage/reprise ou de la pause. */
  remainingAtStartMs: number;
  /** Durée totale (ms) de l'étape. */
  durationMs: number;
}

export interface Criterion {
  id: string;
  label: string;
  maxPoints: number;
}

export interface GradingConfig {
  method: GradingMethod;
  teacherWeight: number; // 0–100
  studentWeight: number; // 0–100
  scaleMax: number; // ex. 20
  criteria: Criterion[];
  /** Copie des identifiants de critères, utilisée par les règles de sécurité. */
  criteriaIds: string[];
  /** Somme des points des critères. */
  criteriaTotal: number;
}

/** Version publique de la question en cours, copiée dans la session (sans la bonne réponse). */
export interface PublicQuestion {
  id: string;
  index: number;
  type: QuestionType;
  text: string;
  choices: string[];
  points: number;
  timeLimitSec: number;
  /** Renseigné uniquement quand l'enseignant affiche la correction. */
  correctIndex?: number | null;
  explanation?: string | null;
}

export interface QuizState {
  currentIndex: number; // -1 = pas commencé
  questionCount: number;
  phase: "waiting" | "question" | "review" | "done";
  current: PublicQuestion | null;
  timer: TimerState;
  showCorrectionToStudents: boolean;
}

export interface QueueEntry {
  id: string; // uid du participant
  name: string;
}

export type PresentationPhase = "waiting" | "preparation" | "presentation" | "questions" | "done";

export interface PresentationState {
  orderMode: OrderMode;
  orderLocked: boolean;
  queue: QueueEntry[];
  queueIds: string[];
  currentIndex: number; // -1 = pas commencé
  currentId: string | null;
  /** Présentateurs déjà passés : l'évaluation par les pairs reste ouverte pour eux. */
  doneIds: string[];
  phase: PresentationPhase;
  timer: TimerState;
  preparationSec: number;
  presentationSec: number;
  questionsSec: number;
}

export interface Session {
  id: string;
  teacherId: string;
  type: ActivityType;
  title: string;
  description: string;
  className: string;
  date: string; // AAAA-MM-JJ
  durationMinutes: number;
  code: string;
  status: SessionStatus;
  grading: GradingConfig;
  quiz: QuizState | null;
  presentation: PresentationState | null;
  resultsPublished: boolean;
  createdAt: number;
  updatedAt: number;
  endedAt: number | null;
}

export interface Question {
  id: string;
  order: number;
  type: QuestionType;
  text: string;
  choices: string[];
  correctIndex: number;
  points: number;
  timeLimitSec: number;
  explanation: string;
}

export interface Participant {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
  teacherId: string;
  sessionId: string;
  joinedAt: number;
  ready: boolean;
  completed: boolean;
  lastSeenAt: number | null;
}

export interface QuizResponse {
  id: string;
  participantId: string;
  questionId: string;
  choiceIndex: number;
  answeredAt: number;
}

export interface Evaluation {
  id: string;
  evaluatorId: string;
  presenterId: string;
  scores: Record<string, number>;
  total: number;
  createdAt: number;
}

export interface ResultRow {
  participantId: string;
  displayName: string;
  /** Quiz */
  quizPoints?: number | null;
  quizMaxPoints?: number | null;
  correctCount?: number | null;
  answeredCount?: number | null;
  /** Présentation (notes déjà ramenées sur l'échelle) */
  teacherGrade?: number | null;
  studentGrade?: number | null;
  peerCount?: number | null;
  teacherWeight?: number | null;
  studentWeight?: number | null;
  computedGrade: number | null;
  finalGrade: number | null;
  adjusted: boolean;
  scaleMax: number;
  status: "complet" | "partiel" | "absent";
}

export interface PublishedResult extends ResultRow {
  sessionId: string;
  validatedAt: number;
}

export interface TeacherUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export interface TeacherProfile {
  active: boolean;
  displayName: string;
  school: string;
}
