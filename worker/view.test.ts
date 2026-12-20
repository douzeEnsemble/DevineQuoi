import { describe, expect, it } from "vitest";
import type { ClientMessage, GameState } from "../shared/types";
import { applyMessage, createGame } from "./reducer";
import { adminView, playerView } from "./view";

const ids = ["player-0000000001", "player-0000000002", "player-0000000003"];

function play(state: GameState, ...messages: ClientMessage[]): GameState {
  for (const msg of messages) {
    const result = applyMessage(state, msg);
    if (!result.ok) throw new Error(`${msg.type}: ${result.error}`);
  }
  return state;
}

const answer = (n: number, questionId: string, choice: number): ClientMessage => ({
  type: "answer",
  playerId: ids[n],
  questionId,
  choice,
});

// Deux quiz (bonnes réponses 1 et 0) et un sondage ; Léa, Tom, Zoé.
function game(): GameState {
  return play(
    createGame("abc123", "Rallye")!,
    { type: "addQuestion", question: { id: "q1abcd", text: "Un", kind: "quiz", answers: ["A", "B"], correct: 1, shuffle: false } },
    { type: "addQuestion", question: { id: "q2abcd", text: "Deux", kind: "quiz", answers: ["A", "B", "C"], correct: 0, shuffle: true, place: "Sous l'escalier" } },
    { type: "addQuestion", question: { id: "q3abcd", text: "Trois", kind: "poll", answers: ["A", "B"], correct: null, shuffle: false } },
    { type: "start" },
    { type: "join", playerId: ids[0], name: "Zoé" },
    { type: "join", playerId: ids[1], name: "Léa" },
    { type: "join", playerId: ids[2], name: "Tom" },
  );
}

describe("playerView", () => {
  it("ne montre aucune question avant le démarrage", () => {
    const state = createGame("abc123", "Rallye")!;
    play(state, { type: "addQuestion", question: { id: "q1abcd", text: "Un", kind: "quiz", answers: ["A", "B"], correct: 0, shuffle: false } });
    expect(playerView(state, null)).toEqual({
      code: "abc123",
      title: "Rallye",
      started: false,
      me: null,
      score: null,
      questions: [],
      leaderboard: null,
      navigation: true,
    });
  });

  it("dit à chaque joueur si les réponses d'une question sont à mélanger", () => {
    const view = playerView(game(), ids[0]);
    expect(view.questions.map((question) => question.shuffle)).toEqual([false, true, false]);
  });

  it("n'expose ni la bonne réponse ni les réponses des autres avant le dévoilement", () => {
    const state = play(game(), answer(0, "q1abcd", 1), answer(1, "q1abcd", 0));
    const view = playerView(state, ids[0]);
    expect(view.me).toBe("Zoé");
    expect(view.started).toBe(true);
    expect(view.questions[0]).toEqual({
      id: "q1abcd",
      text: "Un",
      kind: "quiz",
      answers: ["A", "B"],
      shuffle: false,
      closed: false,
      revealed: false,
      choice: 1,
      agree: { count: 1, total: 2 },
      result: null,
    });
    expect(JSON.stringify(view)).not.toContain(ids[1]);
    expect(JSON.stringify(view)).not.toContain("correct");
  });

  it("compte ceux qui ont répondu comme moi", () => {
    const state = play(game(), answer(0, "q2abcd", 2), answer(1, "q2abcd", 2), answer(2, "q2abcd", 0));
    expect(playerView(state, ids[0]).questions[1].agree).toEqual({ count: 2, total: 3 });
    expect(playerView(state, ids[2]).questions[1].agree).toEqual({ count: 1, total: 3 });
  });

  it("n'affiche pas de pourcentage pour moi seul, ni avant ma réponse", () => {
    const state = play(game(), answer(0, "q1abcd", 1));
    expect(playerView(state, ids[0]).questions[0]).toMatchObject({ choice: 1, agree: null });
    expect(playerView(state, ids[1]).questions[0]).toMatchObject({ choice: null, agree: null });
    play(state, answer(2, "q1abcd", 0));
    expect(playerView(state, ids[1]).questions[0]).toMatchObject({ choice: null, agree: null });
  });

  it("n'attend pas plus de deux réponses pour afficher le pourcentage", () => {
    const state = play(game(), answer(0, "q1abcd", 1), answer(1, "q1abcd", 1));
    expect(playerView(state, ids[0]).questions[0].agree).toEqual({ count: 2, total: 2 });
  });

  it("ne mélange pas les réponses de questions différentes", () => {
    const state = play(game(), answer(0, "q1abcd", 1), answer(1, "q2abcd", 1));
    expect(playerView(state, ids[0]).questions[0].agree).toBeNull();
    expect(playerView(state, ids[0]).questions[1]).toMatchObject({ choice: null });
  });

  it("montre le résultat une fois dévoilé, et plus le pourcentage", () => {
    const state = play(game(), answer(0, "q1abcd", 1), answer(1, "q1abcd", 0), answer(2, "q1abcd", 1), { type: "revealQuestion", id: "q1abcd" });
    const question = playerView(state, ids[0]).questions[0];
    expect(question).toMatchObject({ closed: true, revealed: true, choice: 1, agree: null });
    expect(question.result).toEqual({ counts: [1, 2], correct: 1, outcome: "won" });
    expect(playerView(state, ids[1]).questions[0].result!.outcome).toBe("missed");
    expect(playerView(state, ids[0]).questions[2].result).toBeNull();
  });

  it("donne correct: null pour un sondage dévoilé", () => {
    const state = play(game(), answer(1, "q3abcd", 1), { type: "revealQuestion", id: "q3abcd" });
    expect(playerView(state, ids[0]).questions[2].result).toEqual({ counts: [0, 1], correct: null, outcome: "none" });
    expect(playerView(state, ids[1]).questions[2].result!.outcome).toBe("poll");
  });

  it("calcule mon score sur les quiz dévoilés seulement", () => {
    const state = play(game(), answer(0, "q1abcd", 1), answer(0, "q2abcd", 0), answer(0, "q3abcd", 0));
    expect(playerView(state, ids[0]).score).toEqual({ points: 0, total: 0, unanswered: 0 });
    play(state, { type: "revealQuestion", id: "q1abcd" }, { type: "revealQuestion", id: "q3abcd" });
    expect(playerView(state, ids[0]).score).toEqual({ points: 1, total: 1, unanswered: 0 });
    play(state, { type: "revealQuestion", id: "q2abcd" });
    expect(playerView(state, ids[0]).score).toEqual({ points: 2, total: 2, unanswered: 0 });
  });

  it("ne donne aucun point pour une mauvaise réponse", () => {
    const state = play(game(), answer(1, "q1abcd", 0), { type: "revealAll" });
    expect(playerView(state, ids[1]).score).toEqual({ points: 0, total: 2, unanswered: 1 });
  });

  it("traite un joueur inconnu comme un spectateur", () => {
    const view = playerView(game(), "player-9999999999");
    expect(view.me).toBeNull();
    expect(view.score).toBeNull();
    expect(view.questions[0].choice).toBeNull();
    expect(playerView(game(), null).me).toBeNull();
  });

  it("cache le classement tant qu'il n'est pas ouvert, puis le trie", () => {
    const state = play(
      game(),
      answer(0, "q1abcd", 1),
      answer(1, "q1abcd", 1),
      answer(2, "q1abcd", 0),
      answer(1, "q2abcd", 0),
      { type: "revealAll" },
    );
    expect(playerView(state, ids[0]).leaderboard).toBeNull();
    play(state, { type: "openLeaderboard" });
    expect(playerView(state, ids[0]).leaderboard).toEqual([
      { name: "Léa", points: 2 },
      { name: "Zoé", points: 1 },
      { name: "Tom", points: 0 },
    ]);
  });

  it("ne classe que les joueurs qui ont répondu, ex æquo par ordre alphabétique", () => {
    const empty = play(game(), { type: "openLeaderboard" });
    expect(playerView(empty, null).leaderboard).toEqual([]);
    const state = play(game(), answer(2, "q3abcd", 0), answer(0, "q3abcd", 1), { type: "openLeaderboard" });
    expect(playerView(state, null).leaderboard).toEqual([
      { name: "Tom", points: 0 },
      { name: "Zoé", points: 0 },
    ]);
  });
});

describe("navigation", () => {
  it("reste permise pour une partie créée avant le réglage, et suit l'organisateur ensuite", () => {
    const state = game();
    delete state.navigation;
    expect([playerView(state, null).navigation, adminView(state).navigation]).toEqual([true, true]);
    play(state, { type: "setNavigation", allowed: false });
    expect([playerView(state, null).navigation, adminView(state).navigation]).toEqual([false, false]);
  });
});

describe("adminView", () => {
  it("montre tout : bonnes réponses, décomptes, joueurs", () => {
    const state = play(game(), answer(0, "q1abcd", 1), answer(1, "q1abcd", 1), answer(1, "q2abcd", 2));
    expect(adminView(state)).toEqual({
      code: "abc123",
      title: "Rallye",
      started: true,
      leaderboardOpen: false,
      navigation: true,
      questions: [
        { id: "q1abcd", text: "Un", kind: "quiz", answers: ["A", "B"], correct: 1, shuffle: false, place: "", closed: false, revealed: false, counts: [0, 2], answered: 2 },
        { id: "q2abcd", text: "Deux", kind: "quiz", answers: ["A", "B", "C"], correct: 0, shuffle: true, place: "Sous l'escalier", closed: false, revealed: false, counts: [0, 0, 1], answered: 1 },
        { id: "q3abcd", text: "Trois", kind: "poll", answers: ["A", "B"], correct: null, shuffle: false, place: "", closed: false, revealed: false, counts: [0, 0], answered: 0 },
      ],
      players: [
        { name: "Zoé", answered: 1, score: { points: 0, total: 0, unanswered: 0 }, choices: [1, null, null], outcomes: ["won", "none", "none"] },
        { name: "Léa", answered: 2, score: { points: 0, total: 0, unanswered: 0 }, choices: [1, 2, null], outcomes: ["won", "missed", "none"] },
        { name: "Tom", answered: 0, score: { points: 0, total: 0, unanswered: 0 }, choices: [null, null, null], outcomes: ["none", "none", "none"] },
      ],
      leaderboard: [
        { name: "Léa", points: 0 },
        { name: "Zoé", points: 0 },
      ],
    });
    expect(JSON.stringify(adminView(state))).not.toContain(ids[0]);
  });

  it("montre le classement même fermé aux joueurs, et le brouillon", () => {
    const state = play(game(), answer(0, "q1abcd", 1), { type: "revealAll" }, { type: "openLeaderboard" });
    const view = adminView(state);
    expect(view.leaderboardOpen).toBe(true);
    expect(view.leaderboard[0]).toEqual({ name: "Zoé", points: 1 });
    // Le détail par joueur compte les points comme le joueur les voit.
    expect(view.players[0]).toEqual({ name: "Zoé", answered: 1, score: { points: 1, total: 2, unanswered: 1 }, choices: [1, null, null], outcomes: ["won", "none", "none"] });
    expect(adminView(createGame("abc123", "Vide")!).started).toBe(false);
  });
});

describe("joueurs fusionnés", () => {
  it("montre à l'appareil de l'ancien pseudo la vue du joueur conservé", () => {
    const state = play(game(), answer(0, "q1abcd", 1), answer(1, "q1abcd", 0), { type: "mergePlayers", from: "Léa", into: "Zoé" });
    const view = playerView(state, ids[1]);
    expect(view.me).toBe("Zoé");
    expect(view.questions[0].choice).toBe(1);
  });
});

// Le score ne peut pas contredire les verdicts : sur des parties tirées au hasard (réponses, changements,
// dévoilements, effacements, fusions), le score de chacun, sa page et celle de l'organisateur disent la même chose.
describe("accord du score et des verdicts", () => {
  function random(seed: number): () => number {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  }

  it("le score compte exactement les verdicts des quiz dévoilés, partout", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const next = random(seed);
      const pick = (n: number) => Math.floor(next() * n);
      const state = game();
      const questionIds = ["q1abcd", "q2abcd", "q3abcd"];
      for (let step = 0; step < 12; step++) {
        const roll = pick(10);
        const id = questionIds[pick(3)];
        const question = state.questions.find((candidate) => candidate.id === id)!;
        const playerName = ["Zoé", "Léa", "Tom"][pick(3)];
        // Un message refusé (question fermée, joueur fusionné…) ne change rien : on passe au suivant.
        if (roll < 6) applyMessage(state, answer(pick(3), id, pick(question.answers.length)));
        else if (roll < 8) applyMessage(state, { type: "revealQuestion", id });
        else if (roll < 9) applyMessage(state, { type: "clearAnswers", name: playerName });
        else applyMessage(state, { type: "mergePlayers", from: playerName, into: ["Zoé", "Léa", "Tom"][pick(3)] });
      }
      const admin = adminView(state);
      for (const playerId of ids) {
        const view = playerView(state, playerId);
        if (view.me === null) continue;
        const quizzes = view.questions.filter((question) => question.kind === "quiz" && question.result !== null);
        const verdicts = quizzes.map((question) => question.result!.outcome);
        expect(view.score).toEqual({ points: verdicts.filter((verdict) => verdict === "won").length, total: quizzes.length, unanswered: verdicts.filter((verdict) => verdict === "none").length });
        const row = admin.players.find((player) => player.name === view.me)!;
        expect(row.score).toEqual(view.score);
        view.questions.forEach((question, index) => {
          if (question.result) expect(row.outcomes[index]).toBe(question.result.outcome);
        });
        expect(admin.leaderboard.find((entry) => entry.name === view.me)?.points ?? 0).toBe(view.score!.points);
      }
    }
  });
});
