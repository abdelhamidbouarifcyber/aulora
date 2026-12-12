import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, registerTeacher, snap } from "./helpers";

test("aucune page ne déborde horizontalement ; le menu s'adapte à l'écran", async ({ page }, info) => {
  for (const path of ["/", "/rejoindre", "/connexion"]) {
    await page.goto(path);
    await expectNoHorizontalScroll(page);
  }
  await registerTeacher(page);
  for (const path of ["/enseignant", "/enseignant/sessions", "/enseignant/sessions/nouvelle", "/enseignant/resultats", "/enseignant/parametres"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoHorizontalScroll(page);
  }
  const width = page.viewportSize()!.width;
  const mobileNav = page.getByRole("navigation", { name: "Navigation mobile" });
  const sideNav = page.getByRole("navigation", { name: "Espace enseignant" });
  if (width < 1024) {
    await expect(mobileNav).toBeVisible();
    await expect(sideNav).toBeHidden();
  } else {
    await expect(sideNav).toBeVisible();
    await expect(mobileNav).toBeHidden();
  }
  await page.goto("/enseignant/parametres");
  await page.getByRole("radio", { name: "Sombre" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.goto("/enseignant");
  await snap(page, info, "dashboard-dark");
  await page.goto("/enseignant/parametres");
  await page.getByRole("radio", { name: "Clair" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});
