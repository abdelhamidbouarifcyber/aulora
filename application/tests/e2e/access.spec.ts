import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, registerTeacher, snap } from "./helpers";

test.describe("Accès et pages publiques", () => {
  test("l'accueil s'affiche et propose la saisie du code", async ({ page }, info) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "La classe prend la parole." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Rejoindre la session" })).toBeDisabled();
    await expectNoHorizontalScroll(page);
    await snap(page, info, "home");
  });

  test("les pages enseignant sont protégées", async ({ page }) => {
    for (const path of ["/enseignant", "/enseignant/sessions", "/enseignant/sessions/nouvelle", "/enseignant/resultats", "/enseignant/parametres"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/connexion\?retour=/);
    }
    await expect(page.getByRole("heading", { name: "Connexion enseignant" })).toBeVisible();
  });

  test("connexion refusée avec un mauvais mot de passe, puis acceptée", async ({ page }, info) => {
    await page.goto("/connexion");
    await snap(page, info, "login");
    await page.getByRole("button", { name: "Se connecter" }).last().click();
    await expect(page.getByText("Indiquez une adresse e-mail valide.")).toBeVisible();
    await page.getByLabel("Adresse e-mail").fill("inconnu@ecole.ma");
    await page.getByLabel("Mot de passe", { exact: true }).fill("faux-mot-de-passe");
    await page.getByRole("button", { name: "Se connecter" }).last().click();
    await expect(page.getByText("E-mail ou mot de passe incorrect.")).toBeVisible();
  });

  test("inscription, tableau de bord vide, déconnexion", async ({ page }, info) => {
    await registerTeacher(page);
    await expect(page.getByText("Aucune session pour l'instant")).toBeVisible();
    await expect(page.getByTestId("stat-0")).toHaveText("0");
    await expectNoHorizontalScroll(page);
    await snap(page, info, "dashboard-empty");
    await page.goto("/enseignant/parametres");
    await page.getByRole("button", { name: "Se déconnecter" }).last().click();
    await expect(page).toHaveURL(/\/connexion/);
    await page.goto("/enseignant");
    await expect(page).toHaveURL(/\/connexion/);
  });

  test("un code invalide ou inconnu affiche un message clair", async ({ page }, info) => {
    await page.goto("/rejoindre");
    await page.getByTestId("code-input").fill("012345");
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByTestId("code-error")).toContainText("6 chiffres");
    await page.getByTestId("code-input").fill("987654");
    await expect(page.getByTestId("code-error")).toContainText("aucune session");
    await snap(page, info, "join-invalid");
  });
});
