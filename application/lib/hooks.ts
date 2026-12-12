"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/** Heure (fournie par `getNow`) rafraîchie à intervalle régulier — pour les minuteurs. */
export function useNow(getNow: () => number, intervalMs = 250, active = true): number {
  const [now, setNow] = useState(() => getNow());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(getNow()), intervalMs);
    return () => clearInterval(id);
  }, [getNow, intervalMs, active]);
  return active ? now : getNow();
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** État de la connexion réseau. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

/**
 * Abonnement temps réel générique.
 * `subscribe` reçoit les fonctions de rappel et renvoie la fonction de désabonnement.
 * `key` identifie l'abonnement : quand il change, on se réabonne (et `loading` repasse à vrai).
 */
export function useLive<T>(
  subscribe: ((cb: (v: T) => void, onError: (e: unknown) => void) => () => void) | null,
  key: string,
): { data: T | undefined; error: unknown; loading: boolean } {
  const [state, setState] = useState<{ key: string; data: T | undefined; error: unknown }>({ key: "", data: undefined, error: null });
  const enabled = subscribe != null;
  useEffect(() => {
    if (!subscribe) return;
    return subscribe(
      (data) => setState({ key, data, error: null }),
      (error) => setState((s) => ({ key, data: s.key === key ? s.data : undefined, error })),
    );
    // L'abonnement ne dépend que de la clé.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);
  if (!enabled) return { data: undefined, error: null, loading: false };
  if (state.key !== key) return { data: undefined, error: null, loading: true };
  return { data: state.data, error: state.error, loading: false };
}
