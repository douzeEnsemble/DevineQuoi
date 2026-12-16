// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClientMessage } from "../../shared/types";
import { ownedGames } from "../lib/games";
import { fakeConnection } from "../test/fakeConnection";
import { adminQuestion, adminView, playerView } from "../test/factories";
import { isAdminView, mountAdmin } from "./admin";

const TOKEN = "t".repeat(43);
let root: HTMLElement;
let connection: ReturnType<typeof fakeConnection>;
const connect = vi.fn();

beforeEach(() => {
  document.body.innerHTML = '<div id="status" role="status"></div>';
  root = document.createElement("main");
  document.body.append(root);
  connection = fakeConnection();
  connect.mockReset().mockReturnValue(connection);
});
afterEach(() => localStorage.clear());

// Chaque page montée écoute « beforeunload » : on les démonte toutes entre deux tests.
const mounted: Array<() => void> = [];
afterEach(() => mounted.splice(0).forEach((stop) => stop()));

function mount() {
  const stop = mountAdmin(root, "ABC123", TOKEN, { navigate: vi.fn(), connect });
  mounted.push(stop);
  return stop;
}
const body = () => root.querySelector(".page-body")!;
const button = (label: string) => Array.from(body().querySelectorAll("button")).find((b) => b.textContent === label) as HTMLButtonElement;
const confirm = (label: string, confirmLabel: string) => {
  button(label).click();
  button(confirmLabel).click();
};
const texts = (selector: string) => Array.from(body().querySelectorAll(selector)).map((el) => el.textContent);

describe("connexion", () => {
  it("se présente avec le jeton d'organisateur et se déconnecte au nettoyage", () => {
    const stop = mount();
    expect(document.title).toBe("Organiser · DevineQuoi");
    expect(connect).toHaveBeenCalledExactlyOnceWith("ABC123", { type: "hello", adminToken: TOKEN });
    expect(connection.connect).toHaveBeenCalledOnce();
    stop();
    expect(connection.disconnect).toHaveBeenCalledOnce();
  });

  it("refuse un lien sans les droits : le serveur répond en vue de joueur", () => {
    mount();
    connection.emitView(playerView());
    expect(body().querySelector("h1")!.textContent).toBe("Lien d'organisateur invalide");
    expect(ownedGames()).toEqual([]);
  });

  it("reconnaît une vue d'organisateur", () => {
    expect(isAdminView(adminView())).toBe(true);
    expect(isAdminView(playerView())).toBe(false);
  });

  it("affiche l'erreur du serveur, la perte de connexion et la partie introuvable", () => {
    mount();
    connection.emitError("no_questions");
    expect(root.querySelector(".error")!.textContent).toBe("Ajoute au moins une question avant de démarrer.");
    connection.emitStatus(false);
    expect(root.querySelector(".hint")!.textContent).toBe("Connexion perdue, nouvelle tentative…");
    connection.emitStatus(true);
    expect(root.querySelector(".hint")!.textContent).toBe("");
    connection.emitGone();
    expect(body().querySelector("h1")!.textContent).toBe("Partie introuvable");
    expect(body().textContent).toContain("30 jours");
  });

  it("retient la partie et son jeton, et donne le lien d'organisateur à copier", () => {
    mount();
    connection.emitView(adminView({ title: "Ma soirée" }));
    expect(ownedGames()).toEqual([{ code: "ABC123", token: TOKEN, title: "Ma soirée" }]);
    expect(document.title).toBe("Ma soirée · Organiser · DevineQuoi");
    const owner = body().querySelector(".owner-link")!;
    expect(owner.querySelector("h2")!.textContent).toBe("Ton lien d'organisateur");
    expect(owner.textContent).toContain("Garde cette adresse : c'est la seule clé de la partie.");
    expect(owner.querySelector("code")!.textContent).toBe(`${location.origin}${location.pathname}#/admin/ABC123/${TOKEN}`);
    expect(owner.querySelector("details")).toBeNull();
    expect(body().children[1]).toBe(owner);
  });
});

describe("brouillon", () => {
  it("n'offre pas de démarrage sans question", () => {
    mount();
    connection.emitView(adminView());
    expect(body().querySelector("h1")!.textContent).toBe("Rallye");
    expect(texts("h2")).toEqual(["Ton lien d'organisateur", "Questions (0)"]);
    expect(button("Démarrer la partie")).toBeUndefined();
    expect(body().textContent).toContain("Ajoute au moins une question pour pouvoir démarrer.");
    expect(body().querySelector("form.editor")).not.toBeNull();
  });

  it("renomme la partie", () => {
    mount();
    connection.emitView(adminView());
    body().querySelector<HTMLInputElement>("#title")!.value = "Autre titre";
    const event = new Event("submit", { cancelable: true });
    body().querySelector("form.inline-form")!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "setTitle", title: "Autre titre" });
    expect(body().querySelector<HTMLInputElement>("#title")!.getAttribute("value")).toBe("Rallye");
  });

  it("liste les questions avec leur bonne réponse", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion(), adminQuestion({ id: "q2abcd9z", text: "Sondage ?", kind: "poll", correct: null })] }));
    expect(texts("h2")).toEqual(["Ton lien d'organisateur", "Questions (2)"]);
    const cards = body().querySelectorAll("ol.cards > li");
    expect(cards).toHaveLength(2);
    expect(cards[0].querySelector("p")!.textContent).toBe("Que voit-on ? Quiz");
    expect(Array.from(cards[0].querySelectorAll("ul li")).map((li) => li.textContent)).toEqual(["Un chat", "Un chien ✓ (bonne réponse)"]);
    expect(cards[1].querySelector("p")!.textContent).toBe("Sondage ? Sondage");
    expect(cards[1].textContent).not.toContain("✓");
  });

  it("ajoute une question au nom de l'éditeur", () => {
    mount();
    connection.emitView(adminView());
    const form = body().querySelector<HTMLFormElement>("form.editor")!;
    form.querySelector("textarea")!.value = "Q ?";
    const inputs = form.querySelectorAll<HTMLInputElement>('input[type="text"]');
    inputs[0].value = "A";
    inputs[0].dispatchEvent(new Event("input"));
    inputs[1].value = "B";
    inputs[1].dispatchEvent(new Event("input"));
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({
      type: "addQuestion",
      question: { id: expect.stringMatching(/^[a-z0-9]{8}$/), text: "Q ?", kind: "quiz", answers: ["A", "B"], correct: 0, shuffle: false },
    });
  });

  it("modifie une question existante", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion()] }));
    button("Modifier").click();
    expect(body().querySelector("form.editor h3")!.textContent).toBe("Modifier la question");
    body().querySelector("form.editor")!.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({
      type: "updateQuestion",
      question: { id: "q1abcd9z", text: "Que voit-on ?", kind: "quiz", answers: ["Un chat", "Un chien"], correct: 1, shuffle: false },
    });
  });

  it("garde l'éditeur et sa saisie quand la vue se rafraîchit", () => {
    mount();
    connection.emitView(adminView());
    const textarea = body().querySelector("textarea")!;
    textarea.value = "en cours";
    connection.emitView(adminView({ title: "Autre" }));
    expect(body().querySelector("textarea")).toBe(textarea);
    expect(body().querySelector("textarea")!.value).toBe("en cours");
  });

  it("supprime une question après confirmation", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion()] }));
    button("Supprimer").click();
    expect(connection.send).not.toHaveBeenCalled();
    button("Confirmer la suppression").click();
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "removeQuestion", id: "q1abcd9z" });
  });

  it("démarre la partie après confirmation et renvoie vers l'impression", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion()] }));
    expect(button("Démarrer la partie").className).toBe("btn primary");
    confirm("Démarrer la partie", "Confirmer : démarrer");
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "start" });
    expect(Array.from(body().querySelectorAll("a")).find((a) => a.textContent === "Imprimer les QR codes")!.getAttribute("href")).toBe(`#/print/ABC123/${TOKEN}`);
  });
});

describe("partie démarrée", () => {
  const started = (over = {}) =>
    adminView({
      started: true,
      questions: [adminQuestion({ counts: [1, 2], answered: 3 }), adminQuestion({ id: "q2abcd9z", text: "Fermée", closed: true, counts: [0, 1], answered: 1 }), adminQuestion({ id: "q3abcd9z", text: "Finie", closed: true, revealed: true, counts: [0, 0], answered: 0 })],
      players: [{ name: "Léa", answered: 2 }, { name: "Tom", answered: 1 }],
      leaderboard: [{ name: "Léa", points: 2 }, { name: "Tom", points: 0 }],
      ...over,
    });

  it("montre l'état de chaque question et ses décomptes", () => {
    mount();
    connection.emitView(started());
    expect(texts("ol.cards > li h3")).toEqual(["Que voit-on ?", "Fermée", "Finie"]);
    expect(texts("ol.cards > li > p")).toEqual(["Quiz Réponses ouvertes 3 réponses", "Quiz Réponses closes 1 réponse", "Quiz Dévoilée 0 réponse"]);
    expect(body().querySelectorAll("ol.cards > li")[0].querySelector(".is-correct")!.textContent).toContain("2 (67 %)");
  });

  it("n'offre que les actions encore possibles pour chaque question", () => {
    mount();
    connection.emitView(started());
    const actions = Array.from(body().querySelectorAll("ol.cards > li")).map((card) => Array.from(card.querySelectorAll(".actions button")).map((b) => b.textContent));
    expect(actions).toEqual([["Clore les réponses", "Dévoiler"], ["Dévoiler"], []]);
  });

  it("clôt, dévoile, dévoile tout et ouvre le classement après confirmation", () => {
    mount();
    connection.emitView(started());
    const card = body().querySelectorAll("ol.cards > li")[0];
    const press = (label: string, confirmLabel: string) => {
      Array.from(card.querySelectorAll("button")).find((b) => b.textContent === label)!.click();
      Array.from(card.querySelectorAll("button")).find((b) => b.textContent === confirmLabel)!.click();
    };
    press("Clore les réponses", "Confirmer : clore");
    press("Dévoiler", "Confirmer : dévoiler");
    confirm("Tout dévoiler", "Confirmer : tout dévoiler");
    confirm("Ouvrir le classement", "Confirmer : ouvrir");
    expect(connection.send.mock.calls.map(([msg]) => msg)).toEqual([
      { type: "closeQuestion", id: "q1abcd9z" },
      { type: "revealQuestion", id: "q1abcd9z" },
      { type: "revealAll" },
      { type: "openLeaderboard" },
    ]);
  });

  it("dit que le classement est ouvert", () => {
    mount();
    connection.emitView(started({ leaderboardOpen: true }));
    expect(button("Ouvrir le classement")).toBeUndefined();
    expect(body().textContent).toContain("Classement ouvert aux joueurs");
  });

  it("liste les joueurs et en exclut un après confirmation", () => {
    mount();
    connection.emitView(started());
    expect(body().textContent).toContain("Joueurs (2)");
    expect(texts("ul.plain-list > li").map((t) => t!.replace(/Exclure$/, ""))).toEqual(["Léa · 2 réponses ", "Tom · 1 réponse "]);
    Array.from(body().querySelectorAll("ul.plain-list > li button"))[1].dispatchEvent(new Event("click"));
    button("Confirmer l'exclusion").click();
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "kickPlayer", name: "Tom" });
  });

  it("montre le classement et les cas sans joueur", () => {
    mount();
    connection.emitView(started());
    expect(texts("ol:not(.cards) > li")).toEqual(["Léa : 2", "Tom : 0"]);
    connection.emitView(started({ players: [], leaderboard: [] }));
    expect(body().textContent).toContain("Personne n'a encore rejoint la partie.");
    expect(body().textContent).toContain("Aucun joueur pour l'instant.");
  });

  it("donne le lien et le QR code de la partie et de chaque question", () => {
    mount();
    connection.emitView(started());
    const blocks = body().querySelectorAll("details.link-block");
    expect(blocks).toHaveLength(4);
    expect(blocks[0].querySelector("summary")!.textContent).toBe("Lien et QR code de la partie");
    expect(blocks[0].querySelector("code")!.textContent).toBe(`${location.origin}${location.pathname}#/p/ABC123`);
    expect(blocks[1].querySelector("code")!.textContent).toBe(`${location.origin}${location.pathname}#/q/ABC123/q1abcd9z`);
    expect(blocks[1].querySelector(".qr")!.getAttribute("aria-label")).toBe("QR code : Lien et QR code de la question");
  });

  it("copie un lien et l'annonce, ou explique l'échec", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mount();
    connection.emitView(started());
    const copy = body().querySelector<HTMLButtonElement>("details.link-block button")!;
    copy.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(writeText).toHaveBeenCalledExactlyOnceWith(`${location.origin}${location.pathname}#/p/ABC123`);
    expect(document.getElementById("status")!.textContent).toBe("Lien copié.");
    writeText.mockRejectedValue(new Error("refusé"));
    copy.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.getElementById("status")!.textContent).toBe("Copie impossible : sélectionne le lien et copie-le à la main.");
  });
});

describe("structure", () => {
  const html = () => body().innerHTML.replace(/profile-name-\d+/g, "profile-name-N").replace(/class="qr"[^>]*>/g, 'class="qr">');
  it("a une structure exacte en brouillon et en partie", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion(), adminQuestion({ id: "q2abcd9z", text: "Sondage ?", kind: "poll", correct: null })] }));
    expect(html()).toMatchInlineSnapshot(`"<h1>Rallye</h1><section class="owner-link"><h2>Ton lien d'organisateur</h2><p class="hint">Garde cette adresse : c'est la seule clé de la partie. Qui la possède peut tout modifier.</p><p><code>http://localhost:3000/#/admin/ABC123/ttttttttttttttttttttttttttttttttttttttttttt</code></p><button type="button" class="btn">Copier le lien d'organisateur</button></section><form class="inline-form"><label for="title">Titre de la partie</label><input id="title" type="text" maxlength="80" value="Rallye" required=""><button type="submit" class="btn">Renommer</button></form><p class="hint">Une fois la partie démarrée, les questions ne se modifient plus.</p><h2>Questions (2)</h2><ol class="cards"><li class="card"><p><strong>Que voit-on ?</strong> <span class="badge">Quiz</span></p><ul><li>Un chat</li><li>Un chien ✓ (bonne réponse)</li></ul><div class="actions"><button type="button" class="btn">Modifier</button><button type="button" class="btn">Copier</button><button type="button" class="btn">Supprimer</button></div></li><li class="card"><p><strong>Sondage ?</strong> <span class="badge">Sondage</span></p><ul><li>Un chat</li><li>Un chien</li></ul><div class="actions"><button type="button" class="btn">Modifier</button><button type="button" class="btn">Copier</button><button type="button" class="btn">Supprimer</button></div></li></ol><div class="editor-wrap"><button type="button" class="btn">Ajouter une question</button><form class="editor" novalidate="" hidden=""><h3>Nouvelle question</h3><label for="q-text">Question</label><textarea id="q-text" rows="2" maxlength="200" required=""></textarea><label for="q-kind">Type</label><select id="q-kind"><option value="quiz">Quiz (une bonne réponse)</option><option value="poll">Sondage (pas de bonne réponse)</option></select><fieldset><legend>Réponses proposées</legend><div class="answer-rows"><div class="answer-row"><input type="radio" name="q-correct" aria-label="La réponse 1 est la bonne" checked=""><input type="text" aria-label="Réponse 1" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 1" disabled="">✕</button></div><div class="answer-row"><input type="radio" name="q-correct" aria-label="La réponse 2 est la bonne"><input type="text" aria-label="Réponse 2" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 2" disabled="">✕</button></div></div><button type="button" class="btn">Ajouter une réponse</button></fieldset><label class="check" for="q-shuffle"><input id="q-shuffle" type="checkbox"><span>Mélanger l'ordre des réponses, différemment pour chaque joueur</span></label><p class="warning" role="status"></p><p class="error" role="alert"></p><div class="actions"><button type="submit" class="btn primary">Ajouter la question</button><button type="button" class="btn">Annuler</button></div></form></div><button type="button" class="btn primary">Démarrer la partie</button><p><a href="#/print/ABC123/ttttttttttttttttttttttttttttttttttttttttttt">Imprimer les QR codes</a></p>"`);
    connection.emitView(adminView({ started: true, leaderboardOpen: true, questions: [adminQuestion({ counts: [1, 0], answered: 1 })], players: [{ name: "Léa", answered: 1 }], leaderboard: [{ name: "Léa", points: 1 }] }));
    expect(html()).toMatchInlineSnapshot(`"<h1>Rallye</h1><section class="owner-link"><h2>Ton lien d'organisateur</h2><p class="hint">Garde cette adresse : c'est la seule clé de la partie. Qui la possède peut tout modifier.</p><p><code>http://localhost:3000/#/admin/ABC123/ttttttttttttttttttttttttttttttttttttttttttt</code></p><button type="button" class="btn">Copier le lien d'organisateur</button></section><div class="actions"><button type="button" class="btn">Tout dévoiler</button><span class="badge">Classement ouvert aux joueurs</span><a class="btn" href="#/print/ABC123/ttttttttttttttttttttttttttttttttttttttttttt">Imprimer les QR codes</a></div><details class="link-block"><summary>Lien et QR code de la partie</summary><div class="qr"></div><p><code>http://localhost:3000/#/p/ABC123</code></p><button type="button" class="btn">Copier le lien</button></details><h2>Questions</h2><ol class="cards"><li class="card"><h3>Que voit-on ?</h3><p><span class="badge">Quiz</span> <span class="badge">Réponses ouvertes</span> 1 réponse</p><ul class="results"><li class="result"><span class="result-label">Un chat</span><span class="result-bar" style="--w:100%" aria-hidden="true"></span><span class="result-count">1 (100 %)</span></li><li class="result is-correct"><span class="result-label">Un chien</span><span class="badge">✓ Bonne réponse</span><span class="result-bar" style="--w:0%" aria-hidden="true"></span><span class="result-count">0 (0 %)</span></li></ul><div class="actions"><button type="button" class="btn">Clore les réponses</button><button type="button" class="btn primary">Dévoiler</button></div><details class="link-block"><summary>Lien et QR code de la question</summary><div class="qr"></div><p><code>http://localhost:3000/#/q/ABC123/q1abcd9z</code></p><button type="button" class="btn">Copier le lien</button></details></li></ol><h2>Joueurs (1)</h2><ul class="plain-list"><li>Léa · 1 réponse <button type="button" class="btn">Exclure</button></li></ul><h2>Classement</h2><ol><li>Léa : 1</li></ol>"`);
    connection.emitView(adminView({ started: true }));
    expect(html()).toMatchInlineSnapshot(`"<h1>Rallye</h1><section class="owner-link"><h2>Ton lien d'organisateur</h2><p class="hint">Garde cette adresse : c'est la seule clé de la partie. Qui la possède peut tout modifier.</p><p><code>http://localhost:3000/#/admin/ABC123/ttttttttttttttttttttttttttttttttttttttttttt</code></p><button type="button" class="btn">Copier le lien d'organisateur</button></section><div class="actions"><button type="button" class="btn">Tout dévoiler</button><button type="button" class="btn">Ouvrir le classement</button><a class="btn" href="#/print/ABC123/ttttttttttttttttttttttttttttttttttttttttttt">Imprimer les QR codes</a></div><details class="link-block"><summary>Lien et QR code de la partie</summary><div class="qr"></div><p><code>http://localhost:3000/#/p/ABC123</code></p><button type="button" class="btn">Copier le lien</button></details><h2>Questions</h2><ol class="cards"></ol><h2>Joueurs (0)</h2><p class="hint">Personne n'a encore rejoint la partie.</p><h2>Classement</h2><p class="hint">Aucun joueur pour l'instant.</p>"`);
  });
});

describe("pages d'erreur et lien d'organisateur", () => {
  it("a une structure exacte : lien invalide, partie introuvable, brouillon vide", () => {
    mount();
    connection.emitView(playerView());
    expect(root.innerHTML).toMatchInlineSnapshot(`"<div class="page-body"><h1>Lien d'organisateur invalide</h1><p>Ce lien ne donne pas la main sur la partie. Utilise celui que tu as reçu à la création.</p><a href="#/">Retour à l'accueil</a></div><p class="error" role="alert"></p><p class="hint" role="status"></p>"`);
    connection.emitGone();
    expect(body().innerHTML).toMatchInlineSnapshot(`"<h1>Partie introuvable</h1><p>Elle a peut-être été supprimée (les parties disparaissent 30 jours après leur dernière activité).</p><a href="#/">Retour à l'accueil</a>"`);
    connection.emitView(adminView());
    expect(root.innerHTML.replace(/profile-name-\d+/g, "N")).toMatchInlineSnapshot(`"<div class="page-body"><h1>Rallye</h1><section class="owner-link"><h2>Ton lien d'organisateur</h2><p class="hint">Garde cette adresse : c'est la seule clé de la partie. Qui la possède peut tout modifier.</p><p><code>http://localhost:3000/#/admin/ABC123/ttttttttttttttttttttttttttttttttttttttttttt</code></p><button type="button" class="btn">Copier le lien d'organisateur</button></section><form class="inline-form"><label for="title">Titre de la partie</label><input id="title" type="text" maxlength="80" value="Rallye" required=""><button type="submit" class="btn">Renommer</button></form><p class="hint">Une fois la partie démarrée, les questions ne se modifient plus.</p><h2>Questions (0)</h2><ol class="cards"></ol><div class="editor-wrap"><button type="button" class="btn" hidden="">Ajouter une question</button><form class="editor" novalidate=""><h3>Nouvelle question</h3><label for="q-text">Question</label><textarea id="q-text" rows="2" maxlength="200" required=""></textarea><label for="q-kind">Type</label><select id="q-kind"><option value="quiz">Quiz (une bonne réponse)</option><option value="poll">Sondage (pas de bonne réponse)</option></select><fieldset><legend>Réponses proposées</legend><div class="answer-rows"><div class="answer-row"><input type="radio" name="q-correct" aria-label="La réponse 1 est la bonne" checked=""><input type="text" aria-label="Réponse 1" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 1" disabled="">✕</button></div><div class="answer-row"><input type="radio" name="q-correct" aria-label="La réponse 2 est la bonne"><input type="text" aria-label="Réponse 2" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 2" disabled="">✕</button></div></div><button type="button" class="btn">Ajouter une réponse</button></fieldset><label class="check" for="q-shuffle"><input id="q-shuffle" type="checkbox"><span>Mélanger l'ordre des réponses, différemment pour chaque joueur</span></label><p class="warning" role="status"></p><p class="error" role="alert"></p><div class="actions"><button type="submit" class="btn primary">Ajouter la question</button><button type="button" class="btn">Annuler</button></div></form></div><p class="hint">Ajoute au moins une question pour pouvoir démarrer.</p><p><a href="#/print/ABC123/ttttttttttttttttttttttttttttttttttttttttttt">Imprimer les QR codes</a></p></div><p class="error" role="alert"></p><p class="hint" role="status"></p>"`);
  });

  it("copie le lien d'organisateur complet", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mount();
    connection.emitView(adminView());
    const copy = Array.from(body().querySelectorAll("button")).find((b) => b.textContent === "Copier le lien d'organisateur")!;
    copy.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(writeText).toHaveBeenCalledExactlyOnceWith(`${location.origin}${location.pathname}#/admin/ABC123/${TOKEN}`);
  });
});

describe("lien d'organisateur", () => {
  it("reste visible en partie démarrée, sous le titre, et se copie", () => {
    mount();
    connection.emitView(adminView({ started: true, questions: [adminQuestion()] }));
    const owner = body().querySelector(".owner-link")!;
    expect(body().children[1]).toBe(owner);
    expect(owner.querySelector("code")!.textContent).toContain(`#/admin/ABC123/${TOKEN}`);
    expect(button("Copier le lien d'organisateur")).toBeDefined();
  });
});

const sentQuestion = () => (connection.send.mock.calls[0][0] as Extract<ClientMessage, { type: "addQuestion" }>).question;

describe("copier une question", () => {
  it("ajoute une copie sous un nouvel identifiant, réponses et réglages compris", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ text: "Sondage ?", kind: "poll", correct: null, answers: ["A", "B", "C"], shuffle: true })] }));
    button("Copier").click();
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({
      type: "addQuestion",
      question: { id: expect.stringMatching(/^[a-z0-9]{8}$/), text: "Sondage ?", kind: "poll", answers: ["A", "B", "C"], correct: null, shuffle: true },
    });
    expect(sentQuestion().id).not.toBe("q1abcd9z");
  });

  it("copie un quiz avec sa bonne réponse, sans toucher à l'original", () => {
    mount();
    const original = adminQuestion();
    connection.emitView(adminView({ questions: [original] }));
    button("Copier").click();
    expect(sentQuestion()).toMatchObject({ kind: "quiz", correct: 1, shuffle: false, answers: ["Un chat", "Un chien"] });
    expect(sentQuestion().answers).not.toBe(original.answers);
  });

  it("indique les questions à réponses mélangées", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ shuffle: true }), adminQuestion({ id: "q2abcd9z" })] }));
    const cards = body().querySelectorAll("ol.cards > li");
    expect(Array.from(cards[0].querySelectorAll(".badge")).map((b) => b.textContent)).toEqual(["Quiz", "Réponses mélangées"]);
    expect(Array.from(cards[1].querySelectorAll(".badge")).map((b) => b.textContent)).toEqual(["Quiz"]);
  });
});

describe("formulaire d'une nouvelle question", () => {
  it("est ouvert sans question, replié derrière un bouton dès qu'il y en a une", () => {
    mount();
    connection.emitView(adminView());
    expect(body().querySelector<HTMLFormElement>("form.editor")!.hidden).toBe(false);
    connection.emitView(adminView({ questions: [adminQuestion()] }));
    expect(body().querySelector<HTMLFormElement>("form.editor")!.hidden).toBe(true);
    button("Ajouter une question").click();
    expect(body().querySelector<HTMLFormElement>("form.editor")!.hidden).toBe(false);
    connection.emitView(adminView({ title: "Autre", questions: [adminQuestion()] }));
    expect(body().querySelector<HTMLFormElement>("form.editor")!.hidden).toBe(false);
  });
});

describe("question non enregistrée", () => {
  const typeQuestion = () => {
    const textarea = body().querySelector("textarea")!;
    textarea.value = "À moitié saisie";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  };

  it("empêche de démarrer et dit pourquoi", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion()] }));
    button("Ajouter une question").click();
    typeQuestion();
    confirm("Démarrer la partie", "Confirmer : démarrer");
    expect(connection.send).not.toHaveBeenCalled();
    expect(root.querySelector(":scope > .error")!.textContent).toBe("Une question n'est pas enregistrée : enregistre-la ou annule-la avant de démarrer.");
  });

  it("démarre normalement une fois la saisie annulée, et efface le message", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion()] }));
    button("Ajouter une question").click();
    typeQuestion();
    confirm("Démarrer la partie", "Confirmer : démarrer");
    button("Annuler").click();
    confirm("Démarrer la partie", "Confirmer : démarrer");
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "start" });
    expect(root.querySelector(":scope > .error")!.textContent).toBe("");
  });

  it("demande confirmation au navigateur avant de quitter la page", () => {
    const stop = mount();
    connection.emitView(adminView());
    const leave = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leave()).toBe(false);
    typeQuestion();
    expect(leave()).toBe(true);
    stop();
    expect(leave()).toBe(false);
  });
});
