import { expect, test } from "@playwright/test";
import { addQuestion, createGame, newPlayer, joinAs, questionUrl, openTab, startGame, validateAnswer } from "./helpers";

test("le logo dE tient sur une ligne", async ({ page }) => {
  await page.goto("/");
  // Les deux lettres : le « d » (texte) et le « E » (dans <b>), côte à côte, à la même hauteur.
  const { d, e } = await page.evaluate(() => {
    const tile = document.querySelector(".monogram-tile")!;
    const box = (node: Node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const { top, left } = range.getBoundingClientRect();
      return { top, left };
    };
    return { d: box(tile.firstChild!), e: box(tile.querySelector("b")!.firstChild!) };
  });
  expect(e.left).toBeGreaterThan(d.left);
  expect(Math.abs(e.top - d.top)).toBeLessThan(1);
});

test("le lien d'organisateur s'ouvre à la première arrivée, puis reste replié une fois mis de côté", async ({ page }) => {
  const { admin, adminUrl } = await createGame(page);
  const summary = admin.locator(".owner-link summary");
  const link = admin.locator(".owner-link code");
  await expect(link).toBeVisible();
  expect(adminUrl).toContain((await link.textContent())!.split("#")[1]);
  await summary.click();
  await expect(link).toBeHidden();
  await addQuestion(admin, "Un objet ?", ["A", "B"]);
  await startGame(admin);
  await expect(link).toBeHidden();
  await openTab(admin, "Réglages");
  await admin.locator(".owner-link summary").click();
  await expect(link).toBeVisible();
});

test("un résultat dévoilé ailleurs est signalé par un bandeau qui reste", async ({ page, browser }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Première ?", ["A", "B"], { correct: 0 });
  await addQuestion(admin, "Deuxième ?", ["C", "D"], { correct: 1 });
  await startGame(admin);
  const player = await newPlayer(browser);
  await joinAs(player, await questionUrl(admin, 1), "Léa");
  await expect(player.getByRole("heading", { level: 1, name: "Deuxième ?" })).toBeVisible();
  await admin.getByRole("button", { name: "Dévoiler la question 1" }).click();
  await admin.getByRole("button", { name: "Confirmer : question 1" }).click();
  await expect(player.locator(".banner")).toContainText("Résultat dévoilé");
  await player.locator("a.banner").click();
  await expect(player.locator(".stamp")).toHaveText("Pas de réponse");
  await player.goBack();
  await expect(player.locator(".banner")).toHaveCount(0);
});

test("le formulaire reste ouvert après un ajout, et se replie à l'annulation", async ({ page }) => {
  const { admin } = await createGame(page);
  await expect(admin.locator("#q-text")).toBeVisible();
  await addQuestion(admin, "Un objet ?", ["A", "B"]);
  await expect(admin.locator("#q-text")).toBeVisible();
  await expect(admin.locator("#q-text")).toHaveValue("");
  // Rien à annuler tant que rien n'est saisi : le bouton n'est pas là.
  await expect(admin.getByRole("button", { name: "Annuler" })).toBeHidden();
  await admin.fill("#q-text", "Un brouillon");
  await admin.getByRole("button", { name: "Annuler" }).click();
  await expect(admin.locator("#q-text")).toBeHidden();
  await admin.getByRole("button", { name: "Ajouter une question" }).click();
  await expect(admin.locator("#q-text")).toBeVisible();
});

test("une question non enregistrée est signalée et empêche de démarrer", async ({ page }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Un objet ?", ["A", "B"]);
  await admin.fill("#q-text", "Pas encore ajoutée");
  await expect(admin.locator(".warning")).toHaveText("Cette question n'est pas enregistrée : clique sur « Ajouter la question ».");
  await admin.click("text=Démarrer la partie");
  await admin.click("text=Confirmer : démarrer");
  await expect(admin.getByText("Une question n'est pas enregistrée : enregistre-la ou annule-la avant de démarrer.")).toBeVisible();
  await expect(admin.getByRole("heading", { name: "Joueurs (0)" })).toHaveCount(0);
});

test("on copie une question, réponses comprises", async ({ page }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Quel objet ?", ["Un chat", "Un chien", "Un lapin"], { correct: 1 });
  await admin.locator("ol.cards > li").first().locator("details.more > summary").click();
  await admin.locator("ol.cards > li").first().getByRole("button", { name: "Copier", exact: true }).click();
  const cards = admin.locator("ol.cards > li");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(1).getByText("Quel objet ?")).toBeVisible();
  // La copie garde les trois réponses et la bonne : la carte le résume en une ligne.
  await expect(cards.nth(1).getByText("Bonne réponse : Un chien · 3 réponses")).toBeVisible();
});

test("les réponses mélangées : ordre propre au joueur, retenu, et bonne réponse comptée", async ({ page, browser }) => {
  const { admin } = await createGame(page);
  const answers = ["R1", "R2", "R3", "R4", "R5", "R6", "R7", "R8"];
  await addQuestion(admin, "Laquelle ?", answers, { correct: 0, shuffle: true });
  await expect(admin.locator("ol.cards > li").first().getByText("Réponses mélangées")).toBeVisible();
  await startGame(admin);
  const url = await questionUrl(admin, 0);

  const lea = await newPlayer(browser);
  await joinAs(lea, url, "Léa");
  const shown = async () => {
    await lea.locator("label.choice").first().waitFor();
    return lea.locator("label.choice").allTextContents();
  };
  const order = await shown();
  expect([...order].sort()).toEqual(answers);
  await lea.reload();
  expect(await shown()).toEqual(order);

  // L'organisateur, lui, garde son ordre ; la réponse choisie est comptée sous sa vraie ligne.
  await lea.locator("label.choice").first().click();
  await validateAnswer(lea);
  const counted = admin.locator("ol.cards > li").first().locator(".result").filter({ hasText: order[0] });
  await expect(counted.locator(".result-count")).toHaveText("1 (100 %)");
  await expect(admin.locator("ol.cards > li").first().locator(".result-label")).toHaveText(answers);
});

test("après le démarrage, une coquille se corrige tant que personne n'a répondu", async ({ page, browser }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Une coquile ?", ["A", "B"], { correct: 0 });
  await addQuestion(admin, "Autre ?", ["C", "D"], { correct: 1 });
  await startGame(admin);
  const first = admin.locator("ol.cards > li").first();
  await first.locator("details.more > summary").click();
  await first.getByRole("button", { name: "Corriger" }).click();
  await admin.fill("#q-text", "Une coquille ?");
  await admin.getByRole("button", { name: "Enregistrer" }).click();
  await expect(admin.locator("ol.cards > li").first().locator("h3")).toHaveText("Question 1 · Une coquille ?");
  // Dès qu'un joueur a répondu, plus de correction pour cette question.
  const player = await newPlayer(browser);
  await joinAs(player, await questionUrl(admin, 0), "Léa");
  await player.getByText("A", { exact: true }).click();
  await validateAnswer(player);
  await expect(player.getByText("Réponse enregistrée")).toBeVisible();
  await expect(admin.locator("ol.cards > li").first().getByRole("button", { name: "Corriger" })).toHaveCount(0);
  await admin.locator("ol.cards > li").nth(1).locator("details.more > summary").click();
  await expect(admin.locator("ol.cards > li").nth(1).getByRole("button", { name: "Corriger" })).toBeVisible();
});

test("on duplique une partie démarrée : mêmes questions, nouveaux QR codes, brouillon sans joueurs", async ({ page, browser }) => {
  const { admin, adminUrl } = await createGame(page, "Soirée");
  await addQuestion(admin, "Quel animal ?", ["Un chat", "Un chien", "Un lapin"], { correct: 1 });
  await addQuestion(admin, "Thé ou café ?", ["Thé", "Café"], { poll: true });
  await startGame(admin);
  const before = await questionUrl(admin, 0);
  await joinAs(await newPlayer(browser), before, "Léa");

  await openTab(admin, "Réglages");
  await admin.getByText("Dupliquer ou supprimer la partie").click();
  await admin.getByRole("button", { name: "Dupliquer cette partie" }).click();
  await expect(admin.getByRole("heading", { level: 1, name: "Soirée (copie)" })).toBeVisible();
  expect(admin.url()).not.toBe(adminUrl);
  // Un brouillon : les questions y sont, avec leur bonne réponse, et personne n'a joué.
  const cards = admin.locator("ol.cards > li");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0).getByText("Bonne réponse : Un chien · 3 réponses")).toBeVisible();
  await expect(cards.nth(1).getByText("2 réponses", { exact: true })).toBeVisible();
  await expect(admin.getByRole("button", { name: "Démarrer la partie" })).toBeVisible();
  // Les QR codes de la copie ne sont pas ceux de l'originale : même code de partie interdit, identifiant de question neuf.
  await startGame(admin);
  const after = await questionUrl(admin, 0);
  expect(after).not.toBe(before);
  expect(after.split("/").at(-1)).not.toBe(before.split("/").at(-1));
  await admin.goto(adminUrl);
  await openTab(admin, "Joueurs");
  await expect(admin.getByRole("heading", { name: "Joueurs (1)" })).toBeVisible();
});

test("on supprime une partie : l'organisateur et les joueurs connectés le voient, le lien ne mène plus nulle part", async ({ page, browser }) => {
  const { admin, adminUrl } = await createGame(page, "À effacer");
  await addQuestion(admin, "Quel animal ?", ["Un chat", "Un chien"], { correct: 1 });
  await startGame(admin);
  const url = await questionUrl(admin, 0);
  const player = await newPlayer(browser);
  await joinAs(player, url, "Léa");

  await openTab(admin, "Réglages");
  await admin.getByText("Dupliquer ou supprimer la partie").click();
  await admin.getByRole("button", { name: "Supprimer la partie" }).click();
  await admin.getByRole("button", { name: "Confirmer : supprimer la partie" }).click();
  await expect(admin.getByRole("heading", { level: 1, name: "Partie supprimée" })).toBeVisible();
  // Le joueur connecté apprend que la partie n'existe plus, sans réessayer en boucle.
  await expect(player.getByRole("heading", { name: "Partie introuvable" })).toBeVisible();
  // Ni le lien d'organisateur ni le lien de la question ne répondent plus.
  await admin.goto("/");
  await expect(admin.getByText("À effacer")).toHaveCount(0);
  await admin.goto(adminUrl);
  await expect(admin.getByRole("heading", { level: 1, name: "Partie introuvable" })).toBeVisible();
});
