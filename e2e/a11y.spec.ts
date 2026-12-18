import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { addQuestion, answer, createGame, newPlayer, questionUrl, openTab, startGame } from "./helpers";

// A11Y-02 : chaque page et chaque état qui change le DOM passent par axe-core,
// dans les deux thèmes (A11Y-05).
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function violations(page: Page) {
  return (await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations;
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`thème ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    test("axe : accueil", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: "Réponds maintenant, découvre plus tard" })).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("axe : organisateur (brouillon, démarrée, planche de QR)", async ({ page }) => {
      const { admin } = await createGame(page);
      expect(await violations(admin)).toEqual([]);
      await addQuestion(admin, "Quel animal ?", ["Un chat", "Un chien"], { correct: 1 });
      expect(await violations(admin)).toEqual([]);
      await startGame(admin);
      await admin.locator("details.link-block summary").first().click();
      expect(await violations(admin)).toEqual([]);
      for (const name of ["Joueurs", "Réglages"] as const) {
        await openTab(admin, name);
        expect(await violations(admin)).toEqual([]);
      }
      await admin.click("text=Imprimer les QR codes");
      await expect(admin.locator(".sheet svg")).toHaveCount(2);
      expect(await violations(admin)).toEqual([]);
    });

    test("axe : joueur (pseudo, question, répondu, dévoilé, vue d'ensemble)", async ({ page, browser }) => {
      const { admin } = await createGame(page);
      await addQuestion(admin, "Quel animal ?", ["Un chat", "Un chien"], { correct: 1 });
      await startGame(admin);
      const player = await newPlayer(browser);
      await player.emulateMedia({ colorScheme: scheme });
      await player.goto(await questionUrl(admin, 0));
      expect(await violations(player)).toEqual([]);
      await player.fill('input[autocomplete="nickname"]', "Léa");
      await player.click("text=Jouer");
      await expect(player.getByText("Un chat", { exact: true })).toBeVisible();
      expect(await violations(player)).toEqual([]);
      await answer(player, "Un chien");
      expect(await violations(player)).toEqual([]);
      await admin.getByRole("button", { name: "Dévoiler la question 1" }).click();
      await admin.click("text=Confirmer : question 1");
      await expect(player.locator(".stamp-big")).toBeVisible();
      expect(await violations(player)).toEqual([]);
      await player.click("text=Toutes les questions");
      await expect(player.getByRole("heading", { name: "Les questions" })).toBeVisible();
      expect(await violations(player)).toEqual([]);
    });
  });
}

test("axe : les trois réglages d'accessibilité activés", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Apparence et accessibilité" }).click();
  for (const name of ["Texte plus grand", "Contraste élevé", "Réduire les animations"]) await page.getByLabel(name).check();
  expect(await violations(page)).toEqual([]);
});
