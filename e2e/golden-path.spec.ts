import { expect, test } from "@playwright/test";
import { addQuestion, answer, createGame, joinAs, newPlayer, questionUrl, startGame } from "./helpers";

test("une partie de bout en bout : questions, réponses, pourcentage, dévoilement", async ({ page, browser }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Quel animal est dans la boîte ?", ["Un chat", "Un chien", "Un lapin"], { correct: 1 });
  await addQuestion(admin, "Plutôt thé ou café ?", ["Thé", "Café"], { poll: true });
  await startGame(admin);
  const url = await questionUrl(admin, 0);

  const lea = await newPlayer(browser);
  const tom = await newPlayer(browser);
  await joinAs(lea, url, "Léa");
  await expect(lea.getByRole("heading", { level: 1, name: "Quel animal est dans la boîte ?" })).toBeVisible();
  await answer(lea, "Un chien");
  await expect(lea.getByText("Pas encore assez de réponses pour comparer.")).toBeVisible();

  await joinAs(tom, url, "Tom");
  await answer(tom, "Un chat");
  await expect(tom.getByText("50 % des joueurs ont répondu comme toi (1 sur 2, toi compris).")).toBeVisible();
  await expect(lea.getByText("50 % des joueurs ont répondu comme toi (1 sur 2, toi compris).")).toBeVisible();

  // L'organisateur voit les décomptes et les joueurs en direct.
  await expect(admin.getByRole("heading", { name: "Joueurs (2)" })).toBeVisible();
  await expect(admin.locator("ol.cards > li").first().getByText("2 réponses")).toBeVisible();

  // Un joueur ne peut plus répondre une seconde fois : le formulaire a disparu.
  await expect(lea.getByText("Valider ma réponse")).toHaveCount(0);

  // Dévoilement : les pages ouvertes se mettent à jour et l'annoncent.
  const card = admin.locator("ol.cards > li").first();
  await card.getByRole("button", { name: "Dévoiler" }).click();
  await card.getByRole("button", { name: "Confirmer : dévoiler" }).click();
  await expect(lea.getByText("Bonne réponse !")).toBeVisible();
  await expect(tom.getByText("Raté : la bonne réponse était « Un chien ».")).toBeVisible();
  await expect(lea.locator("#status")).toHaveText("Résultat dévoilé : Quel animal est dans la boîte ?");

  // Classement : fermé aux joueurs tant que l'organisateur ne l'ouvre pas.
  await lea.click("text=Toutes les questions");
  await expect(lea.getByText("Ton score : 1 sur 1.")).toBeVisible();
  await expect(lea.getByRole("heading", { name: "Classement" })).toHaveCount(0);
  await admin.click("text=Ouvrir le classement");
  await admin.click("text=Confirmer : ouvrir");
  await expect(lea.getByRole("heading", { name: "Classement" })).toBeVisible();
  await expect(lea.locator("section li")).toHaveText(["Léa : 1", "Tom : 0"]);
});

test("l'organisateur retrouve sa partie, et exclut un joueur", async ({ page, browser }) => {
  const { admin, adminUrl } = await createGame(page, "Soirée");
  await addQuestion(admin, "Qui suis-je ?", ["A", "B"]);
  await startGame(admin);
  const player = await newPlayer(browser);
  await joinAs(player, await questionUrl(admin, 0), "Zoé");
  await expect(admin.getByRole("heading", { name: "Joueurs (1)" })).toBeVisible();

  await admin.click("text=Exclure");
  await admin.click("text=Confirmer l'exclusion");
  await expect(admin.getByRole("heading", { name: "Joueurs (0)" })).toBeVisible();
  await expect(player.getByText("L'organisateur t'a retiré de cette partie.")).toBeVisible();

  // Retour à l'accueil : la partie est dans « Mes parties organisées ».
  await admin.goto("/");
  await admin.click("text=Soirée");
  await expect(admin).toHaveURL(adminUrl);
});

test("une partie inconnue est signalée", async ({ page }) => {
  await page.goto("/#/p/ZZZZZZ");
  await page.fill('input[autocomplete="nickname"]', "Léa");
  await page.click("text=Jouer");
  await expect(page.getByRole("heading", { name: "Partie introuvable" })).toBeVisible({ timeout: 15_000 });
});

test("un lien d'organisateur faux ne donne pas la main", async ({ page }) => {
  const { admin, adminUrl } = await createGame(page);
  await admin.goto(adminUrl.replace(/\/[A-Za-z0-9_-]{43}$/, `/${"x".repeat(43)}`));
  await expect(admin.getByRole("heading", { name: "Lien d'organisateur invalide" })).toBeVisible();
});
