// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGame } from "../lib/api";
import { ownedGames, rememberOwned, rememberPlayed } from "../lib/games";
import { mountHome } from "./home";

vi.mock("../lib/api", () => ({ createGame: vi.fn() }));

const navigate = vi.fn();
let root: HTMLElement;

beforeEach(() => {
  root = document.createElement("main");
  navigate.mockReset();
  vi.mocked(createGame).mockReset();
});
afterEach(() => localStorage.clear());

const submit = (form: HTMLFormElement) => form.dispatchEvent(new Event("submit", { cancelable: true }));
const forms = () => Array.from(root.querySelectorAll("form"));
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("accueil", () => {
  it("présente le jeu et propose d'organiser ou de rejoindre", () => {
    mountHome(root, { navigate });
    expect(document.title).toBe("DevineQuoi");
    expect(root.querySelector("h1")!.textContent).toBe("Réponds maintenant, découvre plus tard");
    expect(Array.from(root.querySelectorAll("h2")).map((h2) => h2.textContent)).toEqual(["Organiser une partie", "Rejoindre une partie"]);
    expect(root.querySelector("section:nth-of-type(2) .hint")!.textContent).toBe("Le plus simple : scanne le QR code d'un objet. Sinon, tape le code de la partie (4 à 10 lettres ou chiffres).");
    const title = root.querySelector<HTMLInputElement>("#game-title")!;
    expect(title.getAttribute("maxlength")).toBe("80");
    expect(title.required).toBe(true);
    expect(root.querySelector("label[for=game-title]")!.textContent).toBe("Titre de la partie");
    expect(root.querySelector("label[for=game-code]")!.textContent).toBe("Code de la partie");
  });

  it("liste les parties organisées et jouées", () => {
    rememberOwned({ code: "AAAAAA", token: "t".repeat(30), title: "Ma soirée" });
    rememberPlayed({ code: "BBBBBB", title: "Chez Léa" });
    mountHome(root, { navigate });
    const links = Array.from(root.querySelectorAll("li a"));
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Ma soirée", `#/admin/AAAAAA/${"t".repeat(30)}`],
      ["Chez Léa", "#/p/BBBBBB"],
    ]);
    expect(Array.from(root.querySelectorAll("h2")).map((h2) => h2.textContent)).toContain("Mes parties organisées");
    expect(Array.from(root.querySelectorAll("h2")).map((h2) => h2.textContent)).toContain("Parties jouées");
  });

  it("n'affiche aucune liste vide", () => {
    mountHome(root, { navigate });
    expect(root.querySelectorAll("ul")).toHaveLength(0);
    rememberPlayed({ code: "BBBBBB", title: "x" });
    mountHome(root, { navigate });
    expect(Array.from(root.querySelectorAll("h2")).map((h2) => h2.textContent)).not.toContain("Mes parties organisées");
  });

  it("crée la partie, retient le jeton et ouvre l'espace organisateur", async () => {
    vi.mocked(createGame).mockResolvedValue({ ok: true, game: { code: "ABC123", adminToken: "j".repeat(43) } });
    mountHome(root, { navigate });
    root.querySelector<HTMLInputElement>("#game-title")!.value = "  Mon   rallye ";
    const event = new Event("submit", { cancelable: true });
    forms()[0].dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(root.querySelector<HTMLButtonElement>("form button")!.disabled).toBe(true);
    await flush();
    expect(createGame).toHaveBeenCalledExactlyOnceWith("  Mon   rallye ");
    expect(ownedGames()).toEqual([{ code: "ABC123", token: "j".repeat(43), title: "Mon rallye" }]);
    expect(navigate).toHaveBeenCalledExactlyOnceWith(`#/admin/ABC123/${"j".repeat(43)}`);
    expect(root.querySelector<HTMLButtonElement>("form button")!.disabled).toBe(false);
  });

  it.each([
    ["invalid", "Le titre n'a pas été accepté. Essaie un titre plus court."],
    ["rate_limited", "Trop de parties créées à la suite. Réessaie dans une minute."],
    ["network", "Impossible de joindre le serveur. Vérifie ta connexion."],
  ] as const)("explique l'échec %s et efface le message à l'essai suivant", async (error, text) => {
    vi.mocked(createGame).mockResolvedValueOnce({ ok: false, error });
    mountHome(root, { navigate });
    submit(forms()[0]);
    await flush();
    expect(root.querySelector(".error")!.textContent).toBe(text);
    expect(root.querySelector(".error")!.getAttribute("role")).toBe("alert");
    expect(navigate).not.toHaveBeenCalled();
    expect(ownedGames()).toEqual([]);
    vi.mocked(createGame).mockResolvedValueOnce({ ok: true, game: { code: "ABC123", adminToken: "j".repeat(43) } });
    submit(forms()[0]);
    expect(root.querySelector(".error")!.textContent).toBe("");
    await flush();
  });

  it("rejoint une partie par son code, en majuscules", () => {
    mountHome(root, { navigate });
    const input = root.querySelector<HTMLInputElement>("#game-code")!;
    input.value = " abc123 ";
    const event = new Event("submit", { cancelable: true });
    forms()[1].dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(navigate).toHaveBeenCalledExactlyOnceWith("#/p/ABC123");
  });

  it("ignore un code mal formé", () => {
    mountHome(root, { navigate });
    const input = root.querySelector<HTMLInputElement>("#game-code")!;
    for (const value of ["ab", "abc 123", "abcdefghijk", ""]) {
      input.value = value;
      submit(forms()[1]);
    }
    expect(navigate).not.toHaveBeenCalled();
  });

  it("range le message d'erreur sous le champ et l'efface dès qu'on corrige", () => {
    mountHome(root, { navigate });
    const input = root.querySelector<HTMLInputElement>("#game-code")!;
    input.value = "ab";
    submit(forms()[1]);
    expect(input.nextElementSibling!.className).toBe("error");
    expect(input.nextElementSibling!.textContent).toContain("Ce code n'est pas valide");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    input.dispatchEvent(new Event("input"));
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    expect(input.nextElementSibling!.textContent).toBe("");
  });

  it("efface l'erreur à l'envoi d'un code valide et met le focus sur le champ en cas d'erreur", () => {
    document.body.append(root);
    mountHome(root, { navigate });
    const input = root.querySelector<HTMLInputElement>("#game-code")!;
    input.value = "ab";
    submit(forms()[1]);
    expect(document.activeElement).toBe(input);
    input.value = "abc123";
    submit(forms()[1]);
    expect(input.nextElementSibling!.textContent).toBe("");
  });

  it("rend une fonction de nettoyage", () => {
    expect(mountHome(root, { navigate })()).toBeUndefined();
  });
});

describe("structure", () => {
  it("a une structure exacte, vide puis avec parties", () => {
    mountHome(root, { navigate });
    expect(root.innerHTML.replace(/profile-name-\d+/g, "profile-name-N")).toMatchInlineSnapshot(`"<h1>Réponds maintenant, découvre plus tard</h1><p class="lead">Un quiz d'objets réels : scanne le QR code posé près d'un objet, réponds, et découvre le résultat quand l'organisateur le dévoile.</p><section class="card"><h2>Organiser une partie</h2><form class="inline-form"><label for="game-title">Titre de la partie</label><input id="game-title" type="text" maxlength="80" required="" placeholder="Rallye de la maison"><button type="submit" class="btn primary">Créer la partie</button></form><p class="error" role="alert"></p></section><section class="card"><h2>Rejoindre une partie</h2><p class="hint">Le plus simple : scanne le QR code d'un objet. Sinon, tape le code de la partie (4 à 10 lettres ou chiffres).</p><form class="inline-form"><label for="game-code">Code de la partie</label><input id="game-code" type="text" maxlength="10" required="" autocapitalize="characters" autocomplete="off" placeholder="Ex. K7M2QX"><p class="error" role="alert"></p><button type="submit" class="btn">Rejoindre</button></form></section>"`);
    rememberOwned({ code: "AAAAAA", token: "t".repeat(30), title: "Ma soirée" });
    rememberPlayed({ code: "BBBBBB", title: "Chez Léa" });
    mountHome(root, { navigate });
    expect(root.innerHTML.replace(/profile-name-\d+/g, "profile-name-N")).toMatchInlineSnapshot(`"<h1>Réponds maintenant, découvre plus tard</h1><p class="lead">Un quiz d'objets réels : scanne le QR code posé près d'un objet, réponds, et découvre le résultat quand l'organisateur le dévoile.</p><section class="card"><h2>Organiser une partie</h2><form class="inline-form"><label for="game-title">Titre de la partie</label><input id="game-title" type="text" maxlength="80" required="" placeholder="Rallye de la maison"><button type="submit" class="btn primary">Créer la partie</button></form><p class="error" role="alert"></p></section><section class="card"><h2>Rejoindre une partie</h2><p class="hint">Le plus simple : scanne le QR code d'un objet. Sinon, tape le code de la partie (4 à 10 lettres ou chiffres).</p><form class="inline-form"><label for="game-code">Code de la partie</label><input id="game-code" type="text" maxlength="10" required="" autocapitalize="characters" autocomplete="off" placeholder="Ex. K7M2QX"><p class="error" role="alert"></p><button type="submit" class="btn">Rejoindre</button></form></section><section class="card"><h2>Mes parties organisées</h2><ul class="plain-list"><li><a href="#/admin/AAAAAA/tttttttttttttttttttttttttttttt">Ma soirée</a></li></ul></section><section class="card"><h2>Parties jouées</h2><ul class="plain-list"><li><a href="#/p/BBBBBB">Chez Léa</a></li></ul></section>"`);
  });
});
