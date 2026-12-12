import { expect, test } from "@playwright/test";
import { createSession, fillEvaluation, joinAsStudent, registerTeacher, snap } from "./helpers";

test("présentations : ordre aléatoire, minuteur, notation combinée 70/30", async ({ page, context }, info) => {
  await registerTeacher(page);
  const code = await createSession(
    page,
    {
      type: "presentation",
      title: "Exposés — énergies renouvelables",
      configureGeneral: async () => {
        await page.getByLabel("Temps de présentation (min)").fill("3");
        await page.getByLabel("Préparation (min)").fill("0");
        await page.getByLabel("Questions-réponses (min)").fill("1");
        await page.getByRole("radio", { name: "Aléatoire (tirage au sort)" }).click();
      },
      configureGrading: async () => {
        await expect(page.getByRole("radio", { name: /Combinée/ })).toHaveAttribute("aria-checked", "true");
        await expect(page.getByTestId("teacher-weight")).toContainText("50");
        await page.getByRole("button", { name: "70 / 30" }).click();
        await expect(page.getByTestId("teacher-weight")).toContainText("70");
        await expect(page.getByTestId("student-weight")).toContainText("30");
      },
    },
    info,
  );
  await page.getByRole("link", { name: "Ouvrir la salle" }).click();

  const a = await joinAsStudent(context, code, "Lina", "Mansouri");
  const b = await joinAsStudent(context, code, "Yassine", "Tazi");
  await expect(page.getByRole("list", { name: "Participants" }).getByRole("listitem")).toHaveCount(2);

  // Ordre aléatoire : validation impossible avant le tirage
  await expect(page.getByTestId("lock-order")).toBeDisabled();
  await page.getByTestId("draw-order").click();
  await snap(page, info, "presentation-order");
  await page.getByTestId("lock-order").click();
  await expect(a.getByTestId("student-order")).toBeVisible();
  await page.getByTestId("start-presentations").click();

  const firstName = (await page.getByTestId("current-presenter").innerText()).trim();
  const [presenter, audience] = firstName.startsWith("Lina") ? [a, b] : [b, a];
  const secondName = firstName.startsWith("Lina") ? "Yassine Tazi" : "Lina Mansouri";

  // Le présentateur ne peut pas s'évaluer
  await expect(presenter.getByRole("heading", { name: "C'est à vous !" })).toBeVisible();
  await expect(presenter.getByTestId("no-pending-eval")).toContainText("propre présentation");
  await snap(presenter, info, "student-presenting");
  await snap(page, info, "presentation-stage");

  // Pause visible côté étudiant
  await page.getByTestId("pause").click();
  await expect(audience.getByText("L'enseignant a mis la session en pause.")).toBeVisible();
  await page.getByTestId("resume").click();

  // Le public évalue (0 partout) ; l'enseignant donne la note maximale
  await fillEvaluation(audience, () => 0);
  await snap(audience, info, "student-evaluation");
  await audience.getByTestId("submit-evaluation").click();
  await expect(audience.getByTestId("no-pending-eval")).toContainText("Merci");
  await fillEvaluation(page, (_i, max) => max);
  await page.getByTestId("submit-evaluation").click();
  await expect(page.getByText(`Note enregistrée pour ${firstName}.`)).toBeVisible();

  // Étudiant suivant : évaluation maximale des deux côtés
  await page.getByTestId("next-presenter").click();
  await expect(page.getByTestId("current-presenter")).toHaveText(secondName);
  await fillEvaluation(presenter, (_i, max) => max);
  await presenter.getByTestId("submit-evaluation").click();
  await expect(presenter.getByTestId("no-pending-eval")).toContainText("Merci");
  await fillEvaluation(page, (_i, max) => max);
  await page.getByTestId("submit-evaluation").click();
  await expect(page.getByText(`Note enregistrée pour ${secondName}.`)).toBeVisible();

  // Fin
  await page.getByTestId("next-presenter").click();
  await page.getByRole("button", { name: "Terminer la session" }).first().click();
  await page.getByTestId("confirm-end").click();

  // 0,7 × 20 + 0,3 × 0 = 14 ; 0,7 × 20 + 0,3 × 20 = 20
  await expect(page.getByTestId(`final-${firstName}`)).toHaveValue("14");
  await expect(page.getByTestId(`final-${secondName}`)).toHaveValue("20");
  await expect(page.getByTestId("results-table")).toContainText("70 % / 30 %");
  await snap(page, info, "presentation-results");

  // Ajustement par l'enseignant puis publication
  await page.getByTestId(`final-${firstName}`).fill("15");
  await expect(page.getByText("ajustée")).toBeVisible();
  await page.getByTestId("publish").click();
  await page.getByTestId("confirm-publish").click();
  await expect(presenter.getByTestId("my-grade")).toContainText("15");
  await expect(audience.getByTestId("my-grade")).toContainText("20");
});
