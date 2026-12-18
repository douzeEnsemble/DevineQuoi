import { expect, test } from "@playwright/test";
import { addQuestion, createGame, joinAs, newPlayer, questionUrl, openTab, startGame } from "./helpers";

test("le pseudo n'est demandé qu'une fois, et on peut changer de joueur", async ({ page, browser }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Un objet ?", ["A", "B"]);
  await addQuestion(admin, "Un autre ?", ["C", "D"]);
  await startGame(admin);
  const first = await questionUrl(admin, 0);
  const second = await questionUrl(admin, 1);

  const phone = await newPlayer(browser);
  await joinAs(phone, first, "Mamie");
  await expect(phone.getByRole("heading", { level: 1, name: "Un objet ?" })).toBeVisible();

  // Deuxième QR code sur le même téléphone : aucun pseudo redemandé.
  await phone.goto(second);
  await expect(phone.getByRole("heading", { level: 1, name: "Un autre ?" })).toBeVisible();
  await expect(phone.getByText("Changer de joueur (tu es Mamie)")).toBeVisible();
  await expect(phone.locator('input[autocomplete="nickname"]')).toBeHidden();

  // Un enfant joue sur le même téléphone, sous son nom.
  await phone.getByText("Changer de joueur (tu es Mamie)").click();
  await phone.fill('.switcher input[autocomplete="nickname"]', "Louis");
  await phone.click("text=Ajouter");
  await expect(phone.getByText("Changer de joueur (tu es Louis)")).toBeVisible();
  await openTab(admin, "Joueurs");
  await expect(admin.getByRole("heading", { name: "Joueurs (2)" })).toBeVisible();

  // Retour sur le premier profil.
  await phone.getByText("Changer de joueur (tu es Louis)").click();
  await phone.click("text=Jouer en tant que Mamie");
  await expect(phone.getByText("Changer de joueur (tu es Mamie)")).toBeVisible();
});

test("deux joueurs du même nom reçoivent des pseudos distincts", async ({ page, browser }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Un objet ?", ["A", "B"]);
  await startGame(admin);
  const url = await questionUrl(admin, 0);
  await joinAs(await newPlayer(browser), url, "Léa");
  await joinAs(await newPlayer(browser), url, "Léa");
  await openTab(admin, "Joueurs");
  await expect(admin.locator("ul.players > li > span:first-child").filter({ hasText: "Léa 2" })).toBeVisible();
});

test("la page d'impression propose un QR code par question", async ({ page }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Un objet ?", ["A", "B"]);
  await addQuestion(admin, "Un autre ?", ["C", "D"]);
  await admin.click("text=Imprimer les QR codes");
  await expect(admin.getByRole("heading", { level: 1, name: /QR codes/ })).toBeVisible();
  await expect(admin.locator(".sheet figure")).toHaveCount(3);
  await expect(admin.locator(".sheet svg")).toHaveCount(3);
});
