// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { h } from "../lib/dom";
import { playedGames } from "../lib/games";
import { addProfile, currentProfile, listProfiles } from "../lib/profiles";
import { fakeConnection } from "../test/fakeConnection";
import { playerQuestion, playerView } from "../test/factories";
import { mountPlayerPage } from "./playerPage";

let root: HTMLElement;
let connection: ReturnType<typeof fakeConnection>;
const connect = vi.fn();
const body = vi.fn();
const key = vi.fn();

function mount() {
  return mountPlayerPage(root, {
    code: "ABC123",
    deps: { navigate: vi.fn(), connect },
    title: (view) => `Titre ${view.title}`,
    key,
    body,
  });
}

beforeEach(() => {
  document.body.innerHTML = '<div id="status" role="status"></div>';
  root = document.createElement("main");
  document.body.append(root);
  connection = fakeConnection();
  connect.mockReset().mockReturnValue(connection);
  body.mockReset().mockImplementation((view) => [h("h1", {}, `Corps ${view.title}`)]);
  key.mockReset().mockImplementation((view) => view.title);
});
afterEach(() => localStorage.clear());

describe("sans profil", () => {
  it("demande un pseudo, puis se connecte avec le profil créé", () => {
    mount();
    expect(document.title).toBe("Jouer · DevineQuoi");
    expect(root.querySelector("h1")!.textContent).toBe("Bienvenue !");
    expect(connect).not.toHaveBeenCalled();
    root.querySelector("input")!.value = "Léa";
    root.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    const profile = currentProfile()!;
    expect(profile.name).toBe("Léa");
    expect(connect).toHaveBeenCalledExactlyOnceWith("ABC123", { type: "hello", playerId: profile.id });
    expect(connection.connect).toHaveBeenCalledOnce();
    expect(root.querySelector("h1")).toBeNull();
  });

  it("rend une fonction de nettoyage sans effet", () => {
    expect(mount()()).toBeUndefined();
  });
});

describe("avec un profil", () => {
  beforeEach(() => addProfile("Léa"));

  it("se connecte en joueur et coupe la connexion au nettoyage", () => {
    const stop = mount();
    expect(connect).toHaveBeenCalledExactlyOnceWith("ABC123", { type: "hello", playerId: currentProfile()!.id });
    stop();
    expect(connection.disconnect).toHaveBeenCalledOnce();
  });

  it("affiche le corps de la page, le titre du document et mémorise la partie", () => {
    mount();
    connection.emitView(playerView({ title: "Rallye" }));
    expect(root.querySelector("h1")!.textContent).toBe("Corps Rallye");
    expect(document.title).toBe("Titre Rallye · DevineQuoi");
    expect(playedGames()).toEqual([{ code: "ABC123", title: "Rallye" }]);
    expect(body).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ title: "Rallye" }), expect.objectContaining({ profile: currentProfile() }));
  });

  it("transmet les messages à la connexion", () => {
    body.mockImplementation((_view, { send }) => {
      send({ type: "start" });
      return [];
    });
    mount();
    connection.emitView(playerView());
    expect(connection.send).toHaveBeenCalledWith({ type: "start" });
  });

  it("inscrit le joueur dès que la partie a démarré", () => {
    mount();
    connection.emitView(playerView({ me: null }));
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "join", playerId: currentProfile()!.id, name: "Léa" });
  });

  it("ne reconstruit pas la page tant que la clé ne change pas", () => {
    mount();
    connection.emitView(playerView({ title: "A" }));
    const first = root.querySelector("h1");
    connection.emitView(playerView({ title: "A", me: "Autre" }));
    expect(root.querySelector("h1")).toBe(first);
    expect(body).toHaveBeenCalledOnce();
    connection.emitView(playerView({ title: "B" }));
    expect(root.querySelector("h1")!.textContent).toBe("Corps B");
    expect(body).toHaveBeenCalledTimes(2);
  });

  it("annonce chaque question dévoilée depuis la vue précédente, pas à la première vue", () => {
    mount();
    connection.emitView(playerView({ questions: [playerQuestion({ revealed: true, text: "Déjà là" })] }));
    expect(document.getElementById("status")!.textContent).toBe("");
    connection.emitView(playerView({ title: "Rallye 2", questions: [playerQuestion({ revealed: true, text: "Déjà là" }), playerQuestion({ id: "q2abcd9z", revealed: true, text: "Nouvelle" })] }));
    expect(document.getElementById("status")!.textContent).toBe("Résultat dévoilé : Nouvelle");
  });

  it("affiche l'erreur du serveur en français", () => {
    mount();
    connection.emitError("closed");
    expect(root.querySelector(".error")!.textContent).toBe("Les réponses à cette question sont closes.");
    expect(root.querySelector(".error")!.getAttribute("role")).toBe("alert");
  });

  it("signale la perte de connexion puis son retour", () => {
    mount();
    connection.emitStatus(false);
    expect(root.querySelector(".hint")!.textContent).toBe("Connexion perdue, nouvelle tentative…");
    connection.emitStatus(true);
    expect(root.querySelector(".hint")!.textContent).toBe("");
  });

  it("dit que la partie est introuvable", () => {
    mount();
    connection.emitGone();
    expect(document.title).toBe("Partie introuvable · DevineQuoi");
    expect(root.querySelector("h1")!.textContent).toBe("Partie introuvable");
    expect(root.querySelector("a")!.getAttribute("href")).toBe("#/");
  });

  it("propose de changer de joueur, ce qui reconnecte avec l'autre profil", () => {
    const léa = currentProfile()!;
    mount();
    root.querySelector<HTMLInputElement>(".switcher input")!.value = "Tom";
    root.querySelector(".switcher form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    const tom = currentProfile()!;
    expect(tom.name).toBe("Tom");
    expect(listProfiles()).toHaveLength(2);
    expect(connection.disconnect).toHaveBeenCalledOnce();
    expect(connect).toHaveBeenLastCalledWith("ABC123", { type: "hello", playerId: tom.id });

    root.querySelector<HTMLButtonElement>(".switcher li button")!.click();
    expect(currentProfile()).toEqual(léa);
    expect(connect).toHaveBeenLastCalledWith("ABC123", { type: "hello", playerId: léa.id });
    expect(connection.disconnect).toHaveBeenCalledTimes(2);
  });
});

describe("structure", () => {
  it("a une structure exacte : accueil du joueur, page connectée, partie introuvable", () => {
    mount();
    expect(root.innerHTML.replace(/profile-name-\d+/g, "profile-name-N")).toMatchInlineSnapshot(`"<h1>Bienvenue !</h1><p>Choisis un prénom ou un pseudo : il apparaîtra dans le classement.</p><form class="inline-form"><label for="profile-name-N">Ton prénom ou ton pseudo</label><input id="profile-name-N" type="text" maxlength="24" required="" autocomplete="nickname"><button type="submit" class="btn primary">Jouer</button></form>"`);
    addProfile("Léa");
    mount();
    expect(root.innerHTML.replace(/profile-name-\d+/g, "profile-name-N")).toMatchInlineSnapshot(`"<div class="page-body"></div><p class="error" role="alert"></p><p class="hint" role="status"></p><details class="switcher"><summary>Tu joues en tant que Léa</summary><form class="inline-form"><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" required="" autocomplete="nickname"><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitStatus(false);
    connection.emitError("full");
    expect(root.innerHTML.replace(/profile-name-\d+/g, "profile-name-N")).toMatchInlineSnapshot(`"<div class="page-body"></div><p class="error" role="alert">La partie est complète.</p><p class="hint" role="status">Connexion perdue, nouvelle tentative…</p><details class="switcher"><summary>Tu joues en tant que Léa</summary><form class="inline-form"><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" required="" autocomplete="nickname"><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitGone();
    expect(root.querySelector(".page-body")!.innerHTML).toMatchInlineSnapshot(`"<h1>Partie introuvable</h1><p>Vérifie le code ou rescanne le QR code.</p><a href="#/">Retour à l'accueil</a>"`);
  });
});
