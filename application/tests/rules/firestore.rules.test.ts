/**
 * Tests des règles de sécurité Firestore (firebase/firestore.rules).
 * Lancement : npm run test:rules  (démarre l'émulateur Firestore — Java 11+ requis).
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { Timestamp, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let env: RulesTestEnvironment;
const SID = "session1";
const CODE = "482915";

const grading = (method: "teacher" | "students" | "combined") => ({
  method,
  teacherWeight: method === "students" ? 0 : method === "teacher" ? 100 : 50,
  studentWeight: method === "students" ? 100 : method === "teacher" ? 0 : 50,
  scaleMax: 20,
  criteria: [
    { id: "a", label: "Maîtrise", maxPoints: 10 },
    { id: "b", label: "Communication", maxPoints: 10 },
  ],
  criteriaIds: ["a", "b"],
  criteriaTotal: 20,
});

const teacher = () => env.authenticatedContext("prof", { email: "prof@ecole.ma", firebase: { sign_in_provider: "password" } }).firestore();
const otherTeacher = () => env.authenticatedContext("prof2", { email: "prof2@ecole.ma", firebase: { sign_in_provider: "password" } }).firestore();
const pending = () => env.authenticatedContext("nouveau", { email: "n@ecole.ma", firebase: { sign_in_provider: "password" } }).firestore();
const student = (uid: string) => env.authenticatedContext(uid, { firebase: { sign_in_provider: "anonymous" } }).firestore();
const visitor = () => env.unauthenticatedContext().firestore();

function quizSession(overrides: Record<string, unknown> = {}) {
  return {
    teacherId: "prof",
    type: "quiz",
    title: "Quiz",
    description: "",
    className: "",
    date: "2026-12-12",
    durationMinutes: 30,
    code: CODE,
    status: "live",
    grading: { ...grading("teacher"), criteria: [], criteriaIds: [], criteriaTotal: 0 },
    quiz: {
      currentIndex: 0,
      questionCount: 2,
      phase: "question",
      current: { id: "q1", index: 0, type: "mcq", text: "2+2 ?", choices: ["3", "4", "5"], points: 1, timeLimitSec: 30, correctIndex: null, explanation: null },
      timer: { status: "running", startedAt: Timestamp.now(), remainingAtStartMs: 30000, durationMs: 30000 },
      showCorrectionToStudents: true,
    },
    presentation: null,
    resultsPublished: false,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    endedAt: null,
    ...overrides,
  };
}

function presentationSession(method: "teacher" | "students" | "combined", overrides: Record<string, unknown> = {}) {
  return quizSession({
    type: "presentation",
    title: "Exposés",
    grading: grading(method),
    quiz: null,
    presentation: {
      orderMode: "manual",
      orderLocked: true,
      queue: [
        { id: "sara", name: "Sara B" },
        { id: "omar", name: "Omar K" },
        { id: "lina", name: "Lina M" },
      ],
      queueIds: ["sara", "omar", "lina"],
      currentIndex: 1,
      currentId: "omar",
      doneIds: ["sara"],
      phase: "presentation",
      timer: { status: "running", startedAt: Timestamp.now(), remainingAtStartMs: 300000, durationMs: 300000 },
      preparationSec: 0,
      presentationSec: 300,
      questionsSec: 60,
    },
    ...overrides,
  });
}

const participant = (uid: string, first: string, last: string) => ({
  firstName: first,
  lastName: last,
  displayName: `${first} ${last}`,
  teacherId: "prof",
  sessionId: SID,
  joinedAt: Timestamp.now(),
  ready: false,
  completed: false,
  lastSeenAt: Timestamp.now(),
});

async function seed(session: Record<string, unknown>, participants: string[] = ["sara", "omar", "lina"]) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "teachers/prof"), { active: true, displayName: "Mme Benali", school: "" });
    await setDoc(doc(db, "teachers/prof2"), { active: true, displayName: "M. Alaoui", school: "" });
    await setDoc(doc(db, "teachers/nouveau"), { active: false, displayName: "", school: "" });
    await setDoc(doc(db, `sessions/${SID}`), session);
    await setDoc(doc(db, `sessionCodes/${CODE}`), { sessionId: SID, teacherId: "prof", createdAt: Timestamp.now() });
    await setDoc(doc(db, `sessions/${SID}/questions/q1`), { order: 0, type: "mcq", text: "2+2 ?", choices: ["3", "4", "5"], correctIndex: 1, points: 1, timeLimitSec: 30, explanation: "" });
    for (const uid of participants) await setDoc(doc(db, `sessions/${SID}/participants/${uid}`), participant(uid, uid, "Test"));
  });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-aulora",
    firestore: { rules: readFileSync(fileURLToPath(new URL("../../../firebase/firestore.rules", import.meta.url)), "utf8") },
  });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => env.clearFirestore());

describe("Comptes enseignants", () => {
  it("personne ne peut s'auto-activer comme enseignant", async () => {
    await assertFails(setDoc(doc(pending(), "teachers/autre"), { active: true }));
    await seed(quizSession());
    await assertFails(updateDoc(doc(pending(), "teachers/nouveau"), { active: true }));
    await assertSucceeds(updateDoc(doc(teacher(), "teachers/prof"), { displayName: "Mme B." }));
  });

  it("un compte non activé ne peut pas créer de session", async () => {
    await seed(quizSession());
    const db = pending();
    const batch = writeBatch(db);
    batch.set(doc(db, "sessions/s2"), { ...quizSession({ teacherId: "nouveau", code: "123456", status: "lobby" }), createdAt: serverTimestamp() });
    batch.set(doc(db, "sessionCodes/123456"), { sessionId: "s2", teacherId: "nouveau", createdAt: serverTimestamp() });
    await assertFails(batch.commit());
  });
});

describe("Sessions et codes", () => {
  it("l'enseignant crée une session et son code ensemble", async () => {
    await seed(quizSession());
    const db = teacher();
    const batch = writeBatch(db);
    batch.set(doc(db, "sessions/s2"), { ...quizSession({ code: "123456", status: "lobby" }), createdAt: serverTimestamp() });
    batch.set(doc(db, "sessionCodes/123456"), { sessionId: "s2", teacherId: "prof", createdAt: serverTimestamp() });
    await assertSucceeds(batch.commit());
  });

  it("un code déjà utilisé ne peut pas être réattribué", async () => {
    await seed(quizSession());
    const db = teacher();
    const batch = writeBatch(db);
    batch.set(doc(db, "sessions/s3"), { ...quizSession({ status: "lobby" }), createdAt: serverTimestamp() });
    batch.set(doc(db, `sessionCodes/${CODE}`), { sessionId: "s3", teacherId: "prof", createdAt: serverTimestamp() });
    await assertFails(batch.commit());
  });

  it("un étudiant lit une session mais ne peut pas la modifier", async () => {
    await seed(quizSession());
    await assertSucceeds(getDoc(doc(student("sara"), `sessions/${SID}`)));
    await assertFails(updateDoc(doc(student("sara"), `sessions/${SID}`), { status: "ended" }));
    await assertFails(getDoc(doc(visitor(), `sessions/${SID}`)));
  });

  it("un enseignant ne gère que ses propres sessions", async () => {
    await seed(quizSession());
    await assertFails(updateDoc(doc(otherTeacher(), `sessions/${SID}`), { title: "Volée" }));
    await assertSucceeds(updateDoc(doc(teacher(), `sessions/${SID}`), { title: "Quiz révisé" }));
    await assertFails(updateDoc(doc(teacher(), `sessions/${SID}`), { teacherId: "prof2" }));
  });

  it("refuse des pourcentages dont le total n'est pas 100", async () => {
    await seed(presentationSession("combined"));
    await assertFails(updateDoc(doc(teacher(), `sessions/${SID}`), { "grading.teacherWeight": 70, "grading.studentWeight": 40 }));
    await assertSucceeds(updateDoc(doc(teacher(), `sessions/${SID}`), { "grading.teacherWeight": 70, "grading.studentWeight": 30 }));
  });
});

describe("Quiz", () => {
  it("les bonnes réponses sont invisibles pour les étudiants", async () => {
    await seed(quizSession());
    await assertFails(getDoc(doc(student("sara"), `sessions/${SID}/questions/q1`)));
    await assertSucceeds(getDoc(doc(teacher(), `sessions/${SID}/questions/q1`)));
  });

  it("une seule réponse par question, impossible à modifier", async () => {
    await seed(quizSession());
    const db = student("sara");
    const ref = doc(db, `sessions/${SID}/responses/sara_q1`);
    await assertSucceeds(setDoc(ref, { participantId: "sara", questionId: "q1", choiceIndex: 1, answeredAt: serverTimestamp() }));
    await assertFails(setDoc(ref, { participantId: "sara", questionId: "q1", choiceIndex: 2, answeredAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { choiceIndex: 0 }));
  });

  it("refuse une réponse au nom d'un autre, hors des choix ou à une autre question", async () => {
    await seed(quizSession());
    const db = student("sara");
    await assertFails(setDoc(doc(db, `sessions/${SID}/responses/omar_q1`), { participantId: "omar", questionId: "q1", choiceIndex: 1, answeredAt: serverTimestamp() }));
    await assertFails(setDoc(doc(db, `sessions/${SID}/responses/sara_q1`), { participantId: "sara", questionId: "q1", choiceIndex: 9, answeredAt: serverTimestamp() }));
    await assertFails(setDoc(doc(db, `sessions/${SID}/responses/sara_q2`), { participantId: "sara", questionId: "q2", choiceIndex: 0, answeredAt: serverTimestamp() }));
  });

  it("refuse une réponse après la fin du minuteur, en pause ou d'un non-participant", async () => {
    const expired = quizSession();
    (expired.quiz as { timer: unknown }).timer = { status: "running", startedAt: Timestamp.fromMillis(Date.now() - 120000), remainingAtStartMs: 30000, durationMs: 30000 };
    await seed(expired);
    await assertFails(setDoc(doc(student("sara"), `sessions/${SID}/responses/sara_q1`), { participantId: "sara", questionId: "q1", choiceIndex: 1, answeredAt: serverTimestamp() }));

    await env.clearFirestore();
    await seed(quizSession({ status: "paused" }));
    await assertFails(setDoc(doc(student("sara"), `sessions/${SID}/responses/sara_q1`), { participantId: "sara", questionId: "q1", choiceIndex: 1, answeredAt: serverTimestamp() }));

    await env.clearFirestore();
    await seed(quizSession(), ["sara"]);
    await assertFails(setDoc(doc(student("intrus"), `sessions/${SID}/responses/intrus_q1`), { participantId: "intrus", questionId: "q1", choiceIndex: 1, answeredAt: serverTimestamp() }));
  });
});

describe("Participants", () => {
  it("rejoindre une session ouverte, mais pas une session terminée", async () => {
    await seed(quizSession({ status: "lobby" }), []);
    const make = (uid: string) => ({ ...participant(uid, "Yasmine", "Idrissi"), joinedAt: serverTimestamp(), lastSeenAt: serverTimestamp() });
    await assertSucceeds(setDoc(doc(student("yasmine"), `sessions/${SID}/participants/yasmine`), make("yasmine")));
    await assertFails(setDoc(doc(student("yasmine"), `sessions/${SID}/participants/autre`), make("autre")));
    await assertFails(setDoc(doc(student("faux"), `sessions/${SID}/participants/faux`), { ...make("faux"), teacherId: "prof2" }));

    await env.clearFirestore();
    await seed(quizSession({ status: "ended" }), []);
    await assertFails(setDoc(doc(student("yasmine"), `sessions/${SID}/participants/yasmine`), make("yasmine")));
  });

  it("un étudiant ne change que « prêt » ; il ne lit pas les autres", async () => {
    await seed(quizSession());
    await assertSucceeds(updateDoc(doc(student("sara"), `sessions/${SID}/participants/sara`), { ready: true }));
    await assertFails(updateDoc(doc(student("sara"), `sessions/${SID}/participants/sara`), { displayName: "Prof" }));
    await assertFails(updateDoc(doc(student("sara"), `sessions/${SID}/participants/omar`), { ready: true }));
    await assertFails(getDoc(doc(student("sara"), `sessions/${SID}/participants/omar`)));
  });
});

describe("Évaluations et notes", () => {
  const evaluation = (evaluator: string, presenter: string, scores: Record<string, number> = { a: 8, b: 7 }) => ({
    evaluatorId: evaluator,
    presenterId: presenter,
    scores,
    total: Object.values(scores).reduce((x, y) => x + y, 0),
    createdAt: serverTimestamp(),
  });

  it("évaluation d'un camarade : une seule fois, jamais soi-même", async () => {
    await seed(presentationSession("combined"));
    const sara = student("sara");
    await assertSucceeds(setDoc(doc(sara, `sessions/${SID}/peerEvaluations/sara_omar`), evaluation("sara", "omar")));
    await assertFails(setDoc(doc(sara, `sessions/${SID}/peerEvaluations/sara_omar`), evaluation("sara", "omar", { a: 10, b: 10 })));
    const omar = student("omar");
    await assertFails(setDoc(doc(omar, `sessions/${SID}/peerEvaluations/omar_omar`), evaluation("omar", "omar")));
  });

  it("refuse un présentateur pas encore passé, des critères inventés ou un total trop élevé", async () => {
    await seed(presentationSession("students"));
    const sara = student("sara");
    await assertFails(setDoc(doc(sara, `sessions/${SID}/peerEvaluations/sara_lina`), evaluation("sara", "lina")));
    await assertFails(setDoc(doc(sara, `sessions/${SID}/peerEvaluations/sara_omar`), evaluation("sara", "omar", { a: 8, z: 7 })));
    await assertFails(setDoc(doc(sara, `sessions/${SID}/peerEvaluations/sara_omar`), { ...evaluation("sara", "omar"), total: 500 }));
  });

  it("aucune évaluation étudiante quand seul l'enseignant note", async () => {
    await seed(presentationSession("teacher"));
    await assertFails(setDoc(doc(student("sara"), `sessions/${SID}/peerEvaluations/sara_omar`), evaluation("sara", "omar")));
  });

  it("seul l'enseignant propriétaire écrit les notes et les résultats", async () => {
    await seed(presentationSession("combined"));
    await assertFails(setDoc(doc(student("sara"), `sessions/${SID}/teacherEvaluations/sara`), evaluation("sara", "sara")));
    await assertFails(setDoc(doc(student("sara"), `sessions/${SID}/results/sara`), { finalGrade: 20 }));
    await assertFails(setDoc(doc(otherTeacher(), `sessions/${SID}/results/sara`), { finalGrade: 20 }));
    await assertSucceeds(setDoc(doc(teacher(), `sessions/${SID}/teacherEvaluations/omar`), evaluation("prof", "omar")));
    await assertSucceeds(setDoc(doc(teacher(), `sessions/${SID}/results/sara`), { participantId: "sara", finalGrade: 15, scaleMax: 20 }));
  });

  it("l'étudiant ne lit que SA note, et seulement après publication", async () => {
    await seed(presentationSession("combined"));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `sessions/${SID}/results/sara`), { participantId: "sara", finalGrade: 15, scaleMax: 20 });
    });
    await assertFails(getDoc(doc(student("sara"), `sessions/${SID}/results/sara`)));
    await updateDoc(doc(teacher(), `sessions/${SID}`), { resultsPublished: true });
    await assertSucceeds(getDoc(doc(student("sara"), `sessions/${SID}/results/sara`)));
    await assertFails(getDoc(doc(student("omar"), `sessions/${SID}/results/sara`)));
  });
});
