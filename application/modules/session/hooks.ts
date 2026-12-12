"use client";

import { useEffect, useState } from "react";
import { useBackend } from "@/components/providers/BackendProvider";
import { useActiveTeacher } from "@/components/providers/TeacherProvider";
import { useLive } from "@/lib/hooks";
import type { Evaluation, Participant, PublishedResult, Question, QuizResponse, Session } from "@/lib/types";

export function useTeacherSessions() {
  const backend = useBackend();
  const { user } = useActiveTeacher();
  return useLive<Session[]>((cb, err) => backend.watchTeacherSessions(user.uid, cb, err), `sessions:${user.uid}`);
}

export function useTeacherSession(sessionId: string) {
  const backend = useBackend();
  return useLive<Session | null>((cb, err) => backend.watchSession(sessionId, "teacher", cb, err), `watchSession:${sessionId}`);
}

export function useQuestions(sessionId: string, enabled = true) {
  const backend = useBackend();
  return useLive<Question[]>(enabled ? (cb, err) => backend.watchQuestions(sessionId, cb, err) : null, `watchQuestions:${sessionId}:${enabled}`);
}

export function useParticipants(sessionId: string) {
  const backend = useBackend();
  return useLive<Participant[]>((cb, err) => backend.watchParticipants(sessionId, cb, err), `watchParticipants:${sessionId}`);
}

export function useResponses(sessionId: string, enabled = true) {
  const backend = useBackend();
  return useLive<QuizResponse[]>(enabled ? (cb, err) => backend.watchResponses(sessionId, cb, err) : null, `watchResponses:${sessionId}:${enabled}`);
}

export function usePeerEvaluations(sessionId: string, enabled = true) {
  const backend = useBackend();
  return useLive<Evaluation[]>(enabled ? (cb, err) => backend.watchPeerEvaluations(sessionId, cb, err) : null, `watchPeerEvaluations:${sessionId}:${enabled}`);
}

export function useTeacherEvaluations(sessionId: string, enabled = true) {
  const backend = useBackend();
  return useLive<Evaluation[]>(enabled ? (cb, err) => backend.watchTeacherEvaluations(sessionId, cb, err) : null, `watchTeacherEvaluations:${sessionId}:${enabled}`);
}

export function usePublishedResults(sessionId: string) {
  const backend = useBackend();
  return useLive<PublishedResult[]>((cb, err) => backend.watchResults(sessionId, cb, err), `watchResults:${sessionId}`);
}

/** Résultats publiés de plusieurs sessions (pour les graphiques du tableau de bord). */
export function useResultsForSessions(sessionIds: string[]) {
  const backend = useBackend();
  const [map, setMap] = useState<Record<string, PublishedResult[]>>({});
  const key = sessionIds.join(",");
  useEffect(() => {
    const unsubs = sessionIds.map((id) => backend.watchResults(id, (rows) => setMap((m) => ({ ...m, [id]: rows })), () => {}));
    return () => unsubs.forEach((u) => u());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend, key]);
  return map;
}
