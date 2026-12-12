"use client";

import { downloadBlob, slugify, toCSV } from "@/lib/csv";
import { ACTIVITY_LABEL, METHOD_LABEL, formatDate, formatNumber } from "@/lib/format";
import type { ResultRow, Session } from "@/lib/types";

const STATUS: Record<ResultRow["status"], string> = { complet: "Complet", partiel: "Partiel", absent: "Sans note" };

export function resultColumns(session: Session): { header: string; value: (r: ResultRow) => string | number | null }[] {
  const base = [{ header: "Étudiant", value: (r: ResultRow) => r.displayName }];
  const tail = [
    { header: `Note finale (/${session.grading.scaleMax})`, value: (r: ResultRow) => r.finalGrade },
    { header: "Statut", value: (r: ResultRow) => STATUS[r.status] + (r.adjusted ? " (ajustée)" : "") },
  ];
  if (session.type === "quiz") {
    return [
      ...base,
      { header: "Bonnes réponses", value: (r) => (r.correctCount == null ? null : `${r.correctCount}`) },
      { header: "Réponses données", value: (r) => r.answeredCount ?? null },
      { header: "Points", value: (r) => (r.quizPoints == null ? null : `${formatNumber(r.quizPoints)} / ${r.quizMaxPoints}`) },
      ...tail,
    ];
  }
  const cols: { header: string; value: (r: ResultRow) => string | number | null }[] = [...base];
  if (session.grading.method !== "students") cols.push({ header: `Note enseignant (/${session.grading.scaleMax})`, value: (r) => r.teacherGrade ?? null });
  if (session.grading.method !== "teacher") {
    cols.push({ header: `Note étudiants (/${session.grading.scaleMax})`, value: (r) => r.studentGrade ?? null });
    cols.push({ header: "Évaluations reçues", value: (r) => r.peerCount ?? 0 });
  }
  if (session.grading.method === "combined") cols.push({ header: "Pondération", value: () => `${session.grading.teacherWeight} % / ${session.grading.studentWeight} %` });
  return [...cols, ...tail];
}

export function exportCSV(session: Session, rows: ResultRow[]) {
  const cols = resultColumns(session);
  const csv = toCSV(
    cols.map((c) => c.header),
    rows.map((r) => cols.map((c) => c.value(r))),
  );
  downloadBlob(csv, `aulora-${slugify(session.title)}-${session.date}.csv`, "text/csv;charset=utf-8");
}

async function logoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch("/brand/logo-mark-dark.png");
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** PDF aux couleurs d'Aulora : logo, titre, date, méthode de notation, tableau des résultats. */
export async function exportPDF(session: Session, rows: ResultRow[]) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const logo = await logoDataUrl();

  // Bandeau
  doc.setFillColor(34, 61, 77);
  doc.rect(0, 0, pageW, 30, "F");
  if (logo) doc.addImage(logo, "PNG", 14, 6, 18, 18);
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Aulora", logo ? 36 : 14, 17.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Résultats de session", logo ? 36 : 14, 23);
  doc.setFillColor(255, 127, 45);
  doc.rect(0, 30, pageW, 1.6, "F");

  // Titre et informations
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  const titleLines = doc.splitTextToSize(session.title, pageW - 28);
  doc.text(titleLines, 14, 44);
  let y = 44 + titleLines.length * 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(34, 61, 77);
  const info = [
    `${ACTIVITY_LABEL[session.type]}${session.className ? ` — ${session.className}` : ""}`,
    `Date : ${formatDate(session.date)}`,
    session.type === "quiz"
      ? `Notation : correction automatique, sur ${session.grading.scaleMax}`
      : `Notation : ${METHOD_LABEL[session.grading.method]}${session.grading.method === "combined" ? ` (${session.grading.teacherWeight} % enseignant, ${session.grading.studentWeight} % étudiants)` : ""}, sur ${session.grading.scaleMax}`,
    `Code de session : ${session.code}`,
  ];
  info.forEach((line) => {
    doc.text(line, 14, y);
    y += 5.5;
  });

  const graded = rows.filter((r) => r.finalGrade != null);
  if (graded.length) {
    const avg = graded.reduce((a, r) => a + (r.finalGrade as number), 0) / graded.length;
    doc.setFont("helvetica", "bold");
    doc.text(`Moyenne de la classe : ${formatNumber(Math.round(avg * 100) / 100)} / ${session.grading.scaleMax}   •   Participants notés : ${graded.length} / ${rows.length}`, 14, y + 2);
    y += 8;
  }

  const cols = resultColumns(session);
  autoTable(doc, {
    startY: y + 2,
    head: [cols.map((c) => c.header)],
    body: rows.map((r) => cols.map((c) => {
      const v = c.value(r);
      return v == null ? "—" : typeof v === "number" ? formatNumber(v) : v;
    })),
    styles: { font: "helvetica", fontSize: 9, cellPadding: 2.4, textColor: [0, 0, 0], lineColor: [214, 218, 225], lineWidth: 0.1 },
    headStyles: { fillColor: [235, 236, 240], textColor: [34, 61, 77], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 249, 251] },
    margin: { left: 14, right: 14 },
    didDrawPage: () => {
      const pageH = doc.internal.pageSize.getHeight();
      doc.setFontSize(8);
      doc.setTextColor(86, 101, 111);
      doc.text(`Généré avec Aulora le ${new Date().toLocaleDateString("fr-FR")}`, 14, pageH - 8);
      doc.text(`Page ${doc.getNumberOfPages()}`, pageW - 14, pageH - 8, { align: "right" });
    },
  });

  doc.save(`aulora-${slugify(session.title)}-${session.date}.pdf`);
}
