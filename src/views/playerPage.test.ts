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
    // Un coup d'œil de spectateur, pour dire quelle partie on rejoint ; rien n'est inscrit.
    expect(connect).toHaveBeenCalledExactlyOnceWith("ABC123", { type: "hello" });
    root.querySelector("input")!.value = "Léa";
    root.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    const profile = currentProfile()!;
    expect(profile.name).toBe("Léa");
    expect(connection.disconnect).toHaveBeenCalledOnce();
    expect(connect).toHaveBeenLastCalledWith("ABC123", { type: "hello", playerId: profile.id });
    expect(connection.connect).toHaveBeenCalledTimes(2);
    expect(root.querySelector("h1")).toBeNull();
  });

  it("dit quelle partie on rejoint, une fois connue", () => {
    mount();
    expect(root.querySelector(".hint")!.textContent).toBe("Tu rejoins la partie ABC123.");
    connection.emitView(playerView({ title: "Rallye du jardin" }));
    expect(root.querySelector(".hint")!.textContent).toBe("Tu rejoins « Rallye du jardin » (partie ABC123).");
  });

  it("explique le déroulé à l'arrivée", () => {
    mount();
    expect(Array.from(root.querySelectorAll("p.hint")).map((p) => p.textContent)).toContain("Ensuite, tu réponds à chaque question en scannant son objet ; l'organisateur dévoile les résultats plus tard. Si on te redemande ton pseudo à un autre scan, remets le même (majuscules ou minuscules, peu importe).");
  });

  it("prévient tout de suite si la partie n'existe pas", () => {
    mount();
    connection.emitGone();
    expect(root.querySelector("h1")!.textContent).toBe("Partie introuvable");
    expect(document.title).toBe("Partie introuvable · DevineQuoi");
    expect(root.innerHTML).toBe('<h1>Partie introuvable</h1><p>Vérifie le code ou rescanne le QR code.</p><a href="#/">Retour à l\'accueil</a>');
  });

  it("coupe le coup d'œil au nettoyage", () => {
    mount()();
    expect(connection.disconnect).toHaveBeenCalledOnce();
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

  it("garde en haut de page l'avis d'une réponse effacée, jusqu'à ce qu'on réponde de nouveau", () => {
    mount();
    connection.emitView(playerView({ questions: [playerQuestion({ text: "Que voit-on ?", choice: 1 })] }));
    const notice = () => root.querySelector(".warning")!.textContent;
    expect(notice()).toBe("");
    connection.emitView(playerView({ questions: [playerQuestion({ text: "Que voit-on ?", choice: null })] }));
    expect(notice()).toBe("L'organisateur a rouvert ta réponse : réponds de nouveau à « Que voit-on ? ».");
    connection.emitView(playerView({ title: "Autre", questions: [playerQuestion({ text: "Que voit-on ?", choice: null })] }));
    expect(notice()).toContain("réponds de nouveau");
    connection.emitView(playerView({ questions: [playerQuestion({ text: "Que voit-on ?", choice: 0 })] }));
    expect(notice()).toBe("");
    // Une question fermée entre-temps ne se répond plus : l'avis tombe aussi.
    connection.emitView(playerView({ questions: [playerQuestion({ text: "Que voit-on ?", choice: null })] }));
    expect(notice()).toContain("réponds de nouveau");
    connection.emitView(playerView({ questions: [playerQuestion({ text: "Que voit-on ?", choice: null, closed: true })] }));
    expect(notice()).toBe("");
  });

  it("nomme chaque question rouverte, séparées par des virgules", () => {
    mount();
    const two = (a: number | null, b: number | null) => playerView({ questions: [playerQuestion({ text: "A ?", choice: a }), playerQuestion({ id: "q2abcd9z", text: "B ?", choice: b })] });
    connection.emitView(two(0, 1));
    connection.emitView(two(null, null));
    expect(root.querySelector(".warning")!.textContent).toBe("L'organisateur a rouvert ta réponse : réponds de nouveau à « A ? », « B ? ».");
  });

  it("place le bandeau sous la page, pour qu'il ne la pousse jamais", () => {
    mount();
    connection.emitView(playerView());
    expect(Array.from(root.children).slice(1, 3).map((child) => child.className)).toEqual(["page-body", "banner-slot"]);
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
    // Sans bandeau pour le dire, l'annonce est lue en entier ; avec un bandeau, elle est discrète.
    expect(document.getElementById("status")!.classList.contains("quiet")).toBe(false);
  });

  it("annonce discrètement un dévoilement quand un bandeau le montre déjà", () => {
    mountPlayerPage(root, { code: "ABC123", deps: { navigate: vi.fn(), connect }, title: () => "T", key, body, banner: () => h("a", {}, "b") });
    connection.emitView(playerView({ questions: [playerQuestion()] }));
    connection.emitView(playerView({ title: "R2", questions: [playerQuestion({ revealed: true, text: "Nouvelle" })] }));
    expect(document.getElementById("status")!.classList.contains("quiet")).toBe(true);
  });

  it("affiche l'erreur du serveur en français", () => {
    mount();
    connection.emitError("closed");
    expect(root.querySelector(".error")!.textContent).toBe("Les réponses à cette question sont fermées.");
    expect(root.querySelector(".error")!.getAttribute("role")).toBe("alert");
  });

  it("signale une réponse que le serveur n'a pas enregistrée, avec de quoi la renvoyer", () => {
    mount();
    const retry = vi.fn();
    connection.emitUnconfirmed({ key: "answer:q1abcd9z", label: "Ta réponse n'a pas été enregistrée.", retry });
    const alert = root.querySelector(".unconfirmed p")!;
    expect(alert.firstChild!.textContent).toBe("Ta réponse n'a pas été enregistrée.");
    (alert.querySelector("button") as HTMLButtonElement).click();
    expect(retry).toHaveBeenCalledTimes(1);
    connection.emitConfirmed("answer:q1abcd9z");
    expect(root.querySelector(".unconfirmed p")).toBeNull();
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
    expect(root.innerHTML.replace(/profile-name-\d+/g, "profile-name-N")).toMatchInlineSnapshot(`"<h1>Bienvenue !</h1><p class="hint">Tu rejoins la partie ABC123.</p><p>Choisis un prénom ou un pseudo : tous les joueurs le verront, et il apparaîtra dans le classement.</p><p class="hint">Ensuite, tu réponds à chaque question en scannant son objet ; l'organisateur dévoile les résultats plus tard. Si on te redemande ton pseudo à un autre scan, remets le même (majuscules ou minuscules, peu importe).</p><form class="inline-form" novalidate=""><label for="profile-name-N">Ton prénom ou ton pseudo</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Jouer</button></form>"`);
    addProfile("Léa");
    mount();
    expect(root.innerHTML.replace(/profile-name-\d+/g, "profile-name-N")).toMatchInlineSnapshot(`"<p class="warning" role="status"></p><div class="page-body"></div><div class="banner-slot"></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p><details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitStatus(false);
    connection.emitError("full");
    expect(root.innerHTML.replace(/profile-name-\d+/g, "profile-name-N")).toMatchInlineSnapshot(`"<p class="warning" role="status"></p><div class="page-body"></div><div class="banner-slot"></div><p class="error" role="alert">La partie est complète.</p><div class="unconfirmed"></div><p class="hint" role="status">Connexion perdue, nouvelle tentative…</p><details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    connection.emitGone();
    expect(root.querySelector(".page-body")!.innerHTML).toMatchInlineSnapshot(`"<h1>Partie introuvable</h1><p>Vérifie le code ou rescanne le QR code.</p><a href="#/">Retour à l'accueil</a>"`);
  });
});
