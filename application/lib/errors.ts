/** Messages d'erreur en français simple, à partir des codes Firebase ou des codes internes. */
const MESSAGES: Record<string, string> = {
  // Authentification
  "auth/invalid-email": "L'adresse e-mail n'est pas valide.",
  "auth/missing-email": "Indiquez votre adresse e-mail.",
  "auth/missing-password": "Indiquez votre mot de passe.",
  "auth/invalid-credential": "E-mail ou mot de passe incorrect.",
  "auth/wrong-password": "E-mail ou mot de passe incorrect.",
  "auth/user-not-found": "E-mail ou mot de passe incorrect.",
  "auth/user-disabled": "Ce compte a été désactivé.",
  "auth/email-already-in-use": "Un compte existe déjà avec cette adresse e-mail.",
  "auth/weak-password": "Le mot de passe doit contenir au moins 8 caractères.",
  "auth/too-many-requests": "Trop de tentatives. Patientez quelques minutes puis réessayez.",
  "auth/network-request-failed": "Pas de connexion Internet. Vérifiez votre réseau puis réessayez.",
  "auth/operation-not-allowed": "Cette méthode de connexion n'est pas activée dans Firebase. Consultez le guide, chapitre 3.",
  "auth/admin-restricted-operation": "La connexion invité n'est pas activée dans Firebase (Authentification anonyme). Consultez le guide, chapitre 3.",
  "auth/invalid-api-key": "La clé Firebase est invalide. Vérifiez le fichier .env.local (guide, chapitre 4).",
  "auth/configuration-not-found": "Firebase Authentication n'est pas configuré. Consultez le guide, chapitre 3.",
  // Firestore
  "permission-denied": "Action refusée : vous n'avez pas l'autorisation nécessaire.",
  unavailable: "Le serveur est momentanément inaccessible. Vos changements seront envoyés dès le retour de la connexion.",
  "not-found": "Élément introuvable.",
  "already-exists": "Cet élément existe déjà.",
  "failed-precondition": "Configuration incomplète (index Firestore manquant ?). Consultez le guide, chapitre 12.",
  "resource-exhausted": "Limite d'utilisation Firebase atteinte. Réessayez plus tard.",
  "deadline-exceeded": "Le serveur met trop de temps à répondre. Réessayez.",
  // Codes internes
  INVALID_CODE: "Ce code ne correspond à aucune session. Vérifiez les 6 chiffres.",
  SESSION_ENDED: "Cette session est terminée.",
  SESSION_EXPIRED: "Cette session a expiré.",
  SESSION_CLOSED: "Cette session n'accepte plus de participants.",
  ALREADY_ANSWERED: "Vous avez déjà répondu à cette question.",
  ALREADY_EVALUATED: "Vous avez déjà évalué cette présentation.",
  SELF_EVALUATION: "Vous ne pouvez pas évaluer votre propre présentation.",
  TIME_UP: "Le temps est écoulé pour cette question.",
  NOT_TEACHER: "Ce compte n'est pas encore activé comme compte enseignant.",
  CODE_EXHAUSTED: "Impossible de générer un code libre. Réessayez.",
  FIREBASE_NOT_CONFIGURED: "Firebase n'est pas configuré. Remplissez le fichier .env.local (guide, chapitre 4).",
};

export function errorCode(err: unknown): string {
  if (typeof err === "string") return err;
  if (err && typeof err === "object") {
    const anyErr = err as { code?: unknown; message?: unknown };
    if (typeof anyErr.code === "string") return anyErr.code.replace(/^firestore\//, "");
    if (typeof anyErr.message === "string" && MESSAGES[anyErr.message]) return anyErr.message;
  }
  return "unknown";
}

export function friendlyError(err: unknown, fallback = "Une erreur est survenue. Réessayez."): string {
  return MESSAGES[errorCode(err)] ?? fallback;
}

export class AppError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}
