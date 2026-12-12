"use client";

/**
 * Mode démonstration : toutes les données restent dans ce navigateur (localStorage).
 * - Permet d'essayer Aulora avant de configurer Firebase.
 * - Sert aux tests automatisés de bout en bout.
 * Les vérifications reprennent celles des règles Firestore (doublons, auto-évaluation, statut de session…).
 * Ce mode n'offre AUCUNE sécurité réelle : ne l'utilisez pas en production.
 */
import { findFreeCode, randomId } from "@/lib/code";
import { AppError } from "@/lib/errors";
import { isSessionExpired } from "@/lib/format";
import { responseId } from "@/lib/quiz";
import { applyPatch, buildSessionDoc, canEvaluate } from "@/lib/session";
import { SERVER_TIME, remainingMs } from "@/lib/timer";
import type { Evaluation, Participant, PublishedResult, Question, QuizResponse, Session, TeacherProfile } from "@/lib/types";
import type { Backend, Unsubscribe } from "./types";

interface DemoTeacher {
  uid: string;
  email: string;
  passwordHash: string;
  displayName: string;
  school: string;
  active: boolean;
}

interface DemoDB {
  version: 1;
  teachers: Record<string, DemoTeacher>;
  sessions: Record<string, Session>;
  codes: Record<string, string>;
  questions: Record<string, Record<string, Question>>;
  participants: Record<string, Record<string, Participant>>;
  responses: Record<string, Record<string, QuizResponse>>;
  peerEvaluations: Record<string, Record<string, Evaluation>>;
  teacherEvaluations: Record<string, Record<string, Evaluation>>;
  results: Record<string, Record<string, PublishedResult>>;
}

const DB_KEY = "aulora.demo.db";
const TEACHER_KEY = "aulora.demo.teacher";
const STUDENT_KEY = "aulora.demo.student";

const emptyDB = (): DemoDB => ({
  version: 1,
  teachers: {},
  sessions: {},
  codes: {},
  questions: {},
  participants: {},
  responses: {},
  peerEvaluations: {},
  teacherEvaluations: {},
  results: {},
});

function load(): DemoDB {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return emptyDB();
    const parsed = JSON.parse(raw) as DemoDB;
    return { ...emptyDB(), ...parsed };
  } catch {
    return emptyDB();
  }
}

async function hash(text: string): Promise<string> {
  const data = new TextEncoder().encode(`aulora-demo:${text}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

const now = () => Date.now();
const resolveTime = (v: unknown) => (v === SERVER_TIME ? now() : v);
const values = <T,>(r: Record<string, T> | undefined) => Object.values(r ?? {});

export function createDemoBackend(): Backend {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());

  if (typeof window !== "undefined") {
    window.addEventListener("storage", (e) => {
      if (e.key === DB_KEY || e.key === TEACHER_KEY) notify();
    });
  }

  function mutate<T>(fn: (db: DemoDB) => T): T {
    const db = load();
    const result = fn(db);
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    queueMicrotask(notify);
    return result;
  }

  /** Abonnement générique : rappelle `cb` à chaque changement réel de la sélection. */
  function watch<T>(select: (db: DemoDB) => T, cb: (v: T) => void): Unsubscribe {
    let last = "";
    const run = () => {
      const value = select(load());
      const json = JSON.stringify(value ?? null);
      if (json !== last) {
        last = json;
        cb(value);
      }
    };
    listeners.add(run);
    queueMicrotask(run);
    return () => listeners.delete(run);
  }

  const teacherId = () => localStorage.getItem(TEACHER_KEY);
  const studentId = () => sessionStorage.getItem(STUDENT_KEY);
  const requireTeacher = (sessionId?: string) => {
    const uid = teacherId();
    if (!uid) throw new AppError("permission-denied");
    if (sessionId) {
      const s = load().sessions[sessionId];
      if (!s || s.teacherId !== uid) throw new AppError("permission-denied");
    }
    return uid;
  };

  const backend: Backend = {
    mode: "demo",
    serverNow: now,

    onTeacherAuth(cb) {
      return watch(
        (db) => {
          const uid = teacherId();
          const t = uid ? db.teachers[uid] : undefined;
          return t ? { uid: t.uid, email: t.email, displayName: t.displayName } : null;
        },
        cb,
      );
    },
    async signInTeacher(email, password) {
      const db = load();
      const t = values(db.teachers).find((x) => x.email === email.trim().toLowerCase());
      if (!t || t.passwordHash !== (await hash(password))) throw new AppError("auth/invalid-credential");
      localStorage.setItem(TEACHER_KEY, t.uid);
      notify();
    },
    async registerTeacher(name, email, password) {
      const e = email.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new AppError("auth/invalid-email");
      if (password.length < 8) throw new AppError("auth/weak-password");
      const passwordHash = await hash(password);
      const uid = mutate((db) => {
        if (values(db.teachers).some((x) => x.email === e)) throw new AppError("auth/email-already-in-use");
        const id = `t_${randomId(10)}`;
        // En mode démo, le compte est activé immédiatement (pas de console Firebase).
        db.teachers[id] = { uid: id, email: e, passwordHash, displayName: name.trim(), school: "", active: true };
        return id;
      });
      localStorage.setItem(TEACHER_KEY, uid);
      notify();
    },
    async sendPasswordReset() {
      /* Pas d'e-mail en mode démo. */
    },
    async signOutTeacher() {
      localStorage.removeItem(TEACHER_KEY);
      notify();
    },
    watchTeacherProfile(uid, cb) {
      return watch((db) => {
        const t = db.teachers[uid];
        return t ? ({ active: t.active, displayName: t.displayName, school: t.school } satisfies TeacherProfile) : null;
      }, cb);
    },
    async updateTeacherProfile(uid, patch) {
      requireTeacher();
      mutate((db) => {
        const t = db.teachers[uid];
        if (!t) throw new AppError("not-found");
        if (patch.displayName != null) t.displayName = patch.displayName.trim();
        if (patch.school != null) t.school = patch.school.trim();
      });
    },

    async createSession(uid, draft) {
      requireTeacher();
      const code = await findFreeCode(async (c) => Boolean(load().codes[c]));
      const id = `s_${randomId(14)}`;
      mutate((db) => {
        const t = now();
        const docData = JSON.parse(JSON.stringify(buildSessionDoc(uid, code, draft)).replaceAll(`"${SERVER_TIME}"`, String(t)));
        db.sessions[id] = { ...(docData as Session), id };
        db.codes[code] = id;
      });
      return { id, code };
    },
    watchTeacherSessions(uid, cb) {
      return watch((db) => values(db.sessions).filter((s) => s.teacherId === uid).sort((a, b) => b.createdAt - a.createdAt), cb);
    },
    async updateSession(sessionId, patch) {
      requireTeacher(sessionId);
      mutate((db) => {
        const s = db.sessions[sessionId];
        const next = applyPatch(s, patch, resolveTime);
        if (next.teacherId !== s.teacherId || next.code !== s.code) throw new AppError("permission-denied");
        db.sessions[sessionId] = next;
      });
    },
    async deleteSession(session) {
      requireTeacher(session.id);
      mutate((db) => {
        delete db.sessions[session.id];
        delete db.codes[session.code];
        for (const k of ["questions", "participants", "responses", "peerEvaluations", "teacherEvaluations", "results"] as const) {
          delete db[k][session.id];
        }
      });
    },

    watchQuestions(sessionId, cb) {
      return watch((db) => values(db.questions[sessionId]).sort((a, b) => a.order - b.order), cb);
    },
    async saveQuestion(sessionId, question) {
      requireTeacher(sessionId);
      const id = question.id ?? `q_${randomId(10)}`;
      mutate((db) => {
        db.questions[sessionId] ??= {};
        db.questions[sessionId][id] = { ...question, id } as Question;
      });
      return id;
    },
    async deleteQuestion(sessionId, questionId) {
      requireTeacher(sessionId);
      mutate((db) => {
        delete db.questions[sessionId]?.[questionId];
      });
    },
    async reorderQuestions(sessionId, orderedIds) {
      requireTeacher(sessionId);
      mutate((db) => {
        orderedIds.forEach((id, i) => {
          const q = db.questions[sessionId]?.[id];
          if (q) q.order = i;
        });
      });
    },

    watchParticipants(sessionId, cb) {
      return watch((db) => values(db.participants[sessionId]).sort((a, b) => a.joinedAt - b.joinedAt), cb);
    },
    async removeParticipant(sessionId, participantId) {
      requireTeacher(sessionId);
      mutate((db) => {
        delete db.participants[sessionId]?.[participantId];
      });
    },
    watchResponses(sessionId, cb) {
      return watch((db) => values(db.responses[sessionId]), cb);
    },
    watchPeerEvaluations(sessionId, cb) {
      return watch((db) => values(db.peerEvaluations[sessionId]), cb);
    },
    watchTeacherEvaluations(sessionId, cb) {
      return watch((db) => values(db.teacherEvaluations[sessionId]), cb);
    },
    async saveTeacherEvaluation(sessionId, presenterId, scores, total) {
      const uid = requireTeacher(sessionId);
      mutate((db) => {
        db.teacherEvaluations[sessionId] ??= {};
        db.teacherEvaluations[sessionId][presenterId] = { id: presenterId, evaluatorId: uid, presenterId, scores, total, createdAt: now() };
      });
    },
    async publishResults(sessionId, rows) {
      requireTeacher(sessionId);
      mutate((db) => {
        db.results[sessionId] = {};
        for (const r of rows) db.results[sessionId][r.participantId] = { ...r, sessionId, validatedAt: now() };
        db.sessions[sessionId].resultsPublished = true;
        db.sessions[sessionId].updatedAt = now();
      });
    },
    watchResults(sessionId, cb) {
      return watch((db) => values(db.results[sessionId]), cb);
    },

    async countTeacherParticipants(uid) {
      const db = load();
      return values(db.participants).reduce((n, group) => n + values(group).filter((p) => p.teacherId === uid).length, 0);
    },
    watchRecentParticipants(uid, max, cb) {
      return watch(
        (db) =>
          values(db.participants)
            .flatMap((g) => values(g))
            .filter((p) => p.teacherId === uid)
            .sort((a, b) => b.joinedAt - a.joinedAt)
            .slice(0, max),
        cb,
      );
    },

    watchSession(sessionId, _realm, cb) {
      return watch((db) => db.sessions[sessionId] ?? null, cb);
    },

    async ensureStudent() {
      let uid = studentId();
      if (!uid) {
        uid = `e_${randomId(12)}`;
        sessionStorage.setItem(STUDENT_KEY, uid);
      }
      return uid;
    },
    currentStudentId: () => studentId(),
    async resolveCode(code) {
      await backend.ensureStudent();
      return load().codes[code] ?? null;
    },
    async joinSession(sessionId, firstName, lastName) {
      const uid = await backend.ensureStudent();
      mutate((db) => {
        const s = db.sessions[sessionId];
        if (!s) throw new AppError("INVALID_CODE");
        if (db.participants[sessionId]?.[uid]) return;
        if (s.status === "ended") throw new AppError("SESSION_ENDED");
        if (isSessionExpired(s)) throw new AppError("SESSION_EXPIRED");
        const f = firstName.trim();
        const l = lastName.trim();
        db.participants[sessionId] ??= {};
        db.participants[sessionId][uid] = {
          id: uid,
          firstName: f,
          lastName: l,
          displayName: `${f} ${l}`,
          teacherId: s.teacherId,
          sessionId,
          joinedAt: now(),
          ready: false,
          completed: false,
          lastSeenAt: now(),
        };
      });
    },
    watchMyParticipant(sessionId, cb) {
      return watch((db) => {
        const uid = studentId();
        return uid ? (db.participants[sessionId]?.[uid] ?? null) : null;
      }, cb);
    },
    async updateMyParticipant(sessionId, patch) {
      const uid = await backend.ensureStudent();
      mutate((db) => {
        const p = db.participants[sessionId]?.[uid];
        if (!p) throw new AppError("permission-denied");
        if (patch.ready != null) p.ready = patch.ready;
        if (patch.completed != null) p.completed = patch.completed;
      });
    },
    async heartbeat(sessionId) {
      const uid = studentId();
      if (!uid) return;
      mutate((db) => {
        const p = db.participants[sessionId]?.[uid];
        if (p) p.lastSeenAt = now();
      });
    },
    async submitAnswer(sessionId, questionId, choiceIndex) {
      const uid = await backend.ensureStudent();
      mutate((db) => {
        const s = db.sessions[sessionId];
        if (!s || !db.participants[sessionId]?.[uid]) throw new AppError("permission-denied");
        const id = responseId(uid, questionId);
        if (db.responses[sessionId]?.[id]) throw new AppError("ALREADY_ANSWERED");
        if (s.status === "ended") throw new AppError("SESSION_ENDED");
        const q = s.quiz;
        if (s.status !== "live" || !q || q.phase !== "question" || q.current?.id !== questionId) throw new AppError("TIME_UP");
        if (remainingMs(q.timer, now()) + 2000 <= 0) throw new AppError("TIME_UP");
        if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex >= q.current.choices.length) {
          throw new AppError("permission-denied");
        }
        db.responses[sessionId] ??= {};
        db.responses[sessionId][id] = { id, participantId: uid, questionId, choiceIndex, answeredAt: now() };
      });
    },
    watchMyResponses(sessionId, cb) {
      return watch((db) => values(db.responses[sessionId]).filter((r) => r.participantId === studentId()), cb);
    },
    async submitPeerEvaluation(sessionId, presenterId, scores, total) {
      const uid = await backend.ensureStudent();
      mutate((db) => {
        const s = db.sessions[sessionId];
        if (!s || !db.participants[sessionId]?.[uid]) throw new AppError("permission-denied");
        if (uid === presenterId) throw new AppError("SELF_EVALUATION");
        const id = `${uid}_${presenterId}`;
        if (db.peerEvaluations[sessionId]?.[id]) throw new AppError("ALREADY_EVALUATED");
        if (!canEvaluate(s, uid, presenterId)) throw new AppError("permission-denied");
        const keys = Object.keys(scores);
        if (keys.length !== s.grading.criteriaIds.length || !keys.every((k) => s.grading.criteriaIds.includes(k))) {
          throw new AppError("permission-denied");
        }
        if (total < 0 || total > s.grading.criteriaTotal) throw new AppError("permission-denied");
        db.peerEvaluations[sessionId] ??= {};
        db.peerEvaluations[sessionId][id] = { id, evaluatorId: uid, presenterId, scores, total, createdAt: now() };
      });
    },
    watchMyPeerEvaluations(sessionId, cb) {
      return watch((db) => values(db.peerEvaluations[sessionId]).filter((e) => e.evaluatorId === studentId()), cb);
    },
    watchMyResult(sessionId, cb) {
      return watch((db) => {
        const uid = studentId();
        if (!uid || !db.sessions[sessionId]?.resultsPublished) return null;
        return db.results[sessionId]?.[uid] ?? null;
      }, cb);
    },
  };

  return backend;
}
