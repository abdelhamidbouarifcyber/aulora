import type { SessionPatch } from "@/lib/session";
import type {
  Evaluation,
  Participant,
  PublishedResult,
  Question,
  QuizResponse,
  ResultRow,
  Session,
  TeacherProfile,
  TeacherUser,
} from "@/lib/types";
import type { SessionDraft } from "@/lib/validation";

export type Unsubscribe = () => void;
export type OnError = (err: unknown) => void;
export type Realm = "teacher" | "student";

/**
 * Contrat unique entre l'interface et le stockage.
 * - `firebase` : production (Firebase Auth + Firestore, sécurisé par les règles).
 * - `demo` : mode démonstration local (navigateur uniquement), utile pour essayer et pour les tests automatisés.
 */
export interface Backend {
  readonly mode: "firebase" | "demo";

  /* Heure serveur estimée (ms). */
  serverNow(): number;

  /* ---------------------------------------------- Enseignant : compte */
  onTeacherAuth(cb: (user: TeacherUser | null) => void): Unsubscribe;
  signInTeacher(email: string, password: string): Promise<void>;
  registerTeacher(name: string, email: string, password: string): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  signOutTeacher(): Promise<void>;
  watchTeacherProfile(uid: string, cb: (p: TeacherProfile | null) => void, onError?: OnError): Unsubscribe;
  updateTeacherProfile(uid: string, patch: { displayName?: string; school?: string }): Promise<void>;

  /* ---------------------------------------------- Enseignant : sessions */
  createSession(teacherId: string, draft: SessionDraft): Promise<{ id: string; code: string }>;
  watchTeacherSessions(teacherId: string, cb: (s: Session[]) => void, onError?: OnError): Unsubscribe;
  updateSession(sessionId: string, patch: SessionPatch): Promise<void>;
  deleteSession(session: Session): Promise<void>;

  watchQuestions(sessionId: string, cb: (q: Question[]) => void, onError?: OnError): Unsubscribe;
  saveQuestion(sessionId: string, question: Omit<Question, "id"> & { id?: string }): Promise<string>;
  deleteQuestion(sessionId: string, questionId: string): Promise<void>;
  reorderQuestions(sessionId: string, orderedIds: string[]): Promise<void>;

  watchParticipants(sessionId: string, cb: (p: Participant[]) => void, onError?: OnError): Unsubscribe;
  removeParticipant(sessionId: string, participantId: string): Promise<void>;
  watchResponses(sessionId: string, cb: (r: QuizResponse[]) => void, onError?: OnError): Unsubscribe;
  watchPeerEvaluations(sessionId: string, cb: (e: Evaluation[]) => void, onError?: OnError): Unsubscribe;
  watchTeacherEvaluations(sessionId: string, cb: (e: Evaluation[]) => void, onError?: OnError): Unsubscribe;
  saveTeacherEvaluation(sessionId: string, presenterId: string, scores: Record<string, number>, total: number): Promise<void>;
  publishResults(sessionId: string, rows: ResultRow[]): Promise<void>;
  watchResults(sessionId: string, cb: (r: PublishedResult[]) => void, onError?: OnError): Unsubscribe;

  /* Tableau de bord */
  countTeacherParticipants(teacherId: string): Promise<number>;
  watchRecentParticipants(teacherId: string, max: number, cb: (p: Participant[]) => void, onError?: OnError): Unsubscribe;

  /* ---------------------------------------------- Partagé */
  watchSession(sessionId: string, realm: Realm, cb: (s: Session | null) => void, onError?: OnError): Unsubscribe;

  /* ---------------------------------------------- Étudiant (identité invité) */
  ensureStudent(): Promise<string>;
  currentStudentId(): string | null;
  resolveCode(code: string): Promise<string | null>;
  joinSession(sessionId: string, firstName: string, lastName: string): Promise<void>;
  watchMyParticipant(sessionId: string, cb: (p: Participant | null) => void, onError?: OnError): Unsubscribe;
  updateMyParticipant(sessionId: string, patch: { ready?: boolean; completed?: boolean }): Promise<void>;
  heartbeat(sessionId: string): Promise<void>;
  submitAnswer(sessionId: string, questionId: string, choiceIndex: number): Promise<void>;
  watchMyResponses(sessionId: string, cb: (r: QuizResponse[]) => void, onError?: OnError): Unsubscribe;
  submitPeerEvaluation(sessionId: string, presenterId: string, scores: Record<string, number>, total: number): Promise<void>;
  watchMyPeerEvaluations(sessionId: string, cb: (e: Evaluation[]) => void, onError?: OnError): Unsubscribe;
  watchMyResult(sessionId: string, cb: (r: PublishedResult | null) => void, onError?: OnError): Unsubscribe;
}
