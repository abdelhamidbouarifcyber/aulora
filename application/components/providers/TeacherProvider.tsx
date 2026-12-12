"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { TeacherProfile, TeacherUser } from "@/lib/types";
import { useBackend } from "./BackendProvider";

interface TeacherState {
  loading: boolean;
  user: TeacherUser | null;
  profile: TeacherProfile | null;
  profileError: boolean;
}

const TeacherContext = createContext<TeacherState>({ loading: true, user: null, profile: null, profileError: false });

export function TeacherProvider({ children }: { children: ReactNode }) {
  const backend = useBackend();
  const [state, setState] = useState<TeacherState>({ loading: true, user: null, profile: null, profileError: false });

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    const unsub = backend.onTeacherAuth((user) => {
      unsubProfile?.();
      unsubProfile = null;
      if (!user) {
        setState({ loading: false, user: null, profile: null, profileError: false });
        return;
      }
      setState((s) => ({ ...s, loading: true, user }));
      unsubProfile = backend.watchTeacherProfile(
        user.uid,
        (profile) => setState({ loading: false, user, profile, profileError: false }),
        () => setState({ loading: false, user, profile: null, profileError: true }),
      );
    });
    return () => {
      unsub();
      unsubProfile?.();
    };
  }, [backend]);

  return <TeacherContext.Provider value={state}>{children}</TeacherContext.Provider>;
}

export function useTeacher(): TeacherState {
  return useContext(TeacherContext);
}

/** Utilisateur enseignant actif (à utiliser dans l'espace protégé). */
export function useActiveTeacher(): { user: TeacherUser; profile: TeacherProfile } {
  const s = useContext(TeacherContext);
  if (!s.user || !s.profile) throw new Error("Enseignant non connecté.");
  return { user: s.user, profile: s.profile };
}
