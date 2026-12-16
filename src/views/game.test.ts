// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addProfile } from "../lib/profiles";
import { fakeConnection } from "../test/fakeConnection";
import { playerQuestion, playerView } from "../test/factories";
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
          playerQuestion({ id: "q1abcdef", text: "Un", revealed: true, closed: true, choice: 0 }),
          playerQuestion({ id: "q2abcdef", text: "Deux", choice: 1 }),
          playerQuestion({ id: "q3abcdef", text: "Trois", closed: true }),
          playerQuestion({ id: "q4abcdef", text: "Quatre" }),
        ],
      }),
    );
    expect(document.title).toBe("Rallye · DevineQuoi");
    expect(Array.from(body().querySelectorAll("ol li")).map((li) => li.textContent)).toEqual([
      "Un Résultat dévoilé",
      "Deux Répondu",
      "Trois Réponses closes",
      "Quatre À répondre",
    ]);
    expect(Array.from(body().querySelectorAll("ol li a")).map((a) => a.getAttribute("href"))).toEqual(["#/q/ABC123/q1abcdef", "#/q/ABC123/q2abcdef", "#/q/ABC123/q3abcdef", "#/q/ABC123/q4abcdef"]);
    expect(body().querySelector("a.btn")!.getAttribute("href")).toBe("#/q/ABC123/q4abcdef");
    expect(body().querySelector("a.btn")!.textContent).toBe("Question suivante");
    expect(body().querySelector("h2")!.textContent).toBe("Les questions");
  });

  it("ne propose rien quand tout est répondu", () => {
    connection.emitView(playerView({ questions: [playerQuestion({ choice: 0 })] }));
    expect(body().querySelector("a.btn")).toBeNull();
  });

  it("montre le score seulement s'il y a des quiz dévoilés", () => {
    connection.emitView(playerView({ score: { points: 0, total: 0 } }));
    expect(body().querySelector(".verdict")).toBeNull();
    connection.emitView(playerView({ score: { points: 2, total: 3 } }));
    expect(body().querySelector(".verdict")!.textContent).toBe("Ton score : 2 sur 3.");
    connection.emitView(playerView({ score: null, title: "Autre" }));
    expect(body().querySelector(".verdict")).toBeNull();
  });

  it("montre le classement une fois ouvert", () => {
    connection.emitView(playerView());
    expect(Array.from(body().querySelectorAll("h2")).map((h2) => h2.textContent)).toEqual(["Les questions"]);
    connection.emitView(playerView({ leaderboard: [{ name: "Zoé", points: 2 }, { name: "Léa", points: 1 }] }));
    expect(Array.from(body().querySelectorAll("h2")).map((h2) => h2.textContent)).toEqual(["Les questions", "Classement"]);
    expect(Array.from(body().querySelectorAll("section li")).map((li) => li.textContent)).toEqual(["Zoé : 2", "Léa : 1"]);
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

describe("structure", () => {
  it("a une structure exacte", () => {
    connection.emitView(
      playerView({
        score: { points: 1, total: 2 },
        questions: [playerQuestion({ id: "q1abcdef", text: "Un", choice: 0 }), playerQuestion({ id: "q2abcdef", text: "Deux" })],
        leaderboard: [{ name: "Léa", points: 1 }],
      }),
    );
    expect(root.innerHTML.replace(/profile-name-\d+/g, "profile-name-N")).toMatchInlineSnapshot(`"<div class="page-body"><h1>Rallye</h1><p class="verdict">Ton score : 1 sur 2.</p><p><a class="btn primary" href="#/q/ABC123/q2abcdef">Question suivante</a></p><h2>Les questions</h2><ol class="plain-list"><li><a href="#/q/ABC123/q1abcdef">Un</a> <span class="badge">Répondu</span></li><li><a href="#/q/ABC123/q2abcdef">Deux</a> <span class="badge">À répondre</span></li></ol><section><h2>Classement</h2><ol><li>Léa : 1</li></ol></section><div class="notify"><button type="button" class="btn">Me prévenir des résultats</button><p class="hint">Les notifications ne concernent que ce jeu.</p></div></div><p class="error" role="alert"></p><p class="hint" role="status"></p><details class="switcher"><summary>Tu joues en tant que Léa</summary><form class="inline-form"><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" required="" autocomplete="nickname"><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
  });
});
