import { expect, test } from "@playwright/test";
import { addQuestion, answer, createGame, joinAs, newPlayer, questionUrl, startGame } from "./helpers";

const heading = (text: string) => ({ level: 1, name: text }) as const;

test("avec la navigation, passer une question mène à la suivante, qui reste à faire plus tard", async ({ page, browser }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Première ?", ["A", "B"]);
  await addQuestion(admin, "Deuxième ?", ["A", "B"]);
  await addQuestion(admin, "Troisième ?", ["A", "B"]);
  await startGame(admin);

  const player = await newPlayer(browser);
  await joinAs(player, await questionUrl(admin, 0), "Léa");
  await expect(player.getByRole("heading", heading("Première ?"))).toBeVisible();

  await player.getByRole("link", { name: "Passer la question" }).click();
  await expect(player.getByRole("heading", heading("Deuxième ?"))).toBeVisible();
  await answer(player, "A");

  // La question passée reste à faire : « Question suivante » y ramène.
  await player.getByRole("link", { name: "Question suivante" }).click();
  await expect(player.getByRole("heading", heading("Première ?"))).toBeVisible();
  await answer(player, "B");
});

test("sans navigation, passer une question la met de côté, et on la retrouve en revenant", async ({ page, browser }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Qui suis-je ?", ["A", "B"]);
  await admin.locator("#navigation").uncheck();
  await expect(admin.locator("#navigation")).not.toBeChecked();
  await startGame(admin);
  const url = await questionUrl(admin, 0);

  const player = await newPlayer(browser);
  await joinAs(player, url, "Zoé");
  await expect(player.locator(".page-body a")).toHaveCount(0);

  await player.getByRole("button", { name: "Passer la question" }).click();
  await expect(player.getByText("Question passée", { exact: true })).toBeVisible();
  await expect(player.getByText("Tu pourras y répondre plus tard : scanne de nouveau son code.")).toBeVisible();
  await expect(player.getByText("Valider ma réponse")).toHaveCount(0);

  // Reprise d'un geste, puis en rechargeant la page comme après un nouveau scan.
  await player.getByRole("button", { name: "Répondre maintenant" }).click();
  await expect(player.getByText("Valider ma réponse")).toBeVisible();
  await player.getByRole("button", { name: "Passer la question" }).click();
  // Un nouveau scan recharge la page : la question n'est plus mise de côté.
  await player.reload();
  await expect(player.getByText("Valider ma réponse")).toBeVisible();
  await answer(player, "B");
});

test("un joueur change sa réponse tant que la question est ouverte, plus après sa fermeture", async ({ page, browser }) => {
  const { admin } = await createGame(page);
  await addQuestion(admin, "Quel animal ?", ["Un chat", "Un chien"]);
  await startGame(admin);

  const player = await newPlayer(browser);
  await joinAs(player, await questionUrl(admin, 0), "Tom");
  await answer(player, "Un chat");
  await player.getByRole("button", { name: "Changer ma réponse" }).click();
  await answer(player, "Un chien");
  await expect(player.getByText("Ta réponse : Un chat")).toHaveCount(0);

  await admin.locator("ol.cards > li").first().locator("summary").click();
  await admin.getByRole("button", { name: "Fermer les réponses" }).click();
  await admin.getByRole("button", { name: "Confirmer : fermer" }).click();
  await expect(player.getByRole("button", { name: "Changer ma réponse" })).toHaveCount(0);
  await expect(player.getByText("Ta réponse : Un chien")).toBeVisible();
});
