import { validateCriteria, validateWeights } from "./grading";
import type { ActivityType, Criterion, GradingMethod } from "./types";

export interface SessionDraft {
  type: ActivityType;
  title: string;
  description: string;
  className: string;
  date: string;
  durationMinutes: number;
  // Quiz
  showCorrectionToStudents: boolean;
  // Présentation
  presentationMinutes: number;
  preparationMinutes: number;
  questionsMinutes: number;
  orderMode: "manual" | "random";
  // Notation
  method: GradingMethod;
  teacherWeight: number;
  studentWeight: number;
  scaleMax: number;
  criteria: Criterion[];
}

export type DraftErrors = Partial<Record<keyof SessionDraft | "weights", string>>;

export const SCALE_OPTIONS = [10, 20, 100];

export function validateName(value: string, label: string): string | null {
  const v = value.trim();
  if (!v) return `Indiquez votre ${label}.`;
  if (v.length > 40) return `Votre ${label} ne doit pas dépasser 40 caractères.`;
  if (!/^[\p{L}\p{M}' .-]+$/u.test(v)) return `Votre ${label} ne peut contenir que des lettres, espaces, apostrophes ou tirets.`;
  return null;
}

/** Valide l'étape « Paramètres généraux ». */
export function validateGeneral(d: SessionDraft): DraftErrors {
  const e: DraftErrors = {};
  const title = d.title.trim();
  if (!title) e.title = "Donnez un titre à la session.";
  else if (title.length > 80) e.title = "Le titre ne doit pas dépasser 80 caractères.";
  if (d.description.length > 400) e.description = "La description ne doit pas dépasser 400 caractères.";
  if (d.className.trim().length > 40) e.className = "Le nom de la classe ne doit pas dépasser 40 caractères.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || Number.isNaN(Date.parse(d.date))) e.date = "Choisissez une date valide.";
  if (!Number.isInteger(d.durationMinutes) || d.durationMinutes < 5 || d.durationMinutes > 480) {
    e.durationMinutes = "La durée doit être comprise entre 5 et 480 minutes.";
  }
  if (d.type === "presentation") {
    if (!isValidMinutes(d.presentationMinutes, 0.5, 60)) e.presentationMinutes = "Temps de présentation : entre 0,5 et 60 minutes.";
    if (!isValidMinutes(d.preparationMinutes, 0, 30)) e.preparationMinutes = "Temps de préparation : entre 0 et 30 minutes.";
    if (!isValidMinutes(d.questionsMinutes, 0, 30)) e.questionsMinutes = "Temps de questions : entre 0 et 30 minutes.";
  }
  return e;
}

/** Valide l'étape « Notation ». */
export function validateGrading(d: SessionDraft): DraftErrors {
  const e: DraftErrors = {};
  if (!SCALE_OPTIONS.includes(d.scaleMax)) e.scaleMax = "Choisissez une échelle de notation.";
  if (d.type === "presentation") {
    if (d.method === "combined") {
      const w = validateWeights(d.teacherWeight, d.studentWeight);
      if (w) e.weights = w;
    }
    const c = validateCriteria(d.criteria);
    if (c) e.criteria = c;
  }
  return e;
}

function isValidMinutes(n: number, min: number, max: number): boolean {
  return Number.isFinite(n) && n >= min && n <= max && Math.round(n * 60) === n * 60;
}

export function hasErrors(e: DraftErrors): boolean {
  return Object.values(e).some(Boolean);
}

export function todayISO(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function defaultDraft(type: ActivityType, criteria: Criterion[]): SessionDraft {
  return {
    type,
    title: "",
    description: "",
    className: "",
    date: todayISO(),
    durationMinutes: type === "quiz" ? 30 : 60,
    showCorrectionToStudents: true,
    presentationMinutes: 5,
    preparationMinutes: 0,
    questionsMinutes: 2,
    orderMode: "manual",
    method: type === "quiz" ? "teacher" : "combined",
    teacherWeight: 50,
    studentWeight: 50,
    scaleMax: 20,
    criteria: criteria.map((c) => ({ ...c })),
  };
}
