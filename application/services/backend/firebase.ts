"use client";

import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
} from "firebase/auth";
import {
  Timestamp,
  collection,
  collectionGroup,
  doc,
  getCountFromServer,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  memoryLocalCache,
  onSnapshot,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type Firestore,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from "firebase/firestore";
import { findFreeCode } from "@/lib/code";
import { AppError, errorCode } from "@/lib/errors";
import { isSessionExpired } from "@/lib/format";
import { responseId } from "@/lib/quiz";
import { buildSessionDoc, type SessionPatch } from "@/lib/session";
import { SERVER_TIME, remainingMs } from "@/lib/timer";
import type { Evaluation, Participant, PublishedResult, Question, QuizResponse, Session, TeacherProfile } from "@/lib/types";
import { firebaseConfig } from "@/firebase/config";
import type { Backend, OnError, Unsubscribe } from "./types";

/* ------------------------------------------------------------------ Initialisation */

interface Instances {
  teacherApp: FirebaseApp;
  studentApp: FirebaseApp;
  teacherAuth: Auth;
  studentAuth: Auth;
  teacherDb: Firestore;
  studentDb: Firestore;
}

let instances: Instances | null = null;

function init(): Instances {
  if (instances) return instances;
  const existing = getApps();
  const teacherApp = existing.find((a) => a.name === "[DEFAULT]") ?? initializeApp(firebaseConfig);
  // Application séparée pour l'identité invité des étudiants : un enseignant peut ouvrir la vue étudiant
  // dans un autre onglet sans être déconnecté. L'identité étudiante ne dure que le temps de l'onglet.
  const studentApp = existing.find((a) => a.name === "student") ?? initializeApp(firebaseConfig, "student");

  // Après un rechargement à chaud (développement), les services peuvent déjà exister : on les réutilise.
  const authFor = (app: FirebaseApp, persistence: Parameters<typeof initializeAuth>[1]) => {
    try {
      return initializeAuth(app, persistence);
    } catch {
      return getAuth(app);
    }
  };
  const teacherAuth = authFor(teacherApp, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  const studentAuth = authFor(studentApp, { persistence: browserSessionPersistence });

  const dbFor = (app: FirebaseApp, settings: Parameters<typeof initializeFirestore>[1]) => {
    try {
      return initializeFirestore(app, settings);
    } catch {
      return getFirestore(app);
    }
  };
  // Cache local persistant pour l'enseignant (supporte les coupures réseau et l'actualisation),
  // cache mémoire pour l'étudiant (identité limitée à l'onglet).
  let teacherDb: Firestore;
  try {
    teacherDb = initializeFirestore(teacherApp, {
      ignoreUndefinedProperties: true,
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    teacherDb = dbFor(teacherApp, { ignoreUndefinedProperties: true, localCache: memoryLocalCache() });
  }
  const studentDb = dbFor(studentApp, { ignoreUndefinedProperties: true, localCache: memoryLocalCache() });

  instances = { teacherApp, studentApp, teacherAuth, studentAuth, teacherDb, studentDb };
  return instances;
}

/* ------------------------------------------------------------------ Conversions */

/** Remplace récursivement les Timestamp Firestore par des millisecondes. */
function fromStore<T>(value: unknown): T {
  if (value instanceof Timestamp) return value.toMillis() as T;
  if (Array.isArray(value)) return value.map((v) => fromStore(v)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fromStore(v)])) as T;
  }
  return value as T;
}

/** Remplace SERVER_TIME par serverTimestamp() et les millisecondes de minuteur par des Timestamp. */
function toStore(value: unknown, key?: string): unknown {
  if (value === SERVER_TIME) return serverTimestamp();
  if (key === "startedAt" && typeof value === "number") return Timestamp.fromMillis(value);
  if (Array.isArray(value)) return value.map((v) => toStore(v));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toStore(v, k)]));
  }
  return value;
}

function patchToStore(patch: SessionPatch): Record<string, unknown> {
  return Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, toStore(v, k.split(".").pop())]));
}

function withId<T>(id: string, data: unknown): T {
  return { ...(fromStore<Record<string, unknown>>(data) ?? {}), id } as T;
}

/* ------------------------------------------------------------------ Implémentation */

export function createFirebaseBackend(): Backend {
  const fb = init();
  let offsetMs = 0;

  /** Estime le décalage entre l'horloge locale et celle du serveur (nécessaire pour des minuteurs justes). */
  async function calibrate(db: Firestore, ref: DocumentReference, field: string) {
    try {
      const t0 = Date.now();
      await updateDoc(ref, { [field]: serverTimestamp() });
      const snap = await getDocFromServer(ref);
      const t1 = Date.now();
      const server = snap.get(field);
      if (server instanceof Timestamp) offsetMs = server.toMillis() - (t0 + t1) / 2;
    } catch {
      /* calibrage facultatif */
    }
  }

  const sessionRef = (db: Firestore, id: string) => doc(db, "sessions", id);
  const sub = (db: Firestore, sessionId: string, name: string) => collection(db, "sessions", sessionId, name);

  function listen<T>(q: Query<DocumentData>, map: (snap: QuerySnapshot<DocumentData>) => T, cb: (v: T) => void, onError?: OnError): Unsubscribe {
    return onSnapshot(q, (snap) => cb(map(snap)), (err) => onError?.(err));
  }

  /** Convertit chaque document d'une requête en objet applicatif. */
  function rows<T>(snap: QuerySnapshot<DocumentData>): T[] {
    return snap.docs.map((d: QueryDocumentSnapshot<DocumentData>) => withId<T>(d.id, d.data({ serverTimestamps: "estimate" })));
  }

  const backend: Backend = {
    mode: "firebase",
    serverNow: () => Date.now() + offsetMs,

    /* ---------------------------------------------- Compte enseignant */
    onTeacherAuth(cb) {
      return onAuthStateChanged(fb.teacherAuth, (u) => {
        if (!u || u.isAnonymous) return cb(null);
        cb({ uid: u.uid, email: u.email, displayName: u.displayName });
        void calibrate(fb.teacherDb, doc(fb.teacherDb, "teachers", u.uid), "lastSeenAt");
      });
    },
    async signInTeacher(email, password) {
      await signInWithEmailAndPassword(fb.teacherAuth, email.trim(), password);
    },
    async registerTeacher(name, email, password) {
      const cred = await createUserWithEmailAndPassword(fb.teacherAuth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      // Le compte reste inactif tant que le propriétaire du projet n'a pas créé le document teachers/{uid}
      // dans la console Firebase (voir guide, chapitre 5). Aucun mot de passe n'est codé en dur.
    },
    async sendPasswordReset(email) {
      await sendPasswordResetEmail(fb.teacherAuth, email.trim());
    },
    async signOutTeacher() {
      await signOut(fb.teacherAuth);
    },
    watchTeacherProfile(uid, cb, onError) {
      return onSnapshot(
        doc(fb.teacherDb, "teachers", uid),
        (snap) => {
          if (!snap.exists()) return cb(null);
          const d = snap.data();
          cb({ active: d.active === true, displayName: String(d.displayName ?? ""), school: String(d.school ?? "") } satisfies TeacherProfile);
        },
        (err) => onError?.(err),
      );
    },
    async updateTeacherProfile(uid, patch) {
      await updateDoc(doc(fb.teacherDb, "teachers", uid), patch);
      if (patch.displayName && fb.teacherAuth.currentUser) {
        await updateProfile(fb.teacherAuth.currentUser, { displayName: patch.displayName });
      }
    },

    /* ---------------------------------------------- Sessions */
    async createSession(teacherId, draft) {
      const db = fb.teacherDb;
      for (let attempt = 0; attempt < 3; attempt++) {
        const code = await findFreeCode(async (c) => (await getDoc(doc(db, "sessionCodes", c))).exists());
        const ref = doc(collection(db, "sessions"));
        const batch = writeBatch(db);
        batch.set(ref, toStore(buildSessionDoc(teacherId, code, draft)) as Record<string, unknown>);
        batch.set(doc(db, "sessionCodes", code), { sessionId: ref.id, teacherId, createdAt: serverTimestamp() });
        try {
          await batch.commit();
          return { id: ref.id, code };
        } catch (err) {
          // Collision improbable (deux sessions au même instant) : on réessaie avec un autre code.
          if (errorCode(err) !== "permission-denied" || attempt === 2) throw err;
        }
      }
      throw new AppError("CODE_EXHAUSTED");
    },
    watchTeacherSessions(teacherId, cb, onError) {
      const q = query(collection(fb.teacherDb, "sessions"), where("teacherId", "==", teacherId), orderBy("createdAt", "desc"));
      return listen(q, (snap) => rows<Session>(snap), cb, onError);
    },
    async updateSession(sessionId, patch) {
      await updateDoc(sessionRef(fb.teacherDb, sessionId), patchToStore(patch));
    },
    async deleteSession(session) {
      const db = fb.teacherDb;
      for (const name of ["questions", "responses", "peerEvaluations", "teacherEvaluations", "results", "participants"]) {
        const snap = await getDocs(sub(db, session.id, name));
        for (let i = 0; i < snap.docs.length; i += 400) {
          const batch = writeBatch(db);
          snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }
      const batch = writeBatch(db);
      batch.delete(doc(db, "sessionCodes", session.code));
      batch.delete(sessionRef(db, session.id));
      await batch.commit();
    },

    watchQuestions(sessionId, cb, onError) {
      return listen(
        query(sub(fb.teacherDb, sessionId, "questions"), orderBy("order", "asc")),
        (snap) => rows<Question>(snap),
        cb,
        onError,
      );
    },
    async saveQuestion(sessionId, question) {
      const { id, ...data } = question;
      const ref = id ? doc(sub(fb.teacherDb, sessionId, "questions"), id) : doc(sub(fb.teacherDb, sessionId, "questions"));
      await setDoc(ref, data);
      return ref.id;
    },
    async deleteQuestion(sessionId, questionId) {
      const batch = writeBatch(fb.teacherDb);
      batch.delete(doc(sub(fb.teacherDb, sessionId, "questions"), questionId));
      await batch.commit();
    },
    async reorderQuestions(sessionId, orderedIds) {
      const batch = writeBatch(fb.teacherDb);
      orderedIds.forEach((id, i) => batch.update(doc(sub(fb.teacherDb, sessionId, "questions"), id), { order: i }));
      await batch.commit();
    },

    watchParticipants(sessionId, cb, onError) {
      return listen(
        query(sub(fb.teacherDb, sessionId, "participants"), orderBy("joinedAt", "asc")),
        (snap) => rows<Participant>(snap),
        cb,
        onError,
      );
    },
    async removeParticipant(sessionId, participantId) {
      const batch = writeBatch(fb.teacherDb);
      batch.delete(doc(sub(fb.teacherDb, sessionId, "participants"), participantId));
      await batch.commit();
    },
    watchResponses(sessionId, cb, onError) {
      return listen(
        sub(fb.teacherDb, sessionId, "responses"),
        (snap) => rows<QuizResponse>(snap),
        cb,
        onError,
      );
    },
    watchPeerEvaluations(sessionId, cb, onError) {
      return listen(
        sub(fb.teacherDb, sessionId, "peerEvaluations"),
        (snap) => rows<Evaluation>(snap),
        cb,
        onError,
      );
    },
    watchTeacherEvaluations(sessionId, cb, onError) {
      return listen(
        sub(fb.teacherDb, sessionId, "teacherEvaluations"),
        (snap) => rows<Evaluation>(snap),
        cb,
        onError,
      );
    },
    async saveTeacherEvaluation(sessionId, presenterId, scores, total) {
      const uid = fb.teacherAuth.currentUser?.uid;
      await setDoc(doc(sub(fb.teacherDb, sessionId, "teacherEvaluations"), presenterId), {
        evaluatorId: uid,
        presenterId,
        scores,
        total,
        createdAt: serverTimestamp(),
      });
    },
    async publishResults(sessionId, rows) {
      const db = fb.teacherDb;
      for (let i = 0; i < rows.length; i += 400) {
        const batch = writeBatch(db);
        rows.slice(i, i + 400).forEach((r) =>
          batch.set(doc(sub(db, sessionId, "results"), r.participantId), { ...r, sessionId, validatedAt: serverTimestamp() }),
        );
        if (i + 400 >= rows.length) batch.update(sessionRef(db, sessionId), { resultsPublished: true, updatedAt: serverTimestamp() });
        await batch.commit();
      }
      if (rows.length === 0) await updateDoc(sessionRef(db, sessionId), { resultsPublished: true, updatedAt: serverTimestamp() });
    },
    watchResults(sessionId, cb, onError) {
      return listen(
        sub(fb.teacherDb, sessionId, "results"),
        (snap) => rows<PublishedResult>(snap),
        cb,
        onError,
      );
    },

    async countTeacherParticipants(teacherId) {
      const snap = await getCountFromServer(query(collectionGroup(fb.teacherDb, "participants"), where("teacherId", "==", teacherId)));
      return snap.data().count;
    },
    watchRecentParticipants(teacherId, max, cb, onError) {
      const q = query(
        collectionGroup(fb.teacherDb, "participants"),
        where("teacherId", "==", teacherId),
        orderBy("joinedAt", "desc"),
        limit(max),
      );
      return listen(q, (snap) => rows<Participant>(snap), cb, onError);
    },

    /* ---------------------------------------------- Partagé */
    watchSession(sessionId, realm, cb, onError) {
      const db = realm === "teacher" ? fb.teacherDb : fb.studentDb;
      return onSnapshot(
        sessionRef(db, sessionId),
        (snap) => cb(snap.exists() ? withId<Session>(snap.id, snap.data({ serverTimestamps: "estimate" })) : null),
        (err) => onError?.(err),
      );
    },

    /* ---------------------------------------------- Étudiant */
    async ensureStudent() {
      await fb.studentAuth.authStateReady();
      if (fb.studentAuth.currentUser) return fb.studentAuth.currentUser.uid;
      const cred = await signInAnonymously(fb.studentAuth);
      return cred.user.uid;
    },
    currentStudentId() {
      return fb.studentAuth.currentUser?.uid ?? null;
    },
    async resolveCode(code) {
      await backend.ensureStudent();
      const snap = await getDoc(doc(fb.studentDb, "sessionCodes", code));
      return snap.exists() ? String(snap.get("sessionId")) : null;
    },
    async joinSession(sessionId, firstName, lastName) {
      const uid = await backend.ensureStudent();
      const sSnap = await getDoc(sessionRef(fb.studentDb, sessionId));
      if (!sSnap.exists()) throw new AppError("INVALID_CODE");
      const session = withId<Session>(sSnap.id, sSnap.data());
      const pRef = doc(sub(fb.studentDb, sessionId, "participants"), uid);
      const existing = await getDoc(pRef);
      if (existing.exists()) return; // reconnexion après actualisation
      if (session.status === "ended") throw new AppError("SESSION_ENDED");
      if (isSessionExpired(session)) throw new AppError("SESSION_EXPIRED");
      const f = firstName.trim();
      const l = lastName.trim();
      await setDoc(pRef, {
        firstName: f,
        lastName: l,
        displayName: `${f} ${l}`,
        teacherId: session.teacherId,
        sessionId,
        joinedAt: serverTimestamp(),
        ready: false,
        completed: false,
        lastSeenAt: serverTimestamp(),
      });
      void calibrate(fb.studentDb, pRef, "lastSeenAt");
    },
    watchMyParticipant(sessionId, cb, onError) {
      const uid = fb.studentAuth.currentUser?.uid;
      if (!uid) {
        cb(null);
        return () => {};
      }
      return onSnapshot(
        doc(sub(fb.studentDb, sessionId, "participants"), uid),
        (snap) => cb(snap.exists() ? withId<Participant>(snap.id, snap.data({ serverTimestamps: "estimate" })) : null),
        (err) => onError?.(err),
      );
    },
    async updateMyParticipant(sessionId, patch) {
      const uid = await backend.ensureStudent();
      await updateDoc(doc(sub(fb.studentDb, sessionId, "participants"), uid), patch);
    },
    async heartbeat(sessionId) {
      const uid = fb.studentAuth.currentUser?.uid;
      if (!uid) return;
      await calibrate(fb.studentDb, doc(sub(fb.studentDb, sessionId, "participants"), uid), "lastSeenAt");
    },
    async submitAnswer(sessionId, questionId, choiceIndex) {
      const uid = await backend.ensureStudent();
      const ref = doc(sub(fb.studentDb, sessionId, "responses"), responseId(uid, questionId));
      try {
        await setDoc(ref, { participantId: uid, questionId, choiceIndex, answeredAt: serverTimestamp() });
      } catch (err) {
        if (errorCode(err) !== "permission-denied") throw err;
        const existing = await getDoc(ref).catch(() => null);
        if (existing?.exists()) throw new AppError("ALREADY_ANSWERED");
        const s = await getDoc(sessionRef(fb.studentDb, sessionId));
        const session = s.exists() ? withId<Session>(s.id, s.data()) : null;
        if (session?.status === "ended") throw new AppError("SESSION_ENDED");
        if (session?.quiz && (session.quiz.phase !== "question" || remainingMs(session.quiz.timer, backend.serverNow()) <= 0)) {
          throw new AppError("TIME_UP");
        }
        throw err;
      }
    },
    watchMyResponses(sessionId, cb, onError) {
      const uid = fb.studentAuth.currentUser?.uid;
      if (!uid) {
        cb([]);
        return () => {};
      }
      return listen(
        query(sub(fb.studentDb, sessionId, "responses"), where("participantId", "==", uid)),
        (snap) => rows<QuizResponse>(snap),
        cb,
        onError,
      );
    },
    async submitPeerEvaluation(sessionId, presenterId, scores, total) {
      const uid = await backend.ensureStudent();
      if (uid === presenterId) throw new AppError("SELF_EVALUATION");
      const ref = doc(sub(fb.studentDb, sessionId, "peerEvaluations"), `${uid}_${presenterId}`);
      try {
        await setDoc(ref, { evaluatorId: uid, presenterId, scores, total, createdAt: serverTimestamp() });
      } catch (err) {
        if (errorCode(err) !== "permission-denied") throw err;
        const existing = await getDoc(ref).catch(() => null);
        if (existing?.exists()) throw new AppError("ALREADY_EVALUATED");
        throw err;
      }
    },
    watchMyPeerEvaluations(sessionId, cb, onError) {
      const uid = fb.studentAuth.currentUser?.uid;
      if (!uid) {
        cb([]);
        return () => {};
      }
      return listen(
        query(sub(fb.studentDb, sessionId, "peerEvaluations"), where("evaluatorId", "==", uid)),
        (snap) => rows<Evaluation>(snap),
        cb,
        onError,
      );
    },
    watchMyResult(sessionId, cb, onError) {
      const uid = fb.studentAuth.currentUser?.uid;
      if (!uid) {
        cb(null);
        return () => {};
      }
      return onSnapshot(
        doc(sub(fb.studentDb, sessionId, "results"), uid),
        (snap) => cb(snap.exists() ? withId<PublishedResult>(snap.id, snap.data({ serverTimestamps: "estimate" })) : null),
        (err) => onError?.(err),
      );
    },
  };

  return backend;
}
