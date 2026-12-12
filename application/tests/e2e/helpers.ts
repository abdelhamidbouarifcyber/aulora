import { expect, type BrowserContext, type Page, type TestInfo } from "@playwright/test";

/** Capture facultative (utilisée pour illustrer le guide) : AULORA_SNAPS=dossier npm run test:e2e */
export async function snap(page: Page, info: TestInfo, name: string) {
  const dir = process.env.AULORA_SNAPS;
  if (!dir) return;
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${dir}/${info.project.name}-${name}.png` });
}

export function uniqueEmail(prefix = "prof") {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@ecole.ma`;
}

/** Crée un compte enseignant (mode démo : activé immédiatement) et arrive sur le tableau de bord. */
export async function registerTeacher(page: Page, name = "Mme Benali") {
  await page.goto("/connexion");
  await page.getByRole("radio", { name: "Créer un compte" }).click();
  await page.getByLabel("Nom affiché").fill(name);
  await page.getByLabel("Adresse e-mail").fill(uniqueEmail());
  await page.getByLabel("Mot de passe", { exact: true }).fill("MotDePasse2026");
  await page.getByLabel("Confirmez le mot de passe").fill("MotDePasse2026");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page).toHaveURL(/\/enseignant$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Mme");
}

/** Parcourt l'assistant de création ; renvoie le code à 6 chiffres. */
export async function createSession(
  page: Page,
  opts: { type: "quiz" | "presentation"; title: string; configureGeneral?: () => Promise<void>; configureGrading?: () => Promise<void> },
  info?: TestInfo,
): Promise<string> {
  await page.goto("/enseignant/sessions/nouvelle");
  if (info) await snap(page, info, `wizard-1-${opts.type}`);
  await page.getByTestId(`choose-${opts.type}`).click();
  await page.getByLabel("Titre de la session").fill(opts.title);
  await page.getByLabel("Classe").fill("2e année — groupe B");
  await opts.configureGeneral?.();
  if (info) await snap(page, info, `wizard-2-${opts.type}`);
  await page.getByRole("button", { name: "Continuer" }).click();
  await opts.configureGrading?.();
  if (info) await snap(page, info, `wizard-3-${opts.type}`);
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.getByText("Activité et paramètres")).toBeVisible();
  if (info) await snap(page, info, `wizard-4-${opts.type}`);
  await page.getByRole("button", { name: "Créer la session" }).click();
  const codeEl = page.getByTestId("created-code");
  await expect(codeEl).toBeVisible();
  if (info) await snap(page, info, `wizard-5-${opts.type}`);
  const code = (await codeEl.innerText()).replace(/\D/g, "");
  expect(code).toMatch(/^[1-9]\d{5}$/);
  return code;
}

/** Ouvre un nouvel onglet étudiant (identité invité distincte) et rejoint la session. */
export async function joinAsStudent(context: BrowserContext, code: string, first: string, last: string, info?: TestInfo): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`/rejoindre?code=${code}`);
  await expect(page.getByTestId("join-session-title")).toBeVisible();
  await page.getByLabel("Prénom").fill(first);
  await page.getByLabel("Nom", { exact: true }).fill(last);
  if (info) await snap(page, info, `student-join-${first.toLowerCase()}`);
  await page.getByRole("button", { name: "Entrer dans la salle" }).click();
  await expect(page).toHaveURL(/\/s\//);
  await expect(page.getByTestId("student-name")).toHaveText(`${first} ${last}`);
  return page;
}

/** Remplit une grille d'évaluation : `pick(i, max)` renvoie la note du critère i. */
export async function fillEvaluation(scope: Page, pick: (index: number, max: number) => number) {
  const groups = scope.locator("form fieldset");
  const count = await groups.count();
  for (let i = 0; i < count; i++) {
    const radios = groups.nth(i).getByRole("radio");
    const n = await radios.count();
    await radios.nth(pick(i, n - 1)).click();
  }
}

export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "la page ne doit pas défiler horizontalement").toBeLessThanOrEqual(1);
}
