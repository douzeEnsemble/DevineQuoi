import { expect, test } from "@playwright/test";
import { addQuestion, createGame, openTab, startGame } from "./helpers";

test("le QR code d'une question s'ouvre en grand, avec le lien à copier", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { admin } = await createGame(page);
  await addQuestion(admin, "Quel animal ?", ["Un chat", "Un chien"]);
  await startGame(admin);

  const card = admin.locator("ol.cards > li").first();
  await card.locator("summary").click();
  const url = (await card.locator("details code").textContent())!;

  const qr = card.getByRole("button", { name: /^Agrandir le QR code/ });
  await qr.click();
  const dialog = admin.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Lien et QR code de la question" })).toBeVisible();
  await expect(dialog.locator(".qr svg")).toBeVisible();
  await expect(dialog.locator("code")).toHaveText(url);
  // Le QR code est vraiment plus grand que dans la carte.
  const small = (await qr.locator(".qr").boundingBox())!.width;
  const large = (await dialog.locator(".qr").boundingBox())!.width;
  expect(large).toBeGreaterThan(small * 1.5);

  await dialog.getByRole("button", { name: "Copier le lien" }).click();
  await expect(dialog.getByRole("button", { name: "Copié ✓" })).toBeVisible();
  expect(await admin.evaluate(() => navigator.clipboard.readText())).toBe(url);

  // Échap referme et rend le focus au QR code.
  await admin.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(qr).toBeFocused();
});

test("le dialogue du QR code se ferme aussi par le bouton et en cliquant à côté", async ({ page }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Qui suis-je ?", ["A", "B"]);
  await startGame(admin);
  await openTab(admin, "Réglages");
  const invite = admin.locator("details.link-block", { hasText: "Inviter des joueurs" });
  await invite.locator("summary").click();
  await invite.getByRole("button", { name: /^Agrandir le QR code/ }).click();
  await expect(admin.getByRole("dialog")).toBeVisible();
  await admin.getByRole("button", { name: "Fermer" }).click();
  await expect(admin.getByRole("dialog")).toHaveCount(0);

  await invite.getByRole("button", { name: /^Agrandir le QR code/ }).click();
  await admin.mouse.click(5, 5);
  await expect(admin.getByRole("dialog")).toHaveCount(0);
});
