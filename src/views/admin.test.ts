// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClientMessage } from "../../shared/types";
import { createGame } from "../lib/api";
import { ownedGames, rememberOwned } from "../lib/games";
import { ownerKeySaved } from "../lib/memo";
import { fakeConnection } from "../test/fakeConnection";
import { adminPlayer, adminQuestion, adminView, playerView } from "../test/factories";
import { CONFIRM_DELAY_MS } from "../components/confirmButton";
import { COPIED_MS, isAdminView, mountAdmin } from "./admin";

vi.mock("../lib/api", () => ({ createGame: vi.fn() }));

const TOKEN = "t".repeat(43);
const navigate = vi.fn();
let root: HTMLElement;
let connection: ReturnType<typeof fakeConnection>;
const connect = vi.fn();

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  navigate.mockReset();
  vi.mocked(createGame).mockReset();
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
  const stop = mountAdmin(root, "ABC123", TOKEN, { navigate, connect });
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

  it("signale une modification que le serveur n'a pas enregistrée, avec de quoi la renvoyer", () => {
    mount();
    const retry = vi.fn();
    connection.emitUnconfirmed({ key: "setTitle", label: "Le titre n'a pas été enregistré.", retry });
    const alert = root.querySelector(".unconfirmed p")!;
    expect(alert.firstChild!.textContent).toBe("Le titre n'a pas été enregistré.");
    (alert.querySelector("button") as HTMLButtonElement).click();
    expect(retry).toHaveBeenCalledTimes(1);
    connection.emitConfirmed("setTitle");
    expect(root.querySelector(".unconfirmed p")).toBeNull();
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
    expect(owner.tagName).toBe("DETAILS");
    expect(owner.querySelector("summary")!.textContent).toBe("Ton lien d'organisateur (la seule clé de la partie)");
    expect(owner.textContent).toContain("Seule clé de la partie : perdue, tu perds la main.");
    expect(owner.querySelector("code")!.textContent).toBe(`${location.origin}${location.pathname}#/admin/ABC123/${TOKEN}`);
    // Même présentation avant et après le démarrage : replié, juste sous le code de la partie.
    expect(body().children[2]).toBe(owner);
  });
});

describe("brouillon", () => {
  it("n'offre pas de démarrage sans question", () => {
    mount();
    connection.emitView(adminView());
    expect(body().querySelector("h1")!.textContent).toBe("Rallye");
    expect(texts("h2")).toEqual(["Réglages", "Dupliquer", "Supprimer"]);
    expect(button("Démarrer la partie")).toBeUndefined();
    expect(body().querySelector(".next-bar")).toBeNull();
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

  it("règle la navigation des joueurs, en brouillon comme en partie", () => {
    mount();
    for (const started of [false, true]) {
      connection.send.mockClear();
      connection.emitView(adminView({ started, navigation: false, questions: started ? [adminQuestion()] : [] }));
      const box = body().querySelector<HTMLInputElement>("#navigation")!;
      expect(box.checked).toBe(false);
      expect(body().querySelector("label[for=navigation]")!.textContent).toBe("Les joueurs peuvent passer d'une question à l'autre");
      box.checked = true;
      box.dispatchEvent(new Event("change"));
      expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "setNavigation", allowed: true });
    }
    connection.emitView(adminView({ navigation: true }));
    expect(body().querySelector<HTMLInputElement>("#navigation")!.checked).toBe(true);
  });

  it("résume chaque question en une ligne : la bonne réponse, ou seulement le nombre de réponses d'un sondage", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ answers: ["A", "B", "C"], correct: 2 }), adminQuestion({ id: "q2abcd9z", kind: "poll", correct: null })] }));
    expect(texts("ol.cards > li > p.hint")).toEqual(["Bonne réponse : C · 3 réponses", "2 réponses"]);
    expect(texts("ol.cards > li > h3")).toEqual(["Question 1 · Que voit-on\u202f?", "Question 2 · Que voit-on\u202f?"]);
  });

  it("dit sur la carte que les réponses sont mélangées, séparé du type", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ shuffle: true }), adminQuestion({ id: "q2abcd9z" })] }));
    expect(texts("ol.cards > li > p:first-of-type")).toEqual(["Quiz Réponses mélangées", "Quiz"]);
  });

  it("liste les questions avec leur bonne réponse", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion(), adminQuestion({ id: "q2abcd9z", text: "Sondage ?", kind: "poll", correct: null })] }));
    expect(texts("h2")).toEqual(["Questions (2)", "Réglages", "Dupliquer", "Supprimer"]);
    expect(body().querySelector("details.link-block summary")!.textContent).toBe("Renommer la partie");
    const cards = body().querySelectorAll("ol.cards > li");
    expect(cards).toHaveLength(2);
    expect(cards[0].querySelector("h3")!.textContent).toBe("Question 1 · Que voit-on\u202f?");
    expect(cards[0].querySelector("p")!.textContent).toBe("Quiz");
    expect(cards[0].querySelector("p.hint")!.textContent).toBe("Bonne réponse : Un chien · 2 réponses");
    // Les réponses ne sont plus toutes listées : elles sont sous « Modifier ».
    expect(cards[0].querySelector("ul")).toBeNull();
    expect(cards[1].querySelector("h3")!.textContent).toBe("Question 2 · Sondage\u202f?");
    expect(cards[1].querySelector("p")!.textContent).toBe("Sondage");
    expect(cards[1].textContent).not.toContain("✓");
  });

  it("ajoute une question au nom de l'éditeur", () => {
    mount();
    connection.emitView(adminView());
    const form = body().querySelector<HTMLFormElement>("form.editor")!;
    form.querySelector("textarea")!.value = "Q ?";
    const inputs = form.querySelectorAll<HTMLInputElement>('input[type="text"][aria-label]');
    inputs[0].value = "A";
    inputs[0].dispatchEvent(new Event("input"));
    inputs[1].value = "B";
    inputs[1].dispatchEvent(new Event("input"));
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({
      type: "addQuestion",
      question: { id: expect.stringMatching(/^[a-z0-9]{8}$/), text: "Q ?", kind: "quiz", answers: ["A", "B"], correct: 0, shuffle: false, place: "" },
    });
  });

  it("titre le formulaire du numéro de la question modifiée", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion(), adminQuestion({ id: "q2abcd9z", text: "Et ensuite ?" })] }));
    Array.from(body().querySelectorAll("ol.cards > li"))[1].querySelector<HTMLButtonElement>("button")!.click();
    expect(body().querySelector("form.editor h3")!.textContent).toBe("Modifier la question 2 : Et ensuite\u202f?");
  });

  it("modifie une question existante", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion()] }));
    button("Modifier").click();
    expect(body().querySelector("form.editor h3")!.textContent).toBe("Modifier la question 1 : Que voit-on\u202f?");
    body().querySelector("form.editor")!.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({
      type: "updateQuestion",
      question: { id: "q1abcd9z", text: "Que voit-on ?", kind: "quiz", answers: ["Un chat", "Un chien"], correct: 1, shuffle: false, place: "" },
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
    button("Confirmer : supprimer").click();
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "removeQuestion", id: "q1abcd9z" });
  });

  it("supprime la partie après confirmation, l'oublie et le dit", () => {
    rememberOwned({ code: "ABC123", token: TOKEN, title: "Rallye" });
    mount();
    connection.emitView(adminView());
    button("Supprimer la partie").click();
    expect(connection.send).not.toHaveBeenCalled();
    button("Confirmer : supprimer la partie").click();
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "deleteGame" });
    connection.emitGone();
    expect(body().querySelector("h1")!.textContent).toBe("Partie supprimée");
    expect(body().innerHTML).toMatchInlineSnapshot(`"<h1>Partie supprimée</h1><p>La partie, ses questions et les réponses sont effacées.</p><a href="#/">Retour à l'accueil</a>"`);
    expect(ownedGames().some((game) => game.code === "ABC123")).toBe(false);
  });

  it("offre la suppression dans l'onglet Réglages d'une partie démarrée", () => {
    mount();
    connection.emitView(adminView({ started: true, questions: [adminQuestion()] }));
    expect(body().querySelector("#tab-settings")!.textContent).toContain("Supprimer la partie");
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
      players: [adminPlayer({ name: "Léa", answered: 2 }), adminPlayer({ name: "Tom", answered: 1 })],
      leaderboard: [{ name: "Léa", points: 2 }, { name: "Tom", points: 0 }],
      ...over,
    });

  it("montre l'état de chaque question et ses décomptes", () => {
    mount();
    connection.emitView(started());
    expect(texts("ol.cards > li h3")).toEqual(["Question 1 · Que voit-on\u202f?", "Question 2 · Fermée", "Question 3 · Finie"]);
    expect(texts("ol.cards > li > p:first-of-type")).toEqual(["Quiz Réponses ouvertes Prochaine à dévoiler 3/2 réponses", "Quiz Réponses fermées 1/2 réponses", "Quiz Dévoilée 0/2 réponses"]);
    // Le badge dit l'état ; une seule phrase, au-dessus de la liste, explique la différence entre fermer et dévoiler.
    expect(texts("ol.cards > li > p.hint")).toEqual(["Bonne réponse : Un chien", "Bonne réponse : Un chien", "Bonne réponse : Un chien"]);
    expect(body().querySelectorAll("ol.cards > li")[0].querySelector(".is-correct")!.textContent).toContain("2 (67 %)");
  });

  it("résume une question dévoilée en une ligne, la répartition reste derrière le même bloc", () => {
    mount();
    connection.emitView(started());
    const [open, , revealed] = Array.from(body().querySelectorAll("ol.cards > li"));
    for (const [card, summary] of [[open, "Actions, résultats et QR code"], [revealed, "Résultats et QR code"]] as const) {
      expect(card.querySelector(":scope > .results")).toBeNull();
      expect(card.querySelector("details.link-block summary")!.textContent).toBe(summary);
      expect(card.querySelector("details .results")).not.toBeNull();
    }
    expect(revealed.querySelector(":scope > p.hint")!.textContent).toBe("Bonne réponse : Un chien");
    connection.emitView(started({ questions: [adminQuestion({ kind: "poll", correct: null, revealed: true, closed: true })] }));
    expect(body().querySelector("ol.cards > li > p.hint")!.textContent).toBe("Sondage dévoilé.");
  });

  it("répartit la partie en trois onglets : questions, joueurs, réglages", () => {
    mount();
    connection.emitView(started());
    const panel = (id: string) => body().querySelector<HTMLElement>(`#tab-${id}`)!;
    expect(texts("nav.tabs button")).toEqual(["Questions", "Joueurs", "Réglages"]);
    expect(texts("#tab-players h2")).toEqual(["Joueurs (2)", "Classement"]);
    expect(texts("#tab-settings h2")).toEqual(["Partager", "Déroulement", "Accès organisateur", "Dupliquer", "Supprimer"]);
    // Les gestes qui servent pendant la soirée sont sur l'onglet qui les concerne.
    expect(panel("questions").contains(button("Tout dévoiler"))).toBe(true);
    expect(panel("questions").querySelector(".next-bar")).not.toBeNull();
    expect(panel("players").contains(button("Ouvrir le classement"))).toBe(true);
    expect(panel("settings").querySelector(".btn[href*='print']")).not.toBeNull();
    expect(panel("settings").querySelector("#navigation")).not.toBeNull();
    expect(body().querySelector(".admin-cols")).toBeNull();
  });

  it("n'affiche qu'un onglet à la fois, commence par les questions et retient le choix d'une vue à l'autre", () => {
    mount();
    connection.emitView(started());
    const hidden = () => ["questions", "players", "settings"].map((id) => body().querySelector<HTMLElement>(`#tab-${id}`)!.hidden);
    const current = () => Array.from(body().querySelectorAll("nav.tabs button")).map((tab) => tab.getAttribute("aria-current"));
    expect(hidden()).toEqual([false, true, true]);
    expect(current()).toEqual(["true", "false", "false"]);
    expect(body().querySelector("nav.tabs")!.getAttribute("aria-label")).toBe("Sections");
    expect(Array.from(body().querySelectorAll("nav.tabs button")).map((tab) => tab.getAttribute("aria-controls"))).toEqual(["tab-questions", "tab-players", "tab-settings"]);
    button("Joueurs").click();
    expect(hidden()).toEqual([true, false, true]);
    expect(current()).toEqual(["false", "true", "false"]);
    // Une nouvelle vue du serveur ne ramène pas aux questions.
    connection.emitView(started({ title: "Autre" }));
    expect(hidden()).toEqual([true, false, true]);
    button("Réglages").click();
    expect(hidden()).toEqual([true, true, false]);
    button("Questions").click();
    expect(hidden()).toEqual([false, true, true]);
  });

  it("dit combien de questions sont dévoilées, avec une jauge", () => {
    mount();
    connection.emitView(started());
    const progress = body().querySelector<HTMLProgressElement>("p.progress progress")!;
    expect([body().querySelector("p.progress label")!.textContent, progress.getAttribute("max"), progress.getAttribute("value")]).toEqual(["Dévoilées : 1 sur 3", "3", "1"]);
    expect(body().querySelector("p.progress label")!.getAttribute("for")).toBe(progress.id);
  });

  it("n'offre « Tout dévoiler » que s'il reste une question cachée, et le dit une fois la soirée finie", () => {
    const revealed = (id: string) => adminQuestion({ id, closed: true, revealed: true, counts: [0, 0], answered: 0 });
    mount();
    connection.emitView(started({ questions: [revealed("q1abcd9z"), revealed("q2abcd9z")] }));
    expect(button("Tout dévoiler")).toBeUndefined();
    expect(button("Ouvrir le classement")).toBeDefined();
    connection.emitView(started({ questions: [revealed("q1abcd9z")], leaderboardOpen: true }));
    expect(button("Ouvrir le classement")).toBeUndefined();
    expect(body().querySelector("#tab-players p > .badge")!.textContent).toBe("Classement ouvert aux joueurs");
  });

  it("a un seul bouton plein, dans la barre du bas, pour la prochaine question à dévoiler", () => {
    mount();
    connection.emitView(started());
    expect(Array.from(body().querySelectorAll<HTMLButtonElement>("ol.cards button.primary"))).toHaveLength(0);
    const bar = body().querySelector(".next-bar")!;
    expect(Array.from(bar.querySelectorAll("button")).map((b) => [b.textContent, b.className])).toEqual([["Dévoiler la question 1", "btn primary"]]);
    (bar.querySelector("button") as HTMLButtonElement).click();
    (bar.querySelector("button") as HTMLButtonElement).click();
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "revealQuestion", id: "q1abcd9z" });
    // Tout est dévoilé : plus de barre.
    connection.emitView(started({ questions: [adminQuestion({ closed: true, revealed: true })] }));
    expect(body().querySelector(".next-bar")).toBeNull();
  });

  it("n'offre que les actions encore possibles pour chaque question", () => {
    mount();
    connection.emitView(started());
    // Rien d'affiché sur la carte : les gestes sont derrière « Autres actions », et la prochaine question se dévoile par la barre.
    const actions = Array.from(body().querySelectorAll("ol.cards > li")).map((card) => Array.from(card.querySelectorAll("details.more > .actions button")).map((b) => b.textContent));
    expect(actions).toEqual([["Fermer les réponses"], ["Dévoiler"], []]);
    expect(body().querySelectorAll("ol.cards > li > .actions")).toHaveLength(0);
  });

  it("clôt, dévoile, dévoile tout et ouvre le classement après confirmation", () => {
    mount();
    connection.emitView(started());
    const cards = body().querySelectorAll("ol.cards > li");
    const press = (card: Element, label: string, confirmLabel: string) => {
      Array.from(card.querySelectorAll("button")).find((b) => b.textContent === label)!.click();
      Array.from(card.querySelectorAll("button")).find((b) => b.textContent === confirmLabel)!.click();
    };
    press(cards[0], "Fermer les réponses", "Confirmer : fermer");
    press(cards[1], "Dévoiler", "Confirmer : dévoiler la question 2");
    confirm("Tout dévoiler", "Confirmer : tout dévoiler");
    confirm("Ouvrir le classement", "Confirmer : ouvrir");
    expect(connection.send.mock.calls.map(([msg]) => msg)).toEqual([
      { type: "closeQuestion", id: "q1abcd9z" },
      { type: "revealQuestion", id: "q2abcd9z" },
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
    // Le détail des réponses a son propre test.
    const rows = Array.from(body().querySelectorAll("ul.players > li")).map((li) => Array.from(li.children).filter((child) => !child.matches(".player-detail")).map((child) => child.textContent).join(""));
    expect(rows).toEqual(["Léa · 2 réponsesEffacer ses réponsesExclureFusionner Léa avec…Ses réponses passent au joueur choisi (qui garde les siennes en cas de doublon) et « Léa » disparaît de la liste.Dans Tom", "Tom · 1 réponseEffacer ses réponsesExclureFusionner Tom avec…Ses réponses passent au joueur choisi (qui garde les siennes en cas de doublon) et « Tom » disparaît de la liste.Dans Léa"]);
    // Chaque geste nomme le joueur visé, pour les lecteurs d'écran comme sur le bouton armé.
    expect(Array.from(body().querySelectorAll("ul.players > li > .actions button")).map((b) => b.getAttribute("aria-label"))).toEqual(["Effacer ses réponses (pour Léa)", "Exclure (Léa)", "Effacer ses réponses (pour Tom)", "Exclure (Tom)"]);
    Array.from(body().querySelectorAll("ul.players > li > .actions button"))[3].dispatchEvent(new Event("click"));
    button("Confirmer : exclure Tom").click();
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "kickPlayer", name: "Tom" });
  });

  it("détaille les réponses de chaque joueur : la sienne, le verdict du serveur, et si la question est dévoilée", () => {
    mount();
    const questions = [
      adminQuestion({ text: "Le **chat** ?", revealed: true, closed: true }),
      adminQuestion({ id: "q2abcd9z", text: "Deux", revealed: true, closed: true }),
      adminQuestion({ id: "q3abcd9z", text: "Trois" }),
      adminQuestion({ id: "q4abcd9z", text: "Avis", kind: "poll", correct: null, revealed: true, closed: true }),
    ];
    // Verdicts et score viennent du serveur : la page les affiche sans les recalculer.
    const lea = adminPlayer({ name: "Léa", answered: 3, score: { points: 1, total: 2, unanswered: 0 }, choices: [1, 0, null, 1], outcomes: ["won", "missed", "none", "poll"] });
    connection.emitView(started({ questions, players: [lea] }));
    expect(body().querySelector("ul.players .player-detail")!.outerHTML).toBe(
      '<details class="more player-detail"><summary>Réponses de Léa</summary><p class="hint">Score : 1 sur 2 quiz dévoilés.</p><ol class="player-answers">' +
        '<li><span>Question 1 · Le <strong>chat</strong>\u202f?</span><span class="player-answer">Un chien</span><span class="states"><span class="badge badge-won">Juste</span></span></li>' +
        '<li><span>Question 2 · Deux</span><span class="player-answer">Un chat</span><span class="states"><span class="badge badge-missed">Faux</span></span></li>' +
        '<li><span>Question 3 · Trois</span><span class="player-answer"></span><span class="states"><span class="badge">Pas répondu</span><span class="badge">Pas dévoilée</span></span></li>' +
        '<li><span>Question 4 · Avis</span><span class="player-answer">Un chien</span><span class="states"><span class="badge">Sondage</span></span></li>' +
        "</ol></details>",
    );
    connection.emitView(started({ questions: questions.slice(0, 1), players: [adminPlayer({ name: "Léa", answered: 1, score: { points: 1, total: 1, unanswered: 0 }, choices: [1], outcomes: ["won"] })] }));
    expect(body().querySelector(".player-detail .hint")!.textContent).toBe("Score : 1 sur 1 quiz dévoilé.");
    connection.emitView(started({ questions: questions.slice(0, 2), players: [adminPlayer({ name: "Léa", answered: 1, score: { points: 1, total: 2, unanswered: 1 }, choices: [1, null], outcomes: ["won", "none"] })] }));
    expect(body().querySelector(".player-detail .hint")!.textContent).toBe("Score : 1 sur 2 quiz dévoilés, 1 sans réponse.");
    connection.emitView(started({ questions: questions.slice(2), players: [adminPlayer({ name: "Léa" })] }));
    expect(body().querySelector(".player-detail .hint")!.textContent).toBe("Aucun quiz dévoilé : pas encore de point.");
  });

  it("fusionne un pseudo dans un autre après confirmation, les pseudos voisins d'abord", () => {
    mount();
    const player = (name: string) => adminPlayer({ name, answered: 1 });
    connection.emitView(started({ players: [player("Zoé"), player("Léa"), player("Léa 2")] }));
    const row = body().querySelectorAll("ul.players > li")[2];
    expect(row.querySelector("details:last-child > summary")!.textContent).toBe("Fusionner Léa 2 avec…");
    const choices = Array.from(row.querySelectorAll("details .actions button"));
    expect(choices.map((b) => b.getAttribute("aria-label"))).toEqual(["Dans Léa (Léa 2 dans Léa)", "Dans Zoé (Léa 2 dans Zoé)"]);
    choices[0].dispatchEvent(new Event("click"));
    button("Confirmer : fusionner Léa 2 dans Léa").click();
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "mergePlayers", from: "Léa 2", into: "Léa" });
  });

  it("range les fusions proposées : pseudos voisins d'abord, sans tenir compte de la casse ni du numéro", () => {
    mount();
    const names = (list: string[], row: number) => {
      connection.emitView(started({ players: list.map((name) => adminPlayer({ name })) }));
      return Array.from(body().querySelectorAll("ul.players > li")[row].querySelectorAll("details .actions button")).map((b) => b.textContent);
    };
    expect(names(["Zoé", "Toto", "toto 2"], 2)).toEqual(["Dans Toto", "Dans Zoé"]);
    expect(names(["Léa 2 3", "Zoé", "Léa", "Léa 2 5"], 0)).toEqual(["Dans Léa 2 5", "Dans Zoé", "Dans Léa"]);
    expect(names(["Zoé", "Tom", "Léa 12", "Léa"], 2)).toEqual(["Dans Léa", "Dans Zoé", "Dans Tom"]);
  });

  it("a une structure exacte pour la fusion", () => {
    mount();
    connection.emitView(started({ players: [adminPlayer({ name: "Léa", answered: 0 }), adminPlayer({ name: "Tom", answered: 0 })] }));
    expect(body().querySelector("ul.players > li > details:last-child")!.outerHTML).toBe('<details class="more"><summary>Fusionner Léa avec…</summary><p class="hint">Ses réponses passent au joueur choisi (qui garde les siennes en cas de doublon) et « Léa » disparaît de la liste.</p><div class="actions"><button type="button" class="btn" aria-label="Dans Tom (Léa dans Tom)">Dans Tom</button></div></details>');
  });

  it("ne propose pas de fusion à un joueur seul", () => {
    mount();
    connection.emitView(started({ players: [adminPlayer({ name: "Léa", answered: 0 })] }));
    expect(Array.from(body().querySelectorAll("ul.players summary")).map((summary) => summary.textContent)).toEqual(["Réponses de Léa"]);
  });

  it("montre le classement et les cas sans joueur", () => {
    mount();
    connection.emitView(started());
    expect(texts("ul.ranking > li")).toEqual(["1er · Léa : 2", "2e · Tom : 0"]);
    connection.emitView(started({ players: [], leaderboard: [] }));
    expect(body().textContent).toContain("Personne n'a encore rejoint la partie.");
    expect(body().textContent).toContain("Aucun joueur pour l'instant.");
  });

  it("donne le lien et le QR code de la partie et de chaque question", () => {
    mount();
    connection.emitView(started());
    const blocks = body().querySelectorAll("details.link-block");
    expect(blocks).toHaveLength(4);
    expect(blocks[3].querySelector("summary")!.textContent).toBe("Inviter des joueurs (lien et QR code)");
    expect(blocks[3].querySelector("code")!.textContent).toBe(`${location.origin}${location.pathname}#/p/ABC123`);
    expect(blocks[0].querySelector("code")!.textContent).toBe(`${location.origin}${location.pathname}#/q/ABC123/q1abcd9z`);
    expect(blocks[0].querySelector(".qr")!.getAttribute("aria-label")).toBe("QR code : Lien et QR code de la question");
  });

  it("copie un lien et l'annonce, ou explique l'échec", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mount();
    connection.emitView(started());
    const copy = Array.from(body().querySelectorAll<HTMLButtonElement>("#tab-settings details.link-block button")).find((b) => b.textContent === "Copier le lien")!;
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
    expect(html()).toMatchInlineSnapshot(`"<h1>Rallye</h1><p class="game-code">Code de la partie : <strong>ABC123</strong></p><details class="owner-link"><summary>Ton lien d'organisateur (la seule clé de la partie)</summary><p class="hint">Seule clé de la partie : perdue, tu perds la main. Envoie-la-toi (mail, notes).</p><p><code>http://localhost:3000/#/admin/ABC123/ttttttttttttttttttttttttttttttttttttttttttt</code></p><div class="actions"><button type="button" class="btn">Copier le lien d'organisateur</button></div></details><p class="steps"><span class="is-done"><b>1</b> Questions</span><span class="is-current"><b>2</b> Imprimer</span><span class=""><b>3</b> Démarrer</span><span class=""><b>4</b> Dévoiler</span></p><p class="hint">Ajoute toutes tes questions avant de démarrer : après, on n'en ajoute plus, et une question ne se corrige que tant que personne n'a répondu.</p><section><h2>Questions (2)</h2><ol class="cards"><li class="card" data-question="q1abcd9z"><h3>Question 1 · Que voit-on ?</h3><p><span class="badge">Quiz</span></p><p class="hint">Bonne réponse : Un chien · 2 réponses</p><div class="actions"><button type="button" class="btn">Modifier</button><span class="move" role="group" aria-label="Ordre de la question 1"><button type="button" class="btn" aria-label="Monter la question 1" data-move="up" disabled="">Monter</button><button type="button" class="btn" aria-label="Descendre la question 1" data-move="down">Descendre</button></span><details class="more"><summary>Plus d'actions</summary><div class="actions"><button type="button" class="btn">Copier</button><button type="button" class="btn">Supprimer</button></div></details></div></li><li class="card" data-question="q2abcd9z"><h3>Question 2 · Sondage ?</h3><p><span class="badge">Sondage</span></p><p class="hint">2 réponses</p><div class="actions"><button type="button" class="btn">Modifier</button><span class="move" role="group" aria-label="Ordre de la question 2"><button type="button" class="btn" aria-label="Monter la question 2" data-move="up">Monter</button><button type="button" class="btn" aria-label="Descendre la question 2" data-move="down" disabled="">Descendre</button></span><details class="more"><summary>Plus d'actions</summary><div class="actions"><button type="button" class="btn">Copier</button><button type="button" class="btn">Supprimer</button></div></details></div></li></ol></section><section class="panel"><div class="editor-wrap"><button type="button" class="btn">Ajouter une question</button><form class="editor" novalidate="" hidden=""><h3>Nouvelle question</h3><label for="q-text">Question</label><textarea id="q-text" aria-describedby="q-format" rows="2" maxlength="200" required=""></textarea><p class="format-help" id="q-format">Mise en forme, pour la question comme pour les réponses : **gras**, *italique*, __souligné__, ~~barré~~.</p><label for="q-kind">Type</label><select id="q-kind"><option value="quiz">Quiz (une bonne réponse)</option><option value="poll">Sondage (pas de bonne réponse)</option></select><fieldset><legend>Réponses proposées (coche la bonne)</legend><div class="answer-rows"><div class="answer-row"><label class="radio-hit"><input type="radio" name="q-correct" aria-label="La réponse 1 est la bonne" checked=""></label><input type="text" aria-label="Réponse 1" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 1" disabled="">✕</button></div><div class="answer-row"><label class="radio-hit"><input type="radio" name="q-correct" aria-label="La réponse 2 est la bonne"></label><input type="text" aria-label="Réponse 2" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 2" disabled="">✕</button></div></div><button type="button" class="btn">Ajouter une réponse</button></fieldset><details class="place-block"><summary>Où est l'objet ? (facultatif)</summary><label for="q-place">Imprimé sur la carte du QR code, jamais dans les questions</label><input id="q-place" type="text" maxlength="60" placeholder="Ex. sous l'escalier"></details><label class="check" for="q-shuffle"><input id="q-shuffle" type="checkbox"><span>Mélanger l'ordre des réponses, différemment pour chaque joueur</span></label><p class="warning" role="status"></p><p class="hint" role="status"></p><p class="error" role="alert"></p><div class="actions"><button type="submit" class="btn">Ajouter la question</button><button type="button" class="btn" hidden="">Fermer</button></div></form></div></section><section class="panel"><h2>Réglages</h2><div><label class="check" for="navigation"><input id="navigation" type="checkbox" checked=""><span>Les joueurs peuvent passer d'une question à l'autre</span></label><p class="hint">Décoché, la page d'une question n'affiche ni « Question suivante » ni la liste des questions : on ne trouve la suite qu'en scannant l'objet.</p></div><p class="actions"><a class="btn" href="#/print/ABC123/ttttttttttttttttttttttttttttttttttttttttttt">Imprimer les QR codes</a></p><details class="link-block"><summary>Renommer la partie</summary><form class="inline-form"><label for="title">Titre de la partie</label><input id="title" type="text" maxlength="80" value="Rallye" required=""><button type="submit" class="btn">Renommer</button></form></details></section><details class="more-actions"><summary>Dupliquer ou supprimer la partie</summary><section class="panel"><h2>Dupliquer</h2><p class="hint">Crée une nouvelle partie avec les mêmes questions et réponses, sans joueurs ni résultats. Celle-ci reste telle quelle.</p><button type="button" class="btn">Dupliquer cette partie</button><p class="error" role="alert"></p></section><section class="panel"><h2>Supprimer</h2><p class="hint">Efface la partie, ses questions et les réponses de tous les joueurs. Les QR codes déjà imprimés ne mènent plus nulle part. Cela ne se défait pas.</p><p class="actions"><button type="button" class="btn">Supprimer la partie</button></p></section></details><div class="next-bar draft-bar"><p class="next-info">Démarrer fige la liste : plus de nouvelle question ensuite.</p><button type="button" class="btn primary">Démarrer la partie</button><p class="error" role="alert"></p></div>"`);
    connection.emitView(adminView({ started: true, leaderboardOpen: true, questions: [adminQuestion({ counts: [1, 0], answered: 1 })], players: [adminPlayer({ name: "Léa", answered: 1, choices: [0], outcomes: ["missed"] })], leaderboard: [{ name: "Léa", points: 1 }] }));
    expect(html()).toMatchInlineSnapshot(`"<h1>Rallye</h1><p class="game-code">Code de la partie : <strong>ABC123</strong> · 1 joueur</p><p class="progress"><label for="revealed">Dévoilées : 0 sur 1</label><progress id="revealed" max="1" value="0"></progress></p><div id="tab-questions"><div class="editor-wrap"><button type="button" class="btn" hidden="">Ajouter une question</button><form class="editor" novalidate="" hidden=""><h3>Nouvelle question</h3><label for="q-text">Question</label><textarea id="q-text" aria-describedby="q-format" rows="2" maxlength="200" required=""></textarea><p class="format-help" id="q-format">Mise en forme, pour la question comme pour les réponses : **gras**, *italique*, __souligné__, ~~barré~~.</p><label for="q-kind">Type</label><select id="q-kind"><option value="quiz">Quiz (une bonne réponse)</option><option value="poll">Sondage (pas de bonne réponse)</option></select><fieldset><legend>Réponses proposées (coche la bonne)</legend><div class="answer-rows"><div class="answer-row"><label class="radio-hit"><input type="radio" name="q-correct" aria-label="La réponse 1 est la bonne" checked=""></label><input type="text" aria-label="Réponse 1" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 1" disabled="">✕</button></div><div class="answer-row"><label class="radio-hit"><input type="radio" name="q-correct" aria-label="La réponse 2 est la bonne"></label><input type="text" aria-label="Réponse 2" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 2" disabled="">✕</button></div></div><button type="button" class="btn">Ajouter une réponse</button></fieldset><details class="place-block"><summary>Où est l'objet ? (facultatif)</summary><label for="q-place">Imprimé sur la carte du QR code, jamais dans les questions</label><input id="q-place" type="text" maxlength="60" placeholder="Ex. sous l'escalier"></details><label class="check" for="q-shuffle"><input id="q-shuffle" type="checkbox"><span>Mélanger l'ordre des réponses, différemment pour chaque joueur</span></label><p class="warning" role="status"></p><p class="hint" role="status"></p><p class="error" role="alert"></p><div class="actions"><button type="submit" class="btn">Ajouter la question</button><button type="button" class="btn" hidden="">Fermer</button></div></form></div><ol class="cards"><li class="card is-next" data-question="q1abcd9z"><h3>Question 1 · Que voit-on ?</h3><p><span class="badge">Quiz</span> <span class="badge state-open">Réponses ouvertes</span> <span class="badge">Prochaine à dévoiler</span> 1/1 réponses</p><p class="hint">Bonne réponse : Un chien</p><details class="more link-block"><summary>Actions, résultats et QR code</summary><div class="actions"><button type="button" class="btn">Fermer les réponses</button></div><ul class="results has-correct"><li class="result"><span class="result-label">Un chat</span><span class="result-track" aria-hidden="true"><span class="result-bar" style="--w:100%"></span></span><span class="result-count">1 (100 %)</span></li><li class="result is-correct"><span class="result-label">Un chien</span><span class="result-tags"><span class="badge">✓ Bonne réponse</span></span><span class="result-track" aria-hidden="true"><span class="result-bar" style="--w:0%"></span></span><span class="result-count">0 (0 %)</span></li></ul><button type="button" class="qr-button" aria-haspopup="dialog" aria-label="Agrandir le QR code : Lien et QR code de la question"><div class="qr"></div></button><p><code>http://localhost:3000/#/q/ABC123/q1abcd9z</code></p><button type="button" class="btn">Copier le lien</button></details></li></ol><div class="actions"><button type="button" class="btn">Tout dévoiler</button></div><div class="next-bar"><p class="next-info">1 joueur sur 1 a répondu. Dévoiler montre le résultat aux joueurs et ferme les réponses.</p><button type="button" class="btn primary">Dévoiler la question 1</button></div></div><div id="tab-players" hidden=""><section class="panel"><h2>Joueurs (1)</h2><p class="hint">« Effacer ses réponses » retire ses réponses aux questions encore cachées : il peut répondre de nouveau à celles qui sont ouvertes.</p><ul class="plain-list players"><li><span>Léa · 1 réponse</span><span class="actions"><button type="button" class="btn" aria-label="Effacer ses réponses (pour Léa)">Effacer ses réponses</button><button type="button" class="btn" aria-label="Exclure (Léa)">Exclure</button></span><details class="more player-detail"><summary>Réponses de Léa</summary><p class="hint">Aucun quiz dévoilé : pas encore de point.</p><ol class="player-answers"><li><span>Question 1 · Que voit-on ?</span><span class="player-answer">Un chat</span><span class="states"><span class="badge badge-missed">Faux</span><span class="badge">Pas dévoilée</span></span></li></ol></details></li></ul></section><section class="panel"><h2>Classement</h2><p class="hint">Un point par bonne réponse à un quiz dévoilé ; les sondages ne comptent pas. Seuls les joueurs qui ont répondu y figurent.</p><p class="hint">Les points arrivent avec le premier quiz dévoilé.</p><p><span class="badge">Classement ouvert aux joueurs</span></p></section></div><div id="tab-settings" hidden=""><section class="panel"><h2>Partager</h2><details class="link-block"><summary>Inviter des joueurs (lien et QR code)</summary><button type="button" class="qr-button" aria-haspopup="dialog" aria-label="Agrandir le QR code : Inviter des joueurs (lien et QR code)"><div class="qr"></div></button><p><code>http://localhost:3000/#/p/ABC123</code></p><button type="button" class="btn">Copier le lien</button></details><p class="actions"><a class="btn" href="#/print/ABC123/ttttttttttttttttttttttttttttttttttttttttttt">Imprimer les QR codes</a></p></section><section class="panel"><h2>Déroulement</h2><div><label class="check" for="navigation"><input id="navigation" type="checkbox" checked=""><span>Les joueurs peuvent passer d'une question à l'autre</span></label><p class="hint">Décoché, la page d'une question n'affiche ni « Question suivante » ni la liste des questions : on ne trouve la suite qu'en scannant l'objet.</p></div></section><section class="panel"><h2>Accès organisateur</h2><details class="owner-link"><summary>Ton lien d'organisateur (la seule clé de la partie)</summary><p class="hint">Seule clé de la partie : perdue, tu perds la main. Envoie-la-toi (mail, notes).</p><p><code>http://localhost:3000/#/admin/ABC123/ttttttttttttttttttttttttttttttttttttttttttt</code></p><div class="actions"><button type="button" class="btn">Copier le lien d'organisateur</button></div></details></section><details class="more-actions"><summary>Dupliquer ou supprimer la partie</summary><section class="panel"><h2>Dupliquer</h2><p class="hint">Crée une nouvelle partie avec les mêmes questions et réponses, sans joueurs ni résultats. Celle-ci reste telle quelle.</p><button type="button" class="btn">Dupliquer cette partie</button><p class="error" role="alert"></p></section><section class="panel"><h2>Supprimer</h2><p class="hint">Efface la partie, ses questions et les réponses de tous les joueurs. Les QR codes déjà imprimés ne mènent plus nulle part. Cela ne se défait pas.</p><p class="actions"><button type="button" class="btn">Supprimer la partie</button></p></section></details></div><nav class="tabs" aria-label="Sections"><button type="button" aria-controls="tab-questions" aria-current="true">Questions</button><button type="button" aria-controls="tab-players" aria-current="false">Joueurs</button><button type="button" aria-controls="tab-settings" aria-current="false">Réglages</button></nav>"`);
    connection.emitView(adminView({ started: true }));
    expect(html()).toMatchInlineSnapshot(`"<h1>Rallye</h1><p class="game-code">Code de la partie : <strong>ABC123</strong> · aucun joueur</p><p class="progress"><label for="revealed">Dévoilées : 0 sur 0</label><progress id="revealed" max="0" value="0"></progress></p><div id="tab-questions"><div class="editor-wrap"><button type="button" class="btn" hidden="">Ajouter une question</button><form class="editor" novalidate="" hidden=""><h3>Nouvelle question</h3><label for="q-text">Question</label><textarea id="q-text" aria-describedby="q-format" rows="2" maxlength="200" required=""></textarea><p class="format-help" id="q-format">Mise en forme, pour la question comme pour les réponses : **gras**, *italique*, __souligné__, ~~barré~~.</p><label for="q-kind">Type</label><select id="q-kind"><option value="quiz">Quiz (une bonne réponse)</option><option value="poll">Sondage (pas de bonne réponse)</option></select><fieldset><legend>Réponses proposées (coche la bonne)</legend><div class="answer-rows"><div class="answer-row"><label class="radio-hit"><input type="radio" name="q-correct" aria-label="La réponse 1 est la bonne" checked=""></label><input type="text" aria-label="Réponse 1" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 1" disabled="">✕</button></div><div class="answer-row"><label class="radio-hit"><input type="radio" name="q-correct" aria-label="La réponse 2 est la bonne"></label><input type="text" aria-label="Réponse 2" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 2" disabled="">✕</button></div></div><button type="button" class="btn">Ajouter une réponse</button></fieldset><details class="place-block"><summary>Où est l'objet ? (facultatif)</summary><label for="q-place">Imprimé sur la carte du QR code, jamais dans les questions</label><input id="q-place" type="text" maxlength="60" placeholder="Ex. sous l'escalier"></details><label class="check" for="q-shuffle"><input id="q-shuffle" type="checkbox"><span>Mélanger l'ordre des réponses, différemment pour chaque joueur</span></label><p class="warning" role="status"></p><p class="hint" role="status"></p><p class="error" role="alert"></p><div class="actions"><button type="submit" class="btn">Ajouter la question</button><button type="button" class="btn" hidden="">Fermer</button></div></form></div><ol class="cards"></ol></div><div id="tab-players" hidden=""><section class="panel"><h2>Joueurs (0)</h2><p class="hint">Personne n'a encore rejoint la partie.</p></section><section class="panel"><h2>Classement</h2><p class="hint">Un point par bonne réponse à un quiz dévoilé ; les sondages ne comptent pas. Seuls les joueurs qui ont répondu y figurent.</p><p class="hint">Les points arrivent avec le premier quiz dévoilé.</p><div class="actions"><button type="button" class="btn">Ouvrir le classement</button><span class="hint">Ne se défait pas.</span></div></section></div><div id="tab-settings" hidden=""><section class="panel"><h2>Partager</h2><details class="link-block"><summary>Inviter des joueurs (lien et QR code)</summary><button type="button" class="qr-button" aria-haspopup="dialog" aria-label="Agrandir le QR code : Inviter des joueurs (lien et QR code)"><div class="qr"></div></button><p><code>http://localhost:3000/#/p/ABC123</code></p><button type="button" class="btn">Copier le lien</button></details><p class="actions"><a class="btn" href="#/print/ABC123/ttttttttttttttttttttttttttttttttttttttttttt">Imprimer les QR codes</a></p></section><section class="panel"><h2>Déroulement</h2><div><label class="check" for="navigation"><input id="navigation" type="checkbox" checked=""><span>Les joueurs peuvent passer d'une question à l'autre</span></label><p class="hint">Décoché, la page d'une question n'affiche ni « Question suivante » ni la liste des questions : on ne trouve la suite qu'en scannant l'objet.</p></div></section><section class="panel"><h2>Accès organisateur</h2><details class="owner-link"><summary>Ton lien d'organisateur (la seule clé de la partie)</summary><p class="hint">Seule clé de la partie : perdue, tu perds la main. Envoie-la-toi (mail, notes).</p><p><code>http://localhost:3000/#/admin/ABC123/ttttttttttttttttttttttttttttttttttttttttttt</code></p><div class="actions"><button type="button" class="btn">Copier le lien d'organisateur</button></div></details></section><details class="more-actions"><summary>Dupliquer ou supprimer la partie</summary><section class="panel"><h2>Dupliquer</h2><p class="hint">Crée une nouvelle partie avec les mêmes questions et réponses, sans joueurs ni résultats. Celle-ci reste telle quelle.</p><button type="button" class="btn">Dupliquer cette partie</button><p class="error" role="alert"></p></section><section class="panel"><h2>Supprimer</h2><p class="hint">Efface la partie, ses questions et les réponses de tous les joueurs. Les QR codes déjà imprimés ne mènent plus nulle part. Cela ne se défait pas.</p><p class="actions"><button type="button" class="btn">Supprimer la partie</button></p></section></details></div><nav class="tabs" aria-label="Sections"><button type="button" aria-controls="tab-questions" aria-current="true">Questions</button><button type="button" aria-controls="tab-players" aria-current="false">Joueurs</button><button type="button" aria-controls="tab-settings" aria-current="false">Réglages</button></nav>"`);
  });
});

describe("pages d'erreur et lien d'organisateur", () => {
  it("a une structure exacte : lien invalide, partie introuvable, brouillon vide", () => {
    mount();
    connection.emitView(playerView());
    expect(root.innerHTML).toMatchInlineSnapshot(`"<div class="page-body"><h1>Lien d'organisateur invalide</h1><p>Ce lien ne donne pas la main sur la partie. Utilise celui que tu as reçu à la création.</p><a href="#/">Retour à l'accueil</a></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p>"`);
    connection.emitGone();
    expect(body().innerHTML).toMatchInlineSnapshot(`"<h1>Partie introuvable</h1><p>Elle a peut-être été supprimée (les parties disparaissent 30 jours après leur dernière activité).</p><a href="#/">Retour à l'accueil</a>"`);
    connection.emitView(adminView());
    expect(root.innerHTML.replace(/profile-name-\d+/g, "N")).toMatchInlineSnapshot(`"<div class="page-body"><h1>Rallye</h1><p class="game-code">Code de la partie : <strong>ABC123</strong></p><details class="owner-link" open=""><summary>Ton lien d'organisateur (la seule clé de la partie)</summary><p class="hint">Seule clé de la partie : perdue, tu perds la main. Envoie-la-toi (mail, notes).</p><p><code>http://localhost:3000/#/admin/ABC123/ttttttttttttttttttttttttttttttttttttttttttt</code></p><div class="actions"><button type="button" class="btn">Copier le lien d'organisateur</button></div></details><p class="steps"><span class="is-current"><b>1</b> Questions</span><span class=""><b>2</b> Imprimer</span><span class=""><b>3</b> Démarrer</span><span class=""><b>4</b> Dévoiler</span></p><p class="hint">Ajoute toutes tes questions avant de démarrer : après, on n'en ajoute plus, et une question ne se corrige que tant que personne n'a répondu.</p><section class="panel"><div class="editor-wrap"><button type="button" class="btn" hidden="">Ajouter une question</button><form class="editor" novalidate=""><h3>Nouvelle question</h3><label for="q-text">Question</label><textarea id="q-text" aria-describedby="q-format" rows="2" maxlength="200" required=""></textarea><p class="format-help" id="q-format">Mise en forme, pour la question comme pour les réponses : **gras**, *italique*, __souligné__, ~~barré~~.</p><label for="q-kind">Type</label><select id="q-kind"><option value="quiz">Quiz (une bonne réponse)</option><option value="poll">Sondage (pas de bonne réponse)</option></select><fieldset><legend>Réponses proposées (coche la bonne)</legend><div class="answer-rows"><div class="answer-row"><label class="radio-hit"><input type="radio" name="q-correct" aria-label="La réponse 1 est la bonne" checked=""></label><input type="text" aria-label="Réponse 1" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 1" disabled="">✕</button></div><div class="answer-row"><label class="radio-hit"><input type="radio" name="q-correct" aria-label="La réponse 2 est la bonne"></label><input type="text" aria-label="Réponse 2" maxlength="80" value=""><button type="button" class="btn" aria-label="Retirer la réponse 2" disabled="">✕</button></div></div><button type="button" class="btn">Ajouter une réponse</button></fieldset><details class="place-block"><summary>Où est l'objet ? (facultatif)</summary><label for="q-place">Imprimé sur la carte du QR code, jamais dans les questions</label><input id="q-place" type="text" maxlength="60" placeholder="Ex. sous l'escalier"></details><label class="check" for="q-shuffle"><input id="q-shuffle" type="checkbox"><span>Mélanger l'ordre des réponses, différemment pour chaque joueur</span></label><p class="warning" role="status"></p><p class="hint" role="status"></p><p class="error" role="alert"></p><div class="actions"><button type="submit" class="btn primary">Ajouter la question</button><button type="button" class="btn" hidden="">Fermer</button></div></form></div></section><p class="hint">Ajoute au moins une question pour pouvoir démarrer.</p><section class="panel"><h2>Réglages</h2><div><label class="check" for="navigation"><input id="navigation" type="checkbox" checked=""><span>Les joueurs peuvent passer d'une question à l'autre</span></label><p class="hint">Décoché, la page d'une question n'affiche ni « Question suivante » ni la liste des questions : on ne trouve la suite qu'en scannant l'objet.</p></div><p class="actions"><a class="btn" href="#/print/ABC123/ttttttttttttttttttttttttttttttttttttttttttt">Imprimer les QR codes</a></p><details class="link-block"><summary>Renommer la partie</summary><form class="inline-form"><label for="title">Titre de la partie</label><input id="title" type="text" maxlength="80" value="Rallye" required=""><button type="submit" class="btn">Renommer</button></form></details></section><details class="more-actions"><summary>Dupliquer ou supprimer la partie</summary><section class="panel"><h2>Dupliquer</h2><p class="hint">Crée une nouvelle partie avec les mêmes questions et réponses, sans joueurs ni résultats. Celle-ci reste telle quelle.</p><button type="button" class="btn">Dupliquer cette partie</button><p class="error" role="alert"></p></section><section class="panel"><h2>Supprimer</h2><p class="hint">Efface la partie, ses questions et les réponses de tous les joueurs. Les QR codes déjà imprimés ne mènent plus nulle part. Cela ne se défait pas.</p><p class="actions"><button type="button" class="btn">Supprimer la partie</button></p></section></details></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p>"`);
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
  it("se replie en partie démarrée, sous le code de la partie, et se copie", () => {
    mount();
    connection.emitView(adminView({ started: true, questions: [adminQuestion()] }));
    const owner = body().querySelector(".owner-link")!;
    expect(owner.tagName).toBe("DETAILS");
    expect(owner.querySelector("summary")!.textContent).toBe("Ton lien d'organisateur (la seule clé de la partie)");
    expect(owner.closest("#tab-settings")).not.toBeNull();
    expect(owner.querySelector("code")!.textContent).toContain(`#/admin/ABC123/${TOKEN}`);
    expect(button("Copier le lien d'organisateur")).toBeDefined();
  });

  it("donne le code de la partie, en brouillon comme en partie", () => {
    mount();
    connection.emitView(adminView());
    expect(body().querySelector(".game-code")!.textContent).toBe("Code de la partie : ABC123");
    connection.emitView(adminView({ started: true }));
    expect(body().querySelector(".game-code")!.textContent).toBe("Code de la partie : ABC123 · aucun joueur");
    connection.emitView(adminView({ started: true, players: [adminPlayer({ name: "Léa", answered: 0 }), adminPlayer({ name: "Tom", answered: 0 })] }));
    expect(body().querySelector(".game-code")!.textContent).toBe("Code de la partie : ABC123 · 2 joueurs");
  });

  it("dit « Copié ✓ » sur le bouton, puis le remet", async () => {
    vi.useFakeTimers();
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
    mount();
    connection.emitView(adminView());
    const copy = button("Copier le lien d'organisateur")!;
    copy.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(copy.textContent).toBe("Copié ✓");
    await vi.advanceTimersByTimeAsync(COPIED_MS);
    expect(copy.textContent).toBe("Copier le lien d'organisateur");
    vi.useRealTimers();
  });

  it("laisse le bouton tel quel quand la copie échoue", async () => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockRejectedValue(new Error("non")) }, configurable: true });
    mount();
    connection.emitView(adminView());
    const copy = button("Copier le lien d'organisateur")!;
    copy.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(copy.textContent).toBe("Copier le lien d'organisateur");
    expect(document.getElementById("status")!.textContent).toContain("Copie impossible");
  });

  it("propose le partage seulement si le téléphone sait le faire", () => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    mount();
    connection.emitView(adminView());
    expect(button("Partager")).toBeUndefined();
    const share = vi.fn().mockRejectedValue(new Error("annulé"));
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    connection.emitView(adminView({ title: "Autre" }));
    button("Partager")!.click();
    expect(button("Partager").outerHTML).toBe('<button type="button" class="btn">Partager</button>');
    expect(share).toHaveBeenCalledExactlyOnceWith({ title: "Lien d'organisateur DevineQuoi", url: `${location.origin}${location.pathname}#/admin/ABC123/${TOKEN}` });
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
  });
});

describe("lien d'organisateur ouvert à la première arrivée", () => {
  const owner = () => body().querySelector<HTMLDetailsElement>("details.owner-link")!;

  it("s'ouvre tant qu'on ne l'a pas mis de côté", () => {
    mount();
    connection.emitView(adminView());
    expect(owner().open).toBe(true);
  });

  it("est replié dès qu'il y a une question, ou quand la partie est démarrée", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion()] }));
    expect(owner().open).toBe(false);
    connection.emitView(adminView({ started: true, questions: [adminQuestion()] }));
    expect(owner().open).toBe(false);
  });

  it("reste replié une fois copié", async () => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
    mount();
    connection.emitView(adminView());
    button("Copier le lien d'organisateur").click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(ownerKeySaved("ABC123")).toBe(true);
    connection.emitView(adminView({ title: "Autre" }));
    expect(owner().open).toBe(false);
  });

  it("copie aussi un lien de question, sans toucher au lien d'organisateur", async () => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
    mount();
    connection.emitView(adminView({ started: true, questions: [adminQuestion()] }));
    const copy = Array.from(body().querySelectorAll<HTMLButtonElement>("details.link-block button")).find((b) => b.textContent === "Copier le lien")!;
    copy.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(copy.textContent).toBe("Copié ✓");
    expect(ownerKeySaved("ABC123")).toBe(false);
  });

  it("reste replié une fois partagé", () => {
    Object.defineProperty(navigator, "share", { value: vi.fn().mockResolvedValue(undefined), configurable: true });
    mount();
    connection.emitView(adminView());
    button("Partager").click();
    expect(ownerKeySaved("ABC123")).toBe(true);
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
  });

  it("reste replié une fois refermé à la main, mais pas quand il s'ouvre", () => {
    mount();
    connection.emitView(adminView());
    owner().dispatchEvent(new Event("toggle"));
    expect(ownerKeySaved("ABC123")).toBe(false);
    owner().open = false;
    owner().dispatchEvent(new Event("toggle"));
    expect(ownerKeySaved("ABC123")).toBe(true);
  });
});

describe("préparation et déroulement", () => {
  it("rappelle l'ordre des étapes et propose d'imprimer avec le démarrage", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion()] }));
    expect(texts("p.steps span")).toEqual(["1 Questions", "2 Imprimer", "3 Démarrer", "4 Dévoiler"]);
    expect(texts("p.steps .is-current")).toEqual(["2 Imprimer"]);
    expect(texts("p.steps .is-done")).toEqual(["1 Questions"]);
    expect(texts(".hint")).toContain("Ajoute toutes tes questions avant de démarrer : après, on n'en ajoute plus, et une question ne se corrige que tant que personne n'a répondu.");
    // Imprimer est dans les réglages ; Démarrer est seul dans sa barre fixe, avec ce qu'il fait.
    expect(body().querySelector("section.panel .btn[href*='print']")!.textContent).toBe("Imprimer les QR codes");
    const bar = button("Démarrer la partie").parentElement!;
    expect([bar.className, Array.from(bar.children).map((child) => child.textContent)]).toEqual(["next-bar draft-bar", ["Démarrer fige la liste : plus de nouvelle question ensuite.", "Démarrer la partie", ""]]);
    connection.emitView(adminView());
    expect(texts("p.steps .is-current")).toEqual(["1 Questions"]);
  });

  it("garde la répartition et le QR code derrière « Résultats et QR code »", () => {
    mount();
    connection.emitView(adminView({ started: true, questions: [adminQuestion({ counts: [1, 0], answered: 1 })] }));
    const details = body().querySelector("ol.cards details.link-block")!;
    expect(details.querySelector("summary")!.textContent).toBe("Actions, résultats et QR code");
    expect(details.querySelectorAll(".results li")).toHaveLength(2);
    expect(details.querySelector(".qr")).not.toBeNull();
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
      question: { id: expect.stringMatching(/^[a-z0-9]{8}$/), text: "Sondage ?", kind: "poll", answers: ["A", "B", "C"], correct: null, shuffle: true, place: "" },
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
    expect(body().querySelector(".next-bar .error")!.textContent).toBe("Une question n'est pas enregistrée : enregistre-la ou annule-la avant de démarrer.");
  });

  it("efface ce message dès qu'on démarre pour de bon", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion()] }));
    button("Ajouter une question").click();
    typeQuestion();
    confirm("Démarrer la partie", "Confirmer : démarrer");
    const startError = () => body().querySelector(".next-bar .error")!.textContent;
    expect(startError()).not.toBe("");
    button("Annuler").click();
    confirm("Démarrer la partie", "Confirmer : démarrer");
    expect(startError()).toBe("");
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

describe("corriger, déplacer, rouvrir", () => {
  const draftWith = (...questions: ReturnType<typeof adminQuestion>[]) => adminView({ questions });
  const started = (over = {}) =>
    adminView({
      started: true,
      questions: [adminQuestion({ counts: [1, 2], answered: 3 }), adminQuestion({ id: "q2abcd9z", text: "Fermée", closed: true, counts: [0, 1], answered: 1 }), adminQuestion({ id: "q3abcd9z", text: "Finie", closed: true, revealed: true, counts: [0, 0], answered: 0 })],
      players: [adminPlayer({ name: "Léa", answered: 2 }), adminPlayer({ name: "Tom", answered: 1 })],
      leaderboard: [{ name: "Léa", points: 2 }, { name: "Tom", points: 0 }],
      ...over,
    });

  it("monte et descend les questions d'un brouillon, sans sortir de la liste", () => {
    mount();
    connection.emitView(draftWith(adminQuestion({ id: "q1abcd9z", place: "Sous l'escalier" }), adminQuestion({ id: "q2abcd9z" })));
    const moves = Array.from(body().querySelectorAll<HTMLButtonElement>("ol.cards button[aria-label*='la question']"));
    expect(moves.map((b) => [b.textContent, b.disabled])).toEqual([["Monter", true], ["Descendre", false], ["Monter", false], ["Descendre", true]]);
    moves[3 - 2].click();
    moves[2].click();
    expect(connection.send.mock.calls.map(([msg]) => msg)).toEqual([
      { type: "moveQuestion", id: "q1abcd9z", direction: "down" },
      { type: "moveQuestion", id: "q2abcd9z", direction: "up" },
    ]);
    expect(texts("ol.cards > li > p.hint")).toEqual(["Objet : Sous l'escalier", "Bonne réponse : Un chien · 2 réponses", "Bonne réponse : Un chien · 2 réponses"]);
  });

  it("garde « Démarrer » dans une barre fixe, avec son message d'erreur, même formulaire ouvert", () => {
    mount();
    connection.emitView(draftWith(adminQuestion()));
    const start = button("Démarrer la partie");
    const bar = start.closest(".next-bar.draft-bar")!;
    expect(bar.parentElement).toBe(body());
    expect(bar.querySelector(".error[role=alert]")).not.toBeNull();
  });

  it("propose de corriger une question sans réponse après démarrage, pas les autres", () => {
    mount();
    connection.emitView(adminView({ started: true, questions: [adminQuestion(), adminQuestion({ id: "q2abcd9z", answered: 2 }), adminQuestion({ id: "q3abcd9z", revealed: true, closed: true })], players: [adminPlayer({ name: "Léa", answered: 1 })] }));
    expect(Array.from(body().querySelectorAll("ol.cards > li")).map((card) => Array.from(card.querySelectorAll("details.more button")).some((b) => b.textContent === "Corriger"))).toEqual([true, false, false]);
    expect(body().querySelector("form.editor")!.hasAttribute("hidden")).toBe(true);
    button("Corriger").click();
    expect(body().querySelector("form.editor")!.hasAttribute("hidden")).toBe(false);
    expect(body().querySelector("form.editor h3")!.textContent).toBe("Modifier la question 1 : Que voit-on\u202f?");
    expect(body().querySelector<HTMLButtonElement>(".editor-wrap > button")!.hidden).toBe(true);
  });

  it("efface les réponses d'un joueur après confirmation, seulement s'il en a donné", () => {
    mount();
    connection.emitView(started());
    confirm("Effacer ses réponses", "Confirmer : effacer pour Léa");
    expect(connection.send).toHaveBeenCalledExactlyOnceWith({ type: "clearAnswers", name: "Léa" });
    connection.emitView(started({ players: [adminPlayer({ name: "Zoé", answered: 0 })] }));
    expect(button("Effacer ses réponses")).toBeUndefined();
  });

  it("ne compte pas des réponses sans joueur : plutôt rien que « 0/0 réponses »", () => {
    mount();
    connection.emitView(started({ players: [] }));
    expect(texts("ol.cards > li > p:first-of-type")[0]).toBe("Quiz Réponses ouvertes Prochaine à dévoiler");
    connection.emitView(started({ players: [], questions: [adminQuestion({ place: "Au salon" })] }));
    expect(texts("ol.cards .hint")).toEqual(["Objet : Au salon", "Bonne réponse : Un chien"]);
  });

  it("garde une vue reçue pendant l'armement d'un bouton, et l'affiche quand il retombe", () => {
    vi.useFakeTimers();
    mount();
    connection.emitView(started());
    const card = body().querySelectorAll("ol.cards > li")[1];
    Array.from(card.querySelectorAll("button")).find((b) => b.textContent === "Dévoiler")!.click();
    expect(button("Confirmer : dévoiler la question 2")).toBeDefined();
    connection.emitView(started({ title: "Autre titre" }));
    expect(body().querySelector("h1")!.textContent).not.toBe("Autre titre");
    expect(button("Confirmer : dévoiler la question 2")).toBeDefined();
    connection.emitView(started({ title: "Titre plus récent" }));
    vi.advanceTimersByTime(CONFIRM_DELAY_MS + 50);
    expect(body().querySelector("h1")!.textContent).not.toBe("Titre plus récent");
    vi.advanceTimersByTime(60);
    expect(body().querySelector("h1")!.textContent).toBe("Titre plus récent");
    expect(button("Confirmer : dévoiler la question 2")).toBeUndefined();
    vi.useRealTimers();
  });

  it("n'applique pas les blocs dépliés d'une autre page quand leur nombre change", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion()] }));
    const rename = Array.from(body().querySelectorAll<HTMLDetailsElement>("details:not(.owner-link)")).find((d) => d.textContent!.startsWith("Renommer"))!;
    rename.open = true;
    connection.emitView(started());
    expect(Array.from(body().querySelectorAll<HTMLDetailsElement>("details:not(.owner-link)")).some((d) => d.open)).toBe(false);
  });

  it("affiche tout de suite la vue quand plus rien n'est armé, et garde les blocs dépliés", () => {
    mount();
    connection.emitView(started());
    body().querySelectorAll<HTMLDetailsElement>("ol.cards details")[1].open = true;
    const states = () => Array.from(body().querySelectorAll<HTMLDetailsElement>("ol.cards details")).map((d) => d.open);
    const before = states();
    connection.emitView(started({ title: "Nouveau" }));
    expect(body().querySelector("h1")!.textContent).toBe("Nouveau");
    expect(states()).toEqual(before);
    expect(states()[1]).toBe(true);
  });

  it("oublie la vue gardée au nettoyage", () => {
    vi.useFakeTimers();
    const stop = mount();
    connection.emitView(started());
    body().querySelector<HTMLButtonElement>("ol.cards button")!.click();
    body().querySelectorAll<HTMLButtonElement>("ol.cards button")[1].click();
    connection.emitView(started({ title: "Jamais montré" }));
    stop();
    vi.advanceTimersByTime(CONFIRM_DELAY_MS + 100);
    expect(body().querySelector("h1")!.textContent).not.toBe("Jamais montré");
    vi.useRealTimers();
  });
});

describe("8e passe : correction, ordre, classement", () => {
  const started = (over = {}) =>
    adminView({
      started: true,
      questions: [adminQuestion(), adminQuestion({ id: "q2abcd9z", text: "Deux" })],
      players: [adminPlayer({ name: "Léa", answered: 0 })],
      ...over,
    });

  it("ramène le regard à la carte après une correction enregistrée ou abandonnée", () => {
    mount();
    connection.emitView(started());
    const scroll = vi.mocked(Element.prototype.scrollIntoView);
    scroll.mockClear();
    button("Corriger").click();
    button("Annuler").click();
    expect(scroll).toHaveBeenCalledOnce();
    expect(scroll.mock.contexts[0]).toBe(body().querySelector('[data-question="q1abcd9z"]'));
    expect(scroll).toHaveBeenCalledWith({ block: "center" });
    scroll.mockClear();
    button("Corriger").click();
    body().querySelector("form.editor")!.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(scroll).toHaveBeenCalledOnce();
    connection.emitView(started({ title: "Après" }));
    expect(scroll).toHaveBeenCalledTimes(2);
    connection.emitView(started({ title: "Encore" }));
    expect(scroll).toHaveBeenCalledTimes(2);
  });

  it("nomme dans le repli ce qu'il contient, et marque la question à dévoiler en premier", () => {
    mount();
    connection.emitView(started());
    const cards = Array.from(body().querySelectorAll("ol.cards > li"));
    expect(cards.map((card) => card.className)).toEqual(["card is-next", "card"]);
    expect(cards.map((card) => card.querySelector("details.more > summary")?.textContent)).toEqual(["Actions, résultats et QR code", "Actions, résultats et QR code"]);
    // Sans geste possible, le repli ne garde que les résultats et le QR code, et n'a pas de bloc d'actions.
    connection.emitView(started({ questions: [adminQuestion({ closed: true, answered: 2 })] }));
    expect(body().querySelector("details.more > summary")!.textContent).toBe("Résultats et QR code");
    expect(body().querySelector("details.more > .actions")).toBeNull();
  });

  it("n'oublie pas la carte quand on abandonne une correction, et supporte une carte disparue", () => {
    mount();
    connection.emitView(started());
    const scroll = vi.mocked(Element.prototype.scrollIntoView);
    scroll.mockClear();
    button("Corriger").click();
    button("Annuler").click();
    expect(scroll).toHaveBeenCalledOnce();
    connection.emitView(started({ title: "Après" }));
    expect(scroll).toHaveBeenCalledOnce();
    button("Corriger").click();
    body().querySelector("form.editor")!.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(() => connection.emitView(started({ questions: [adminQuestion({ id: "q2abcd9z", text: "Deux" })] }))).not.toThrow();
  });

  it("marque les gestes repliés comme des boutons ordinaires", () => {
    mount();
    connection.emitView(started());
    const labels = (card: number) => Array.from(body().querySelectorAll("ol.cards > li")[card].querySelectorAll("details.more > .actions button")).map((b) => b.outerHTML);
    expect(labels(0)[0]).toBe('<button type="button" class="btn">Corriger</button>');
    expect(labels(1).find((html) => html.includes("Dévoiler"))).toContain('class="btn"');
  });

  it("nomme la question à dévoiler sur la barre du bas, une fois armée", () => {
    mount();
    connection.emitView(started({ questions: [adminQuestion({ revealed: true, closed: true }), adminQuestion({ id: "q2abcd9z", text: "Deux" })] }));
    const bar = body().querySelector<HTMLButtonElement>(".next-bar button")!;
    expect(bar.textContent).toBe("Dévoiler la question 2");
    bar.click();
    expect(bar.textContent).toBe("Confirmer : question 2");
  });

  it("dit l'effet d'« Effacer ses réponses » seulement s'il y a des joueurs et des questions cachées", () => {
    mount();
    const hint = () => texts(".hint").some((t) => t!.startsWith("« Effacer ses réponses »"));
    connection.emitView(started({ players: [] }));
    expect(hint()).toBe(false);
    connection.emitView(started());
    expect(hint()).toBe(true);
  });

  it("garde « Dévoiler » pour les questions hors ordre ; la prochaine passe par la barre du bas", () => {
    mount();
    connection.emitView(started());
    const cards = body().querySelectorAll("ol.cards > li");
    expect(Array.from(cards[0].querySelectorAll(":scope > p:first-of-type .badge")).map((badge) => badge.textContent)).toEqual(["Quiz", "Réponses ouvertes", "Prochaine à dévoiler"]);
    expect(Array.from(cards[0].querySelectorAll("button")).map((b) => b.textContent)).not.toContain("Dévoiler");
    expect(Array.from(cards[1].querySelectorAll("button")).map((b) => b.textContent)).toContain("Dévoiler");
  });

  it("dit « Aucun joueur pour l'instant » quand un quiz est dévoilé sans classement, et le classement ouvert une fois tout dévoilé", () => {
    mount();
    connection.emitView(started({ questions: [adminQuestion({ revealed: true, closed: true })], players: [], leaderboard: [] }));
    const hint = (text: string) => Array.from(body().querySelectorAll("p.hint")).some((p) => p.textContent === text);
    expect(hint("Aucun joueur pour l'instant.")).toBe(true);
    connection.emitView(started({ questions: [adminQuestion({ revealed: true, closed: true })], leaderboardOpen: true }));
    expect(body().querySelector("#tab-players p > .badge")!.textContent).toBe("Classement ouvert aux joueurs");
  });

  it("garde le classement muet tant qu'aucun quiz n'est dévoilé", () => {
    mount();
    connection.emitView(started({ leaderboard: [{ name: "Léa", points: 0 }] }));
    expect(texts("ul.ranking")).toEqual([]);
    expect(texts(".hint")).toContain("Les points arrivent avec le premier quiz dévoilé.");
    connection.emitView(started({ questions: [adminQuestion({ revealed: true, closed: true })], leaderboard: [{ name: "Léa", points: 1 }] }));
    expect(texts("ul.ranking > li")).toEqual(["1er · Léa : 1"]);
    connection.emitView(started({ questions: [adminQuestion({ kind: "poll", revealed: true, closed: true })], leaderboard: [] }));
    expect(texts(".hint")).toContain("Les points arrivent avec le premier quiz dévoilé.");
  });

  it("rend le focus au geste Monter / Descendre après le déplacement", () => {
    mount();
    const draft = (...ids: string[]) => adminView({ questions: ids.map((id) => adminQuestion({ id })) });
    connection.emitView(draft("q1abcd9z", "q2abcd9z", "q3abcd9z"));
    const move = (id: string, direction: string) => body().querySelector<HTMLButtonElement>(`[data-question="${id}"] [data-move="${direction}"]`)!;
    move("q1abcd9z", "down").click();
    connection.emitView(draft("q2abcd9z", "q1abcd9z", "q3abcd9z"));
    expect(document.activeElement).toBe(move("q1abcd9z", "down"));
    move("q1abcd9z", "down").click();
    connection.emitView(draft("q2abcd9z", "q3abcd9z", "q1abcd9z"));
    // Arrivée en bas : « Descendre » est désactivé, le focus passe à l'autre geste.
    expect(document.activeElement).toBe(move("q1abcd9z", "up"));
  });

  it("garde le focus sur la page quand plus aucun geste de déplacement n'est possible", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ id: "q1abcd9z" })] }));
    body().querySelector<HTMLButtonElement>('[data-move="up"]')!.removeAttribute("disabled");
    body().querySelector<HTMLButtonElement>('[data-move="up"]')!.click();
    connection.emitView(adminView({ questions: [adminQuestion({ id: "q1abcd9z" })] }));
    expect(body().contains(document.activeElement) && document.activeElement !== document.body).toBe(false);
  });
});

describe("9e passe : cartes et joueurs", () => {
  it("replie Copier et Supprimer derrière « Autres actions » en brouillon", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion()] }));
    const card = body().querySelector("ol.cards > li")!;
    expect(Array.from(card.querySelectorAll(":scope > .actions > button")).map((b) => b.textContent)).toEqual(["Modifier"]);
    expect(card.querySelector("details.more > summary")!.textContent).toBe("Plus d'actions");
    expect(Array.from(card.querySelectorAll("details.more button")).map((b) => b.textContent)).toEqual(["Copier", "Supprimer"]);
  });

  it("n'offre plus d'effacer les réponses quand tout est dévoilé", () => {
    mount();
    const view = (revealed: boolean) =>
      adminView({ started: true, questions: [adminQuestion({ revealed, closed: revealed })], players: [adminPlayer({ name: "Léa", answered: 1 })] });
    connection.emitView(view(false));
    expect(button("Effacer ses réponses")).toBeDefined();
    connection.emitView(view(true));
    expect(button("Effacer ses réponses")).toBeUndefined();
    expect(button("Exclure")).toBeDefined();
    expect(texts(".hint").some((hint) => hint!.includes("Effacer ses réponses"))).toBe(false);
  });
});

describe("10e passe : barre du bas", () => {
  it("dit dans la barre combien de joueurs ont répondu à la prochaine question", () => {
    mount();
    const view = (answered: number, players: number) =>
      adminView({ started: true, questions: [adminQuestion({ answered })], players: Array.from({ length: players }, (_, i) => (adminPlayer({ name: `J${i}`, answered: 0 }))) });
    const effect = " Dévoiler montre le résultat aux joueurs et ferme les réponses.";
    connection.emitView(view(0, 0));
    expect(body().querySelector(".next-info")!.textContent).toBe(`Aucun joueur pour l'instant.${effect}`);
    connection.emitView(view(1, 3));
    expect(body().querySelector(".next-info")!.textContent).toBe(`1 joueur sur 3 a répondu.${effect}`);
    connection.emitView(view(2, 3));
    expect(body().querySelector(".next-info")!.textContent).toBe(`2 joueurs sur 3 ont répondu.${effect}`);
  });
});

describe("12e passe : lecture d'un coup d'œil", () => {
  it("distingue l'état de la question du type, par une classe d'état", () => {
    mount();
    connection.emitView(
      adminView({
        started: true,
        questions: [adminQuestion(), adminQuestion({ id: "q2abcd9z", closed: true }), adminQuestion({ id: "q3abcd9z", closed: true, revealed: true })],
        players: [adminPlayer({ name: "Léa", answered: 0 })],
      }),
    );
    expect(Array.from(body().querySelectorAll("ol.cards > li > p:first-of-type .badge[class*=state-]")).map((badge) => badge.className)).toEqual(["badge state-open", "badge state-closed", "badge state-revealed"]);
  });

  it("garde la bonne réponse sous les yeux sans rien ouvrir, et rien pour un sondage non dévoilé", () => {
    mount();
    connection.emitView(adminView({ started: true, questions: [adminQuestion(), adminQuestion({ id: "q2abcd9z", kind: "poll", correct: null })], players: [] }));
    expect(texts("ol.cards > li > p.hint")).toEqual(["Bonne réponse : Un chien"]);
  });

  it("garde le repli pour « Corriger » même sur une question fermée, la prochaine à dévoiler", () => {
    mount();
    connection.emitView(adminView({ started: true, questions: [adminQuestion({ closed: true, answered: 0 })], players: [] }));
    expect(texts("details.more > .actions button")).toEqual(["Corriger"]);
  });

  it("n'offre qu'un seul repli par carte, qui nomme ses gestes, ses résultats et son QR code", () => {
    mount();
    connection.emitView(adminView({ started: true, questions: [adminQuestion()], players: [] }));
    expect(texts("ol.cards details > summary")).toEqual(["Actions, résultats et QR code"]);
  });
});


describe("dupliquer la partie", () => {
  const NEW_TOKEN = "n".repeat(43);
  const source = (over = {}) =>
    adminView({
      title: "Rallye",
      navigation: false,
      questions: [
        adminQuestion({ text: "Un ?", answers: ["A", "B", "C"], correct: 2, shuffle: true, place: "Sous l'escalier", answered: 4, closed: true, revealed: true, counts: [1, 1, 2] }),
        adminQuestion({ id: "q2abcd9z", text: "Deux ?", kind: "poll", correct: null }),
      ],
      players: [adminPlayer({ name: "Léa", answered: 2 })],
      ...over,
    });
  const duplicate = () => button("Dupliquer cette partie");

  it("propose de dupliquer en préparation comme en cours de partie, dans un panneau dédié", () => {
    mount();
    for (const started of [false, true]) {
      connection.emitView(source({ started }));
      expect(duplicate()).toBeDefined();
      const panel = duplicate().closest("section.panel")!;
      expect([panel.querySelector("h2")!.textContent, panel.querySelector("p.hint")!.textContent]).toEqual([
        "Dupliquer",
        "Crée une nouvelle partie avec les mêmes questions et réponses, sans joueurs ni résultats. Celle-ci reste telle quelle.",
      ]);
      expect(panel.querySelector(".error[role=alert]")!.textContent).toBe("");
    }
    // En cours de partie, c'est dans l'onglet Réglages.
    expect(duplicate().closest("#tab-settings")).not.toBeNull();
  });

  it("crée la copie avec de nouveaux identifiants, sans état de jeu, puis ouvre son organisation", async () => {
    vi.mocked(createGame).mockResolvedValue({ ok: true, game: { code: "NEW123", adminToken: NEW_TOKEN } });
    mount();
    connection.emitView(source({ started: true }));
    duplicate().click();
    expect(duplicate().disabled).toBe(true);
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(createGame).toHaveBeenCalledExactlyOnceWith("Rallye (copie)", {
      navigation: false,
      questions: [
        { id: expect.stringMatching(/^[a-z0-9]{6,}$/), text: "Un ?", kind: "quiz", answers: ["A", "B", "C"], correct: 2, shuffle: true, place: "Sous l'escalier" },
        { id: expect.stringMatching(/^[a-z0-9]{6,}$/), text: "Deux ?", kind: "poll", answers: ["Un chat", "Un chien"], correct: null, shuffle: false, place: "" },
      ],
    });
    const [, copy] = vi.mocked(createGame).mock.calls[0];
    expect(copy!.questions.map((question) => question.id)).not.toContain("q1abcd9z");
    expect(copy!.questions.map((question) => question.id)).not.toContain("q2abcd9z");
    expect(new Set(copy!.questions.map((question) => question.id)).size).toBe(2);
    expect(ownedGames()[0]).toEqual({ code: "NEW123", token: NEW_TOKEN, title: "Rallye (copie)" });
    expect(navigate).toHaveBeenCalledExactlyOnceWith(`#/admin/NEW123/${NEW_TOKEN}`);
    expect(duplicate().disabled).toBe(false);
  });

  it("copie les réponses, pas leur tableau, pour que la source reste intacte", async () => {
    vi.mocked(createGame).mockResolvedValue({ ok: true, game: { code: "NEW123", adminToken: NEW_TOKEN } });
    const view = source();
    mount();
    connection.emitView(view);
    duplicate().click();
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    const [, copy] = vi.mocked(createGame).mock.calls[0];
    expect(copy!.questions[0].answers).toEqual(view.questions[0].answers);
    expect(copy!.questions[0].answers).not.toBe(view.questions[0].answers);
  });

  it("garde le titre dans la limite, sans espace avant « (copie) »", async () => {
    vi.mocked(createGame).mockResolvedValue({ ok: true, game: { code: "NEW123", adminToken: NEW_TOKEN } });
    mount();
    // Coupé juste après un espace : « aaaa… (copie) », pas « aaaa…  (copie) ».
    connection.emitView(source({ title: `${"a".repeat(71)} bbbbbbbb` }));
    duplicate().click();
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(vi.mocked(createGame).mock.calls[0][0]).toBe(`${"a".repeat(71)} (copie)`);
    navigate.mockReset();
    vi.mocked(createGame).mockClear();
    connection.emitView(source({ title: "x".repeat(80) }));
    duplicate().click();
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    const title = vi.mocked(createGame).mock.calls[0][0];
    expect([title.length, title.endsWith(" (copie)")]).toEqual([80, true]);
  });

  it("dit pourquoi la copie échoue, sans quitter la page, et rend la main", async () => {
    mount();
    connection.emitView(source());
    for (const [error, message] of [
      ["rate_limited", "Trop de parties créées à la suite. Réessaie dans une minute."],
      ["network", "Impossible de joindre le serveur. Vérifie ta connexion."],
      ["invalid", "Le titre n'a pas été accepté. Essaie un titre plus court."],
    ] as const) {
      vi.mocked(createGame).mockResolvedValueOnce({ ok: false, error });
      duplicate().click();
      await vi.waitFor(() => expect(duplicate().closest("section")!.querySelector(".error")!.textContent).toBe(message));
      expect(duplicate().disabled).toBe(false);
    }
    expect(navigate).not.toHaveBeenCalled();
    expect(ownedGames().map((game) => game.code)).toEqual(["ABC123"]);
    // Un nouvel essai efface l'ancien message.
    vi.mocked(createGame).mockResolvedValueOnce({ ok: true, game: { code: "NEW123", adminToken: NEW_TOKEN } });
    duplicate().click();
    expect(duplicate().closest("section")!.querySelector(".error")!.textContent).toBe("");
  });
});
