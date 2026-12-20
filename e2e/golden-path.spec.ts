import { expect, test } from "@playwright/test";
import { addQuestion, answer, createGame, joinAs, newPlayer, questionUrl, openTab, startGame } from "./helpers";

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
  await expect(lea.getByText("Réponse enregistrée")).toBeVisible();
  await expect(lea.getByText("comme toi")).toHaveCount(0);

  await joinAs(tom, url, "Tom");
  await answer(tom, "Un chat");
  await expect(tom.getByText("50 % des joueurs ont répondu comme toi (1 sur 2, tu comptes dedans).")).toBeVisible();
  await expect(lea.getByText("50 % des joueurs ont répondu comme toi (1 sur 2, tu comptes dedans).")).toBeVisible();

  // L'organisateur voit les décomptes et les joueurs en direct.
  await openTab(admin, "Joueurs");
  await expect(admin.getByRole("heading", { name: "Joueurs (2)" })).toBeVisible();
  await openTab(admin, "Questions");
  await expect(admin.locator("ol.cards > li").first().getByText("2 réponses")).toBeVisible();

  // Un joueur ne peut plus répondre une seconde fois : le formulaire a disparu.
  await expect(lea.getByText("Valider ma réponse")).toHaveCount(0);

  // Dévoilement : les pages ouvertes se mettent à jour et l'annoncent.
  // La barre du bas est le raccourci vers la prochaine question.
  await admin.getByRole("button", { name: "Dévoiler la question 1" }).click();
  await admin.getByRole("button", { name: "Confirmer : question 1" }).click();
  await expect(lea.locator(".stamp-big")).toHaveText("Bonne réponse");
  await expect(tom.locator(".stamp-big")).toHaveText("Raté");
  await expect(tom.getByText("Pas cette fois : c'était « Un chien ».")).toBeVisible();
  await expect(lea.locator("#status")).toHaveText("Résultat dévoilé : Quel animal est dans la boîte ?");

  // L'organisateur vérifie le détail d'un joueur : sa réponse, le verdict, le même score que le joueur.
  await openTab(admin, "Joueurs");
  const detail = admin.locator(".player-detail").filter({ hasText: "Réponses de Tom" });
  await detail.locator("summary").click();
  await expect(detail.locator(".player-answers > li").first()).toContainText("Un chat");
  await expect(detail.locator(".player-answers > li").first().locator(".badge-missed")).toHaveText("Faux");
  await expect(detail.getByText("Score : 0 sur 1 quiz dévoilé.")).toBeVisible();
  await openTab(admin, "Questions");

  // Classement : fermé aux joueurs tant que l'organisateur ne l'ouvre pas.
  await lea.click("text=Toutes les questions");
  await expect(lea.getByText("Ton score : 1 sur 1 quiz.")).toBeVisible();
  await expect(lea.getByRole("heading", { name: "Classement" })).toHaveCount(0);
  await openTab(admin, "Joueurs");
  await admin.click("text=Ouvrir le classement");
  await admin.click("text=Confirmer : ouvrir");
  await expect(lea.getByRole("heading", { name: "Classement" })).toBeVisible();
  await expect(lea.locator("section li")).toHaveText(["1er · Léa : 1 (toi)", "2e · Tom : 0"]);
});

test("l'organisateur retrouve sa partie, et exclut un joueur", async ({ page, browser }) => {
  const { admin, adminUrl } = await createGame(page, "Soirée");
  await addQuestion(admin, "Qui suis-je ?", ["A", "B"]);
  await startGame(admin);
  const player = await newPlayer(browser);
  await joinAs(player, await questionUrl(admin, 0), "Zoé");
  await openTab(admin, "Joueurs");
  await expect(admin.getByRole("heading", { name: "Joueurs (1)" })).toBeVisible();

  await admin.click("text=Exclure");
  await admin.click("text=Confirmer : exclure");
  await expect(admin.getByRole("heading", { name: "Joueurs (0)" })).toBeVisible();
  await expect(player.getByText("L'organisateur t'a retiré de cette partie.")).toBeVisible();

  // Retour à l'accueil : la partie est dans « Mes parties organisées ».
  await admin.goto("/");
  await admin.click("text=Soirée");
  await expect(admin).toHaveURL(adminUrl);
});

test("une partie inconnue est signalée", async ({ page }) => {
  // Signalée dès l'écran du pseudo, sans attendre qu'on ait choisi un nom.
  await page.goto("/#/p/ZZZZZZ");
  await expect(page.getByRole("heading", { name: "Partie introuvable" })).toBeVisible({ timeout: 15_000 });
});

test("un lien d'organisateur faux ne donne pas la main", async ({ page }) => {
  const { admin, adminUrl } = await createGame(page);
  await admin.goto(adminUrl.replace(/\/[A-Za-z0-9_-]{43}$/, `/${"x".repeat(43)}`));
  await expect(admin.getByRole("heading", { name: "Lien d'organisateur invalide" })).toBeVisible();
});
