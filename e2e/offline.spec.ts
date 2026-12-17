import { expect, test } from "@playwright/test";

// Projet « offline » : build de production (le service worker n'existe pas sous `vite dev`).
test("l'application se recharge hors ligne", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Réponds maintenant, découvre plus tard" })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Réponds maintenant, découvre plus tard" })).toBeVisible();
  await expect(page.locator("#offline-banner")).toBeVisible();
});
