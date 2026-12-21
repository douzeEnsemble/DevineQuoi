// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addProfile } from "../lib/profiles";
import { fakeConnection } from "../test/fakeConnection";
import type { Outcome } from "../../shared/types";
import { playerQuestion, playerView } from "../test/factories";
import { fr } from "../lib/typo";
import { mountGame } from "./game";

let root: HTMLElement;
let connection: ReturnType<typeof fakeConnection>;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="status" role="status"></div>';
  root = document.createElement("main");
  document.body.append(root);
  connection = fakeConnection();
  addProfile("Léa");
  mountGame(root, "ABC123", { navigate: vi.fn(), connect: () => connection });
});

const body = () => root.querySelector(".page-body")!;

describe("vue d'ensemble", () => {
  it("attend le début de la partie", () => {
    connection.emitView(playerView({ started: false, questions: [] }));
    expect(body().querySelector("h1")!.textContent).toBe("Rallye");
    expect(body().textContent).toContain("La partie n'a pas encore commencé. Cette page se mettra à jour toute seule.");
    expect(body().querySelector("ol")).toBeNull();
  });

  it("liste les questions avec leur état et propose la suivante", () => {
    connection.emitView(
      playerView({
        questions: [
          playerQuestion({ id: "q1abcdef", text: "Un", revealed: true, closed: true, choice: 0, result: { counts: [1, 0, 0], correct: 1, outcome: "missed" } }),
          playerQuestion({ id: "q2abcdef", text: "Deux", choice: 1 }),
          playerQuestion({ id: "q3abcdef", text: "Trois", closed: true }),
          playerQuestion({ id: "q4abcdef", text: "Quatre" }),
        ],
      }),
    );
    expect(document.title).toBe("Rallye · DevineQuoi");
    expect(Array.from(body().querySelectorAll("ol li")).map((li) => li.textContent)).toEqual([
      "Question 1 · UnRatée",
      "Question 2 · DeuxRépondu",
      "Question 3 · TroisRéponses fermées",
      "Question 4 · QuatreÀ répondre",
    ]);
    expect(Array.from(body().querySelectorAll("ol li a")).map((a) => a.getAttribute("href"))).toEqual(["#/q/ABC123/q1abcdef", "#/q/ABC123/q2abcdef", "#/q/ABC123/q3abcdef", "#/q/ABC123/q4abcdef"]);
    // Plus de bouton qui double la liste, et une seule pastille d'état par ligne.
    expect(body().querySelector("a.btn")).toBeNull();
    expect(Array.from(body().querySelectorAll("ol li")).map((li) => li.querySelectorAll(".badge").length)).toEqual([1, 1, 1, 1]);
    expect(body().querySelector("h2")!.textContent).toBe("Les questions");
  });

  it("navigation coupée : ne liste que les réponses du joueur, sans dire combien il en reste", () => {
    connection.emitView(
      playerView({
        navigation: false,
        questions: [playerQuestion({ id: "q1abcdef", text: "Un" }), playerQuestion({ id: "q2abcdef", text: "Deux", choice: 1 }), playerQuestion({ id: "q3abcdef", text: "Trois" })],
      }),
    );
    expect(Array.from(body().querySelectorAll("h2")).map((el) => el.textContent)).toEqual(["Mes réponses"]);
    expect(Array.from(body().querySelectorAll("ol a")).map((a) => [a.textContent, a.getAttribute("href")])).toEqual([[fr("Question 2 · Deux"), "#/q/ABC123/q2abcdef"]]);
    expect(body().querySelector(".hint")!.textContent).toBe("Code de la partie : ABC123 · 1 question répondue");
    expect(body().textContent).not.toContain("scanne le QR code");
  });

  it("navigation coupée : garde un quiz dévoilé resté sans réponse, pour que le score se vérifie", () => {
    connection.emitView(
      playerView({
        navigation: false,
        score: { points: 1, total: 2, unanswered: 1 },
        questions: [
          playerQuestion({ id: "q1abcdef", text: "Un", revealed: true, closed: true, choice: 1, result: { counts: [0, 1, 0], correct: 1, outcome: "won" } }),
          playerQuestion({ id: "q2abcdef", text: "Deux", revealed: true, closed: true, result: { counts: [0, 1, 0], correct: 1, outcome: "none" } }),
          playerQuestion({ id: "q3abcdef", text: "Trois" }),
        ],
      }),
    );
    expect(Array.from(body().querySelectorAll("ol li")).map((li) => li.textContent)).toEqual([fr("Question 1 · UnRéussie"), fr("Question 2 · DeuxPas répondu")]);
    expect(body().querySelector(".verdict")!.textContent).toBe("Ton score : 1 sur 2 quiz (1 sans réponse).");
  });

  it("navigation coupée et rien de répondu : invite à scanner un objet, sans liste vide", () => {
    connection.emitView(playerView({ navigation: false }));
    expect(body().textContent).toContain("Tu n'as encore répondu à aucune question : scanne le QR code d'un objet.");
    expect(body().querySelector("ol")).toBeNull();
  });

  it("dit que c'est fini quand tout est dévoilé", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ revealed: true, closed: true, choice: 0 })] }));
    expect(body().textContent).toContain("C'est fini : toutes les questions sont dévoilées. Merci d'avoir joué !");
    expect(body().querySelector(".hint:last-of-type")!.textContent).toContain("Si l'organisateur ouvre le classement");
    connection.emitView(playerView({ questions: [playerQuestion({ revealed: true, closed: true, choice: 0 })], leaderboard: [{ name: "Léa", points: 1 }] }));
    expect(body().textContent).not.toContain("Si l'organisateur ouvre le classement");
    connection.emitView(playerView({ questions: [playerQuestion({ revealed: true, closed: true, choice: 0 }), playerQuestion({ id: "q2abcdef" })] }));
    expect(body().textContent).not.toContain("C'est fini");
  });

  it("montre le score seulement s'il y a des quiz dévoilés", () => {
    connection.emitView(playerView({ score: { points: 0, total: 0, unanswered: 0 } }));
    expect(body().querySelector(".verdict")).toBeNull();
    connection.emitView(playerView({ score: { points: 2, total: 3, unanswered: 0 } }));
    expect(body().querySelector(".verdict")!.textContent).toBe("Ton score : 2 sur 3 quiz.");
    // Un quiz dévoilé sans réponse compte dans le total : le score le dit, sinon il semble faux.
    connection.emitView(playerView({ score: { points: 5, total: 6, unanswered: 1 } }));
    expect(body().querySelector(".verdict")!.textContent).toBe("Ton score : 5 sur 6 quiz (1 sans réponse).");
    connection.emitView(playerView({ score: null, title: "Autre" }));
    expect(body().querySelector(".verdict")).toBeNull();
  });

  it("montre le classement une fois ouvert", () => {
    connection.emitView(playerView());
    expect(Array.from(body().querySelectorAll("h2")).map((h2) => h2.textContent)).toEqual(["Les questions"]);
    connection.emitView(playerView({ leaderboard: [{ name: "Zoé", points: 2 }, { name: "Léa", points: 1 }] }));
    expect(Array.from(body().querySelectorAll("h2")).map((h2) => h2.textContent)).toEqual(["Les questions", "Classement"]);
    expect(Array.from(body().querySelectorAll("section li")).map((li) => li.textContent)).toEqual(["1er · Zoé : 2", "2e · Léa : 1 (toi)"]);
    expect(body().querySelector(".stamp")!.textContent).toBe("Tu es 2e sur 2");
    connection.emitView(playerView({ leaderboard: [{ name: "Léa", points: 3 }, { name: "Zoé", points: 2 }] }));
    expect(body().querySelector(".stamp")!.textContent).toBe("Tu es 1er sur 2");
    connection.emitView(playerView({ me: null, leaderboard: [{ name: "Zoé", points: 2 }] }));
    expect(body().querySelector(".stamp")).toBeNull();
  });

  it("ne départage pas les égalités : « à égalité »", () => {
    connection.emitView(playerView({ leaderboard: [{ name: "Zoé", points: 2 }, { name: "Ana", points: 0 }, { name: "Léa", points: 0 }] }));
    expect(body().querySelector(".stamp")!.textContent).toBe("Tu es 2e sur 3");
    expect(body().querySelector(".stamp + .hint")!.textContent).toBe("À égalité avec Ana.");
    connection.emitView(playerView({ leaderboard: [{ name: "Léa", points: 1 }, { name: "Ana", points: 1 }] }));
    expect(body().querySelector(".stamp")!.textContent).toBe("Tu es 1er sur 2");
    expect(body().querySelector(".stamp + .hint")!.textContent).toBe("À égalité avec Ana.");
    connection.emitView(playerView({ leaderboard: [{ name: "Léa", points: 2 }, { name: "Ana", points: 1 }] }));
    expect(body().querySelector(".stamp + .hint")).toBeNull();
  });

  it("marque le bilan comme le tampon : plein si réussie, en pointillés si ratée", () => {
    const result = (outcome: "won" | "missed") => ({ counts: [1, 1, 0], correct: 1, outcome });
    connection.emitView(
      playerView({
        questions: [
          playerQuestion({ id: "q1abcdef", revealed: true, closed: true, choice: 1, result: result("won") }),
          playerQuestion({ id: "q2abcdef", revealed: true, closed: true, choice: 0, result: result("missed") }),
          playerQuestion({ id: "q3abcdef" }),
        ],
      }),
    );
    expect(Array.from(body().querySelectorAll("ol li .badge")).map((badge) => badge.className)).toEqual(["badge badge-won", "badge badge-missed", "badge"]);
  });

  it("dit le rang en grand : tampon plein pour le premier seulement, jusqu'au 11e, et les égalités à plusieurs", () => {
    const board = (n: number) => Array.from({ length: n }, (_, i) => ({ name: i === n - 1 ? "Léa" : `J${i}`, points: n - i }));
    connection.emitView(playerView({ leaderboard: board(11) }));
    expect(body().querySelector(".stamp")!.textContent).toBe("Tu es 11e sur 11");
    expect(body().querySelector(".stamp")!.className).toBe("stamp stamp-big");
    connection.emitView(playerView({ leaderboard: [{ name: "Léa", points: 3 }, { name: "Ana", points: 1 }] }));
    expect(body().querySelector(".stamp")!.className).toBe("stamp stamp-big stamp-won");
    connection.emitView(playerView({ leaderboard: [{ name: "Léa", points: 1 }, { name: "Ana", points: 1 }, { name: "Tom", points: 1 }] }));
    expect(body().querySelector(".stamp + .hint")!.textContent).toBe("À égalité avec Ana, Tom.");
  });

  it("compte les questions répondues, au singulier jusqu'à une", () => {
    const hint = () => body().querySelector(".page-body > .hint, .hint")!.textContent;
    const qs = (choices: Array<number | null>) => choices.map((choice, i) => playerQuestion({ id: `q${i}abcdef`, choice }));
    connection.emitView(playerView({ questions: qs([null, null, null]) }));
    expect(hint()).toBe("Code de la partie : ABC123 · 0 question répondue sur 3");
    connection.emitView(playerView({ questions: qs([0, null, null]) }));
    expect(hint()).toBe("Code de la partie : ABC123 · 1 question répondue sur 3");
    connection.emitView(playerView({ questions: qs([0, 1, null]) }));
    expect(hint()).toBe("Code de la partie : ABC123 · 2 questions répondues sur 3");
  });

  it("ne dit pas « C'est fini » d'une partie sans question", () => {
    connection.emitView(playerView({ questions: [] }));
    expect(body().textContent).not.toContain("C'est fini");
  });

  it("donne à ma ligne du classement la forme d'un billet", () => {
    connection.emitView(playerView({ leaderboard: [{ name: "Zoé", points: 2 }, { name: "Léa", points: 1 }] }));
    expect(Array.from(body().querySelectorAll("ul.ranking > li")).map((li) => li.className)).toEqual(["", "is-me"]);
  });

  it("dit mon bilan sur chaque question dévoilée", () => {
    // Le bilan est le verdict du serveur, jamais recalculé ici : un choix qui semble juste reste « Ratée » si le serveur l'a jugé ainsi.
    const result = (correct: number | null, outcome: Outcome) => ({ counts: [1, 1, 0], correct, outcome });
    connection.emitView(
      playerView({
        questions: [
          playerQuestion({ id: "q1abcdef", text: "Un", revealed: true, closed: true, choice: 1, result: result(1, "won") }),
          playerQuestion({ id: "q2abcdef", text: "Deux", revealed: true, closed: true, choice: 1, result: result(1, "missed") }),
          playerQuestion({ id: "q3abcdef", text: "Trois", revealed: true, closed: true, choice: null, result: result(1, "none") }),
          playerQuestion({ id: "q4abcdef", text: "Quatre", kind: "poll", revealed: true, closed: true, choice: 2, result: result(null, "poll") }),
        ],
      }),
    );
    expect(Array.from(body().querySelectorAll("ol li .badge")).map((badge) => badge.textContent)).toEqual(["Réussie", "Ratée", "Pas répondu", "Résultat du sondage"]);
  });

  it("propose les notifications aux joueurs inscrits seulement", async () => {
    connection.emitView(playerView({ me: null }));
    expect(body().querySelector(".notify")).toBeNull();
    connection.emitView(playerView({ me: "Léa" }));
    expect(body().querySelector(".notify")).not.toBeNull();
    body().querySelector<HTMLButtonElement>(".notify button")!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.getElementById("status")!.textContent).toContain("Ce navigateur ne permet pas les notifications");
  });
});

describe("mise en forme", () => {
  it("garde les espaces autour d'un gras : le texte du lien est un seul élément flex", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ id: "q1abcdef", text: "Le **chat** noir" })] }));
    expect(body().querySelector("ol li a")!.outerHTML).toBe('<a href="#/q/ABC123/q1abcdef"><span>Question 1 · Le <strong>chat</strong> noir</span></a>');
  });
});

describe("structure", () => {
  it("a une structure exacte", () => {
    connection.emitView(
      playerView({
        score: { points: 1, total: 2, unanswered: 0 },
        questions: [playerQuestion({ id: "q1abcdef", text: "Un", choice: 0 }), playerQuestion({ id: "q2abcdef", text: "Deux" })],
        leaderboard: [{ name: "Léa", points: 1 }],
      }),
    );
    expect(root.innerHTML.replace(/profile-name-\d+/g, "profile-name-N")).toMatchInlineSnapshot(`"<p class="warning" role="status"></p><div class="page-body"><h1>Rallye</h1><p class="hint">Code de la partie : ABC123 · 1 question répondue sur 2</p><div><p class="stamp stamp-big stamp-won">Tu es 1<sup>er</sup> sur 1</p></div><p class="verdict">Ton score : 1 sur 2 quiz.</p><h2>Les questions</h2><ol class="plain-list"><li class="row"><a href="#/q/ABC123/q1abcdef"><span>Question 1 · Un</span></a><span class="states"><span class="badge">Répondu</span></span></li><li class="row"><a href="#/q/ABC123/q2abcdef"><span>Question 2 · Deux</span></a><span class="states"><span class="badge">À répondre</span></span></li></ol><section><h2>Classement</h2><p class="hint">Un point par bonne réponse à un quiz dévoilé ; les sondages ne comptent pas.</p><ul class="plain-list ranking"><li class="is-me">1er · Léa : 1 (toi)</li></ul></section><div class="notify"><button type="button" class="btn">Me prévenir des résultats</button><p class="hint">Les notifications ne concernent que cette partie.</p></div></div><div class="banner-slot"></div><p class="error" role="alert"></p><div class="unconfirmed"></div><p class="hint" role="status"></p><details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
  });
});
