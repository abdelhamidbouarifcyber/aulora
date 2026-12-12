import { expect, test } from "@playwright/test";
import { createSession, expectNoHorizontalScroll, joinAsStudent, registerTeacher, snap } from "./helpers";

test("quiz complet : création, questions, réponses, correction, notes publiées", async ({ page, context }, info) => {
  await registerTeacher(page);
  const code = await createSession(page, { type: "quiz", title: "Révision — fractions" }, info);
  await page.getByRole("link", { name: "Ajouter les questions" }).click();
  await expect(page.getByText("Aucune question")).toBeVisible();

  // Question QCM (2 points)
  await page.getByRole("button", { name: "Question QCM" }).click();
  await page.getByLabel("Intitulé").fill("Combien font 1/2 + 1/4 ?");
  await page.getByLabel("Réponse 1", { exact: true }).fill("2/6");
  await page.getByLabel("Réponse 2", { exact: true }).fill("3/4");
  await page.getByRole("button", { name: "Ajouter une réponse" }).click();
  await page.getByLabel("Réponse 3", { exact: true }).fill("1/8");
  await page.getByLabel("Bonne réponse : 3/4").locator("..").click();
  await expect(page.getByLabel("Bonne réponse : 3/4")).toBeChecked();
  await page.getByLabel("Points").fill("2");
  await snap(page, info, "question-editor");
  await page.getByRole("button", { name: "Ajouter la question" }).click();
  await expect(page.getByTestId("question-row")).toHaveCount(1);

  // Validation : intitulé vide refusé
  await page.getByRole("button", { name: "Vrai / Faux" }).click();
  await page.getByRole("button", { name: "Ajouter la question" }).click();
  await expect(page.getByText("Écrivez l'intitulé de la question.")).toBeVisible();
  await page.getByLabel("Intitulé").fill("0,5 est égal à 1/2.");
  await page.getByRole("button", { name: "Ajouter la question" }).click();
  await expect(page.getByTestId("question-row")).toHaveCount(2);

  // Réordonner puis remettre dans l'ordre
  await page.getByRole("button", { name: "Descendre" }).first().click();
  await expect(page.getByTestId("question-row").first()).toContainText("0,5 est égal à 1/2.");
  await page.getByRole("button", { name: "Monter" }).nth(1).click();
  await expect(page.getByTestId("question-row").first()).toContainText("Combien font");

  // Aperçu
  await page.getByRole("button", { name: "Aperçu" }).first().click();
  await expect(page.getByRole("dialog")).toContainText("Aperçu côté étudiant");
  await snap(page, info, "question-preview");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await snap(page, info, "questions-list");

  // Salle : un étudiant rejoint
  await page.getByRole("radio", { name: "Salle et direct" }).click();
  const student = await joinAsStudent(context, code, "Sara", "Benali", info);
  await expect(student.getByRole("heading", { name: "Vous êtes dans la salle" })).toBeVisible();
  await student.getByTestId("ready-toggle").click();
  await expect(student.getByTestId("ready-toggle")).toContainText("Prêt");
  await snap(student, info, "student-waiting");
  await expect(page.getByTestId("participant-list")).toContainText("Sara Benali");
  await expect(page.getByTestId("participant-list")).toContainText("Prêt");
  await snap(page, info, "quiz-lobby");

  // Question 1 : bonne réponse
  await page.getByTestId("start-quiz").click();
  await expect(page.getByTestId("live-question")).toHaveText("Combien font 1/2 + 1/4 ?");
  await expect(student.getByRole("heading", { name: "Combien font 1/2 + 1/4 ?" })).toBeVisible();
  await expect(student.getByRole("button", { name: "Valider ma réponse" })).toBeDisabled();
  await student.getByTestId("choice-1").click();
  await snap(student, info, "student-question");
  await student.getByTestId("submit-answer").click();
  await expect(student.getByTestId("answer-sent")).toBeVisible();
  // Pas de seconde réponse possible
  await expect(student.getByTestId("submit-answer")).toHaveCount(0);
  await expect(student.getByTestId("choice-0")).toBeDisabled();
  await expect(page.getByTestId("answered-count")).toHaveText("1");
  await snap(page, info, "quiz-live");

  // Correction affichée aux étudiants
  await page.getByTestId("reveal").click();
  await expect(student.getByText("Bonne réponse !")).toBeVisible();
  await snap(student, info, "student-correct");

  // Pause / reprise sur la question 2
  await page.getByTestId("next-question").click();
  await expect(student.getByRole("heading", { name: "0,5 est égal à 1/2." })).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(student.getByText("L'enseignant a mis la session en pause.")).toBeVisible();
  await expect(student.getByTestId("choice-0")).toBeDisabled();
  await page.getByRole("button", { name: "Reprendre" }).click();
  await expect(student.getByTestId("choice-0")).toBeEnabled();

  // Question 2 : mauvaise réponse
  await student.getByTestId("choice-1").click();
  await student.getByTestId("submit-answer").click();
  await expect(student.getByTestId("answer-sent")).toBeVisible();
  await page.getByTestId("reveal").click();
  await expect(student.getByText("Pas cette fois")).toBeVisible();

  // Fin et résultats : 2 points sur 3 → 13,33 / 20
  await page.getByTestId("end-quiz").click();
  await page.getByTestId("confirm-end").click();
  const table = page.getByTestId("results-table");
  await expect(table).toContainText("Sara Benali");
  await expect(table).toContainText("2 / 3");
  await expect(page.getByTestId("final-Sara Benali")).toHaveValue("13.33");
  await expect(student.getByText("Session terminée")).toBeVisible();
  await expectNoHorizontalScroll(page);
  await snap(page, info, "quiz-results");

  // Export CSV
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-csv").click()]);
  expect(download.suggestedFilename()).toMatch(/^aulora-revision-fractions-.*\.csv$/);

  // Export PDF
  const [pdf] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-pdf").click()]);
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
  if (process.env.AULORA_SNAPS) await pdf.saveAs(`${process.env.AULORA_SNAPS}/${info.project.name}-export.pdf`);

  // Publication : l'étudiant voit sa note
  await page.getByTestId("publish").click();
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByText("Publiées", { exact: false }).first()).toBeVisible();
  await expect(student.getByTestId("my-grade")).toContainText("13,33");
  await snap(student, info, "student-grade");

  // Le tableau de bord reflète la session terminée
  await page.goto("/enseignant");
  await expect(page.getByTestId("stat-2")).toHaveText("1");
  await expect(page.getByTestId("stat-1")).toHaveText("1");
  await snap(page, info, "dashboard");
});

test("une actualisation de la page étudiant garde sa place et sa réponse", async ({ page, context }) => {
  await registerTeacher(page);
  const code = await createSession(page, { type: "quiz", title: "Actualisation" });
  await page.getByRole("link", { name: "Ajouter les questions" }).click();
  await page.getByRole("button", { name: "Vrai / Faux" }).click();
  await page.getByLabel("Intitulé").fill("La Terre tourne autour du Soleil.");
  await page.getByRole("button", { name: "Ajouter la question" }).click();
  await page.getByRole("radio", { name: "Salle et direct" }).click();
  const student = await joinAsStudent(context, code, "Omar", "Kabbaj");
  await page.getByTestId("start-quiz").click();
  await student.getByTestId("choice-0").click();
  await student.getByTestId("submit-answer").click();
  await expect(student.getByTestId("answer-sent")).toBeVisible();
  await student.reload();
  await expect(student.getByTestId("student-name")).toHaveText("Omar Kabbaj");
  await expect(student.getByTestId("answer-sent")).toBeVisible();
  await expect(page.getByTestId("participant-list").getByText("Omar Kabbaj")).toHaveCount(1);
});
