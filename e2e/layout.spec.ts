import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 780 } });

test("le texte du pied de page ne passe pas sous les boutons d'affichage", async ({ page }) => {
  await page.goto("/");
  const prefs = (await page.locator(".prefs").boundingBox())!;
  const textRight = await page.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector(".site-footer")!);
    return range.getBoundingClientRect().right;
  });
  expect(textRight).toBeLessThanOrEqual(prefs.x);
});
