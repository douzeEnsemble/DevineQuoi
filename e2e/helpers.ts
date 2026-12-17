import { expect, type Browser, type Page } from "@playwright/test";

export interface Game {
  admin: Page;
  adminUrl: string;
}

// Crée une partie depuis l'accueil et attend la connexion de l'organisateur.
export async function createGame(page: Page, title = "Rallye de test"): Promise<Game> {
  await page.goto("/");
  await page.fill("#game-title", title);
  await page.click("text=Créer la partie");
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  return { admin: page, adminUrl: page.url() };
}

export async function addQuestion(page: Page, text: string, answers: string[], options: { poll?: boolean; correct?: number; shuffle?: boolean } = {}): Promise<void> {
  // Après un ajout, le formulaire reste ouvert pour enchaîner ; replié, il se rouvre par ce bouton.
  const open = page.getByRole("button", { name: "Ajouter une question" });
  if (await open.isVisible()) await open.click();
  await page.fill("#q-text", text);
  if (options.shuffle) await page.check("#q-shuffle");
  if (options.poll) await page.selectOption("#q-kind", "poll");
  for (let i = 2; i < answers.length; i++) await page.click("text=Ajouter une réponse");
  for (const [index, answer] of answers.entries()) await page.getByLabel(`Réponse ${index + 1}`, { exact: true }).fill(answer);
  if (!options.poll && options.correct) await page.getByLabel(`La réponse ${options.correct + 1} est la bonne`).check();
  await page.getByRole("button", { name: "Ajouter la question" }).click();
  await expect(page.locator("ol.cards > li").filter({ hasText: text })).toBeVisible();
}

export async function startGame(page: Page): Promise<void> {
  await page.click("text=Démarrer la partie");
  await page.click("text=Confirmer : démarrer");
  await expect(page.locator("nav.tabs")).toBeVisible();
}

// La partie en cours a trois onglets : Questions, Joueurs, Réglages.
export async function openTab(page: Page, name: "Questions" | "Joueurs" | "Réglages"): Promise<void> {
  await page.locator("nav.tabs").getByRole("button", { name }).click();
}

// Adresse du QR code de la question n (à partir de 0), lue dans la page organisateur.
export async function questionUrl(page: Page, index: number): Promise<string> {
  const code = page.locator("ol.cards > li").nth(index).locator("details.link-block code");
  return (await code.textContent())!;
}

export async function gameUrl(page: Page): Promise<string> {
  return (await page.locator("details.link-block code").first().textContent())!;
}

// Un joueur sur son propre téléphone (contexte de navigateur isolé).
export async function newPlayer(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ baseURL: "http://127.0.0.1:5173" });
  return context.newPage();
}

export async function joinAs(player: Page, url: string, name: string): Promise<void> {
  await player.goto(url);
  await player.fill('input[autocomplete="nickname"]', name);
  await player.click("text=Jouer");
}

// Réponse définitive : un premier appui demande confirmation, le second l'envoie.
export async function validateAnswer(player: Page): Promise<void> {
  await player.click("text=Valider ma réponse");
  // Un second appui trop rapide est ignoré : on laisse le temps de relire.
  await player.waitForTimeout(450);
  await player.getByRole("button", { name: /^Confirmer : «/ }).click();
}

export async function answer(player: Page, label: string): Promise<void> {
  await player.getByText(label, { exact: true }).click();
  await validateAnswer(player);
  await expect(player.getByText(`Ta réponse : ${label}`)).toBeVisible();
}
