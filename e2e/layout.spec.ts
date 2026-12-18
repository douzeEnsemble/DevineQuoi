import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 780 } });

test("les réglages sont un bouton en haut à droite qui ouvre un dialogue", async ({ page }) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Apparence et accessibilité" });
  const box = (await button.boundingBox())!;
  expect(box.y).toBeLessThan(80);
  expect(box.x + box.width).toBeGreaterThan(390 - 40);
  await button.click();
  const dialog = page.getByRole("dialog", { name: "Apparence et accessibilité" });
  await expect(dialog.getByRole("radio")).toHaveCount(3);
  await dialog.getByRole("radio", { name: "Sombre" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(dialog.getByRole("checkbox")).toHaveCount(3);
  await dialog.getByLabel("Texte plus grand").check();
  await expect(page.locator("html")).toHaveAttribute("data-large-text", "");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
});
