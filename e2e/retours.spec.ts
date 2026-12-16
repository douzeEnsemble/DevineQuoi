import { expect, test } from "@playwright/test";
import { addQuestion, createGame, newPlayer, joinAs, questionUrl, startGame } from "./helpers";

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

test("le lien d'organisateur reste visible, avant comme après le démarrage", async ({ page }) => {
  const { admin, adminUrl } = await createGame(page);
  const link = admin.locator(".owner-link code");
  await expect(link).toBeVisible();
  expect(adminUrl).toContain((await link.textContent())!.split("#")[1]);
  await addQuestion(admin, "Un objet ?", ["A", "B"]);
  await startGame(admin);
  await expect(link).toBeVisible();
});

test("le formulaire se replie dès qu'il y a une question, et se rouvre sur demande", async ({ page }) => {
  const { admin } = await createGame(page);
  await expect(admin.locator("#q-text")).toBeVisible();
  await addQuestion(admin, "Un objet ?", ["A", "B"]);
  await expect(admin.locator("#q-text")).toBeHidden();
  await admin.getByRole("button", { name: "Ajouter une question" }).click();
  await expect(admin.locator("#q-text")).toBeVisible();
  await admin.getByRole("button", { name: "Annuler" }).click();
  await expect(admin.locator("#q-text")).toBeHidden();
});

test("une question non enregistrée est signalée et empêche de démarrer", async ({ page }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Un objet ?", ["A", "B"]);
  await admin.getByRole("button", { name: "Ajouter une question" }).click();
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
  await admin.locator("ol.cards > li").first().getByRole("button", { name: "Copier", exact: true }).click();
  const cards = admin.locator("ol.cards > li");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(1).getByText("Quel objet ?")).toBeVisible();
  await expect(cards.nth(1).locator("ul li")).toHaveText(["Un chat", "Un chien ✓ (bonne réponse)", "Un lapin"]);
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
  await lea.click("text=Valider ma réponse");
  const counted = admin.locator("ol.cards > li").first().locator(".result").filter({ hasText: order[0] });
  await expect(counted.locator(".result-count")).toHaveText("1 (100 %)");
  await expect(admin.locator("ol.cards > li").first().locator(".result-label")).toHaveText(answers);
});
