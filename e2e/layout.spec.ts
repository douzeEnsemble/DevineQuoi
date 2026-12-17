import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 780 } });

test("les réglages d'affichage sont nommés et ne recouvrent ni le contenu ni le pied de page", async ({ page }) => {
  await page.goto("/");
  // Les réglages sont repliés : on ouvre le bloc « Affichage ».
  await page.getByText("Affichage : thème et texte adapté").click();
  const themes = page.getByRole("group", { name: "Thème" });
  await expect(themes.getByRole("button")).toHaveText(["Auto", "Clair", "Sombre"]);
  await expect(page.getByRole("button", { name: "Affichage adapté" })).toBeVisible();
  await themes.getByRole("button", { name: "Sombre" }).click();
  await expect(themes.getByRole("button", { name: "Sombre" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  const prefs = (await page.locator(".prefs").boundingBox())!;
  const main = (await page.locator("main").boundingBox())!;
  const footer = (await page.locator(".site-footer").boundingBox())!;
  expect(prefs.y).toBeGreaterThanOrEqual(main.y + main.height);
  expect(footer.y).toBeGreaterThanOrEqual(prefs.y + prefs.height);
});
