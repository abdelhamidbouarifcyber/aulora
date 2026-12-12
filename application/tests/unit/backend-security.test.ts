// @vitest-environment jsdom
/**
 * Scénarios de bout en bout sur le service de données en mode démo.
 * Ce service applique les mêmes contrôles que les règles Firestore (firebase/firestore.rules) ;
 * les règles elles-mêmes sont testées dans tests/rules avec l'émulateur Firebase.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_CRITERIA } from "@/lib/grading";
import { lockOrder, presentationEnd, presentationStart, quizEnd, quizGoTo, quizReveal, quizStart } from "@/lib/session";
import type { Question, Session } from "@/lib/types";
import { defaultDraft } from "@/lib/validation";
import { createDemoBackend } from "@/services/backend/demo";
import type { Backend } from "@/services/backend/types";

const tick = () => new Promise((r) => setTimeout(r, 0));

async function current<T>(watch: (cb: (v: T) => void) => () => void): Promise<T> {
  return new Promise((resolve) => {
    const unsub = watch((v) => {
      resolve(v);
      setTimeout(unsub, 0);
    });
  });
}

/** Simule un autre onglet étudiant (nouvelle identité invité). */
function asNewStudent() {
  sessionStorage.clear();
}

let backend: Backend;
let teacherUid: string;

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  backend = createDemoBackend();
  await backend.registerTeacher("Mme Benali", "prof@ecole.ma", "motdepasse1");
  const user = await current<{ uid: string } | null>((cb) => backend.onTeacherAuth(cb));
  teacherUid = user!.uid;
});

async function createQuiz(): Promise<{ id: string; code: string; questions: Question[] }> {
  const { id, code } = await backend.createSession(teacherUid, { ...defaultDraft("quiz", DEFAULT_CRITERIA), title: "Quiz test" });
  await backend.saveQuestion(id, { order: 0, type: "mcq", text: "2+2 ?", choices: ["3", "4", "5"], correctIndex: 1, points: 2, timeLimitSec: 30, explanation: "" });
  await backend.saveQuestion(id, { order: 1, type: "truefalse", text: "Paris est en France.", choices: ["Vrai", "Faux"], correctIndex: 0, points: 1, timeLimitSec: 30, explanation: "" });
  const questions = await current<Question[]>((cb) => backend.watchQuestions(id, cb));
  return { id, code, questions };
}

const getSession = (id: string) => current<Session | null>((cb) => backend.watchSession(id, "teacher", cb));

describe("Authentification enseignant", () => {
  it("refuse un mauvais mot de passe et un e-mail déjà utilisé", async () => {
    await backend.signOutTeacher();
    await expect(backend.signInTeacher("prof@ecole.ma", "mauvais")).rejects.toMatchObject({ code: "auth/invalid-credential" });
    await expect(backend.registerTeacher("X", "prof@ecole.ma", "motdepasse2")).rejects.toMatchObject({ code: "auth/email-already-in-use" });
    await expect(backend.registerTeacher("X", "autre@ecole.ma", "court")).rejects.toMatchObject({ code: "auth/weak-password" });
    await backend.signInTeacher("prof@ecole.ma", "motdepasse1");
    expect((await current<{ uid: string } | null>((cb) => backend.onTeacherAuth(cb)))?.uid).toBe(teacherUid);
  });

  it("une personne non connectée ne peut ni créer ni modifier une session", async () => {
    const { id } = await createQuiz();
    await backend.signOutTeacher();
    await expect(backend.createSession(teacherUid, { ...defaultDraft("quiz", DEFAULT_CRITERIA), title: "Pirate" })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(backend.updateSession(id, { status: "ended" })).rejects.toMatchObject({ code: "permission-denied" });
  });

  it("un enseignant ne peut pas gérer la session d'un autre", async () => {
    const { id } = await createQuiz();
    await backend.signOutTeacher();
    await backend.registerTeacher("M. Alaoui", "autre@ecole.ma", "motdepasse3");
    await expect(backend.updateSession(id, { title: "Volé" })).rejects.toMatchObject({ code: "permission-denied" });
    await expect(backend.saveQuestion(id, { order: 5, type: "mcq", text: "x", choices: ["a", "b"], correctIndex: 0, points: 1, timeLimitSec: 30, explanation: "" })).rejects.toMatchObject({ code: "permission-denied" });
  });
});

describe("Codes de session et entrée des étudiants", () => {
  it("chaque session reçoit un code unique à 6 chiffres", async () => {
    const codes = new Set<string>();
    for (let i = 0; i < 25; i++) {
      const { code } = await backend.createSession(teacherUid, { ...defaultDraft("quiz", DEFAULT_CRITERIA), title: `S${i}` });
      expect(code).toMatch(/^[1-9]\d{5}$/);
      codes.add(code);
    }
    expect(codes.size).toBe(25);
  });

  it("un code inconnu ne mène à aucune session", async () => {
    expect(await backend.resolveCode("999999")).toBeNull();
  });

  it("l'étudiant rejoint avec le code et son nom ; une actualisation ne crée pas de doublon", async () => {
    const { id, code } = await createQuiz();
    expect(await backend.resolveCode(code)).toBe(id);
    await backend.joinSession(id, "Sara", "Benali");
    await backend.joinSession(id, "Sara", "Benali");
    const list = await current<{ displayName: string }[]>((cb) => backend.watchParticipants(id, cb));
    expect(list.map((p) => p.displayName)).toEqual(["Sara Benali"]);
  });

  it("refuse de rejoindre une session terminée", async () => {
    const { id } = await createQuiz();
    await backend.updateSession(id, quizEnd());
    await expect(backend.joinSession(id, "Omar", "K")).rejects.toMatchObject({ code: "SESSION_ENDED" });
  });
});

describe("Quiz : réponses des étudiants", () => {
  it("n'accepte qu'une réponse par question et refuse après la correction", async () => {
    const { id, questions } = await createQuiz();
    await backend.joinSession(id, "Sara", "Benali");
    await expect(backend.submitAnswer(id, questions[0].id, 1)).rejects.toMatchObject({ code: "TIME_UP" }); // pas encore lancé
    await backend.updateSession(id, quizStart(questions));
    await backend.submitAnswer(id, questions[0].id, 1);
    await expect(backend.submitAnswer(id, questions[0].id, 2)).rejects.toMatchObject({ code: "ALREADY_ANSWERED" });

    asNewStudent();
    await backend.joinSession(id, "Omar", "K");
    const s = (await getSession(id))!;
    await backend.updateSession(id, quizReveal(s, questions[0], Date.now(), true));
    await expect(backend.submitAnswer(id, questions[0].id, 1)).rejects.toMatchObject({ code: "TIME_UP" });
    await expect(backend.submitAnswer(id, questions[1].id, 0)).rejects.toMatchObject({ code: "TIME_UP" }); // question pas encore affichée
  });

  it("refuse une réponse hors des choix proposés", async () => {
    const { id, questions } = await createQuiz();
    await backend.joinSession(id, "Sara", "Benali");
    await backend.updateSession(id, quizGoTo(questions, 0));
    await expect(backend.submitAnswer(id, questions[0].id, 7)).rejects.toMatchObject({ code: "permission-denied" });
  });

  it("un visiteur qui n'a pas rejoint ne peut pas répondre", async () => {
    const { id, questions } = await createQuiz();
    await backend.updateSession(id, quizStart(questions));
    await expect(backend.submitAnswer(id, questions[0].id, 1)).rejects.toMatchObject({ code: "permission-denied" });
  });

  it("l'étudiant ne voit sa note qu'après publication par l'enseignant", async () => {
    const { id } = await createQuiz();
    await backend.joinSession(id, "Sara", "Benali");
    const me = backend.currentStudentId()!;
    expect(await current((cb) => backend.watchMyResult(id, cb))).toBeNull();
    await backend.publishResults(id, [
      { participantId: me, displayName: "Sara Benali", computedGrade: 15, finalGrade: 15, adjusted: false, scaleMax: 20, status: "complet" },
    ]);
    const r = await current<{ finalGrade: number | null } | null>((cb) => backend.watchMyResult(id, cb));
    expect(r?.finalGrade).toBe(15);
  });
});

describe("Présentations : évaluations par les pairs", () => {
  it("bloque l'auto-évaluation, les doublons et les critères inventés", async () => {
    const { id } = await backend.createSession(teacherUid, { ...defaultDraft("presentation", DEFAULT_CRITERIA), title: "Exposés", method: "combined" });
    await backend.joinSession(id, "Sara", "B");
    const sara = backend.currentStudentId()!;
    asNewStudent();
    await backend.joinSession(id, "Omar", "K");
    const omar = backend.currentStudentId()!;
    await backend.updateSession(id, lockOrder([{ id: sara, name: "Sara B" }, { id: omar, name: "Omar K" }], "manual"));
    await backend.updateSession(id, presentationStart((await getSession(id))!));
    await tick();

    const full = Object.fromEntries(DEFAULT_CRITERIA.map((c) => [c.id, 3]));
    // Omar ne peut pas s'évaluer lui-même.
    await expect(backend.submitPeerEvaluation(id, omar, full, 15)).rejects.toMatchObject({ code: "SELF_EVALUATION" });
    await expect(backend.submitPeerEvaluation(id, sara, { inventé: 50 }, 50)).rejects.toMatchObject({ code: "permission-denied" });
    await backend.submitPeerEvaluation(id, sara, full, 15);
    await expect(backend.submitPeerEvaluation(id, sara, full, 15)).rejects.toMatchObject({ code: "ALREADY_EVALUATED" });

    // Sara ne peut pas évaluer Omar avant son passage.
    sessionStorage.setItem("aulora.demo.student", sara);
    await expect(backend.submitPeerEvaluation(id, omar, full, 15)).rejects.toMatchObject({ code: "permission-denied" });

    // Après la fin de la session, plus d'évaluation possible.
    await backend.updateSession(id, presentationEnd((await getSession(id))!));
    sessionStorage.setItem("aulora.demo.student", sara);
    await expect(backend.submitPeerEvaluation(id, omar, full, 15)).rejects.toMatchObject({ code: "permission-denied" });
  });

  it("un étudiant ne peut pas écrire de note enseignant ni publier de résultats", async () => {
    const { id } = await backend.createSession(teacherUid, { ...defaultDraft("presentation", DEFAULT_CRITERIA), title: "Exposés" });
    await backend.joinSession(id, "Sara", "B");
    await backend.signOutTeacher();
    await expect(backend.saveTeacherEvaluation(id, "x", { maitrise: 5 }, 5)).rejects.toMatchObject({ code: "permission-denied" });
    await expect(backend.publishResults(id, [])).rejects.toMatchObject({ code: "permission-denied" });
    await expect(backend.updateSession(id, { "grading.teacherWeight": 0 })).rejects.toMatchObject({ code: "permission-denied" });
  });
});
