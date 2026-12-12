"use client";

import { resolveBackendMode, type BackendMode } from "@/firebase/config";
import { AppError } from "@/lib/errors";
import type { Backend } from "./types";

let instance: Backend | null = null;

export function backendMode(): BackendMode {
  return resolveBackendMode();
}

/** Renvoie le service de données (créé une seule fois, uniquement dans le navigateur). */
export async function getBackend(): Promise<Backend> {
  if (instance) return instance;
  if (typeof window === "undefined") throw new Error("Le service de données n'est disponible que dans le navigateur.");
  const mode = resolveBackendMode();
  if (mode === "unconfigured") throw new AppError("FIREBASE_NOT_CONFIGURED");
  if (mode === "demo") {
    const { createDemoBackend } = await import("./demo");
    instance = createDemoBackend();
  } else {
    const { createFirebaseBackend } = await import("./firebase");
    instance = createFirebaseBackend();
  }
  return instance;
}

export type { Backend } from "./types";
