/**
 * Configuration Firebase lue depuis les variables d'environnement publiques.
 * Ces valeurs identifient votre projet ; elles ne sont pas secrètes. La sécurité repose sur
 * Firebase Authentication et sur les règles Firestore (dossier /firebase à la racine du projet).
 */
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId);
}

export type BackendMode = "firebase" | "demo" | "unconfigured";

export const DEMO_FLAG_KEY = "aulora.demo.enabled";

/** Choix du stockage : variable NEXT_PUBLIC_AULORA_BACKEND, sinon Firebase s'il est configuré. */
export function resolveBackendMode(): BackendMode {
  const forced = process.env.NEXT_PUBLIC_AULORA_BACKEND;
  if (forced === "demo") return "demo";
  if (isFirebaseConfigured()) return "firebase";
  if (typeof window !== "undefined") {
    try {
      if (window.localStorage.getItem(DEMO_FLAG_KEY) === "1") return "demo";
    } catch {
      /* stockage indisponible */
    }
  }
  return "unconfigured";
}
