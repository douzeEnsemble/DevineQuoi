import { describe, expect, it } from "vitest";
import type { ClientMessage, QuestionInput } from "../../shared/types";
import { adminPlayer, adminQuestion, adminView, playerQuestion, playerView } from "../test/factories";
import { expectationFor } from "./expectation";

const input: QuestionInput = { id: "q1abcd9z", text: "Que voit-on ?", kind: "quiz", answers: ["Un chat", "Un chien"], correct: 1, shuffle: false };
const confirmedBy = (msg: ClientMessage, view: Parameters<NonNullable<ReturnType<typeof expectationFor>>["confirmed"]>[0], before = adminView()) => expectationFor(msg, before)!.confirmed(view);

describe("expectationFor", () => {
  it("n'attend rien de join ni de deleteGame", () => {
    expect(expectationFor({ type: "join", playerId: "p", name: "Léa" }, null)).toBeNull();
    expect(expectationFor({ type: "deleteGame" }, null)).toBeNull();
  });

  it("answer : ma réponse dans la vue du joueur, jamais dans celle de l'organisateur", () => {
    const msg: ClientMessage = { type: "answer", playerId: "p", questionId: "q1abcd9z", choice: 2 };
    const expectation = expectationFor(msg, null)!;
    expect(expectation.key).toBe("answer:q1abcd9z");
    expect(expectation.label).toBe("Ta réponse n'a pas été enregistrée.");
    expect(expectation.confirmed(playerView({ questions: [playerQuestion({ choice: 2 })] }))).toBe(true);
    expect(expectation.confirmed(playerView({ questions: [playerQuestion({ choice: 1 })] }))).toBe(false);
    expect(expectation.confirmed(playerView({ questions: [playerQuestion({ id: "autre123", choice: 2 })] }))).toBe(false);
    expect(expectation.confirmed(adminView())).toBe(false);
  });

  it("les messages d'organisateur ne sont jamais confirmés par une vue de joueur", () => {
    expect(confirmedBy({ type: "start" }, playerView({ started: true }))).toBe(false);
  });

  it("setTitle : le titre, espaces remis en forme", () => {
    expect(confirmedBy({ type: "setTitle", title: "  Mon   rallye " }, adminView({ title: "Mon rallye" }))).toBe(true);
    expect(confirmedBy({ type: "setTitle", title: "Mon rallye" }, adminView({ title: "Autre" }))).toBe(false);
    expect(expectationFor({ type: "setTitle", title: "x" }, null)!.label).toBe("Le titre n'a pas été enregistré.");
  });

  it("setNavigation", () => {
    expect(confirmedBy({ type: "setNavigation", allowed: false }, adminView({ navigation: false }))).toBe(true);
    expect(confirmedBy({ type: "setNavigation", allowed: false }, adminView({ navigation: true }))).toBe(false);
  });

  describe("addQuestion / updateQuestion", () => {
    const saved = adminQuestion({ id: input.id, text: input.text, answers: input.answers, correct: 1, shuffle: false, place: "" });
    const msg: ClientMessage = { type: "addQuestion", question: input };

    it("la question enregistrée est celle envoyée", () => {
      expect(confirmedBy(msg, adminView({ questions: [saved] }))).toBe(true);
      expect(expectationFor({ type: "updateQuestion", question: input }, null)!.key).toBe(`question:${input.id}`);
    });

    it("tolère les espaces remis en forme, texte comme réponses et lieu", () => {
      const sent = { ...input, text: " Que   voit-on ? ", answers: ["Un  chat ", " Un chien"], place: "  Salon  " };
      expect(confirmedBy({ type: "addQuestion", question: sent }, adminView({ questions: [{ ...saved, place: "Salon" }] }))).toBe(true);
    });

    it("refuse une question absente ou différente, champ par champ", () => {
      expect(confirmedBy(msg, adminView({ questions: [] }))).toBe(false);
      for (const different of [{ text: "Autre ?" }, { kind: "poll" as const }, { answers: ["Un chat"] }, { answers: ["Un chat", "Un lapin"] }, { correct: 0 }, { shuffle: true }, { place: "Cave" }]) {
        expect(confirmedBy(msg, adminView({ questions: [{ ...saved, ...different }] }))).toBe(false);
      }
    });

    it("un sondage n'a pas de bonne réponse ; le brassage et le lieu absents valent faux et vide", () => {
      const poll: QuestionInput = { id: input.id, text: input.text, kind: "poll", answers: input.answers, correct: null, shuffle: true, place: undefined };
      const savedPoll = { ...saved, kind: "poll" as const, correct: null, shuffle: true };
      expect(confirmedBy({ type: "addQuestion", question: poll }, adminView({ questions: [savedPoll] }))).toBe(true);
      expect(confirmedBy({ type: "addQuestion", question: { ...poll, correct: 1 } }, adminView({ questions: [savedPoll] }))).toBe(true);
    });
  });

  it("removeQuestion : la question a disparu", () => {
    const msg: ClientMessage = { type: "removeQuestion", id: "q1abcd9z" };
    expect(confirmedBy(msg, adminView({ questions: [] }))).toBe(true);
    expect(confirmedBy(msg, adminView({ questions: [adminQuestion({ id: "autre123" })] }))).toBe(true);
    expect(confirmedBy(msg, adminView({ questions: [adminQuestion()] }))).toBe(false);
  });

  describe("moveQuestion", () => {
    const two = adminView({ questions: [adminQuestion({ id: "aaaaaa11" }), adminQuestion({ id: "bbbbbb22" })] });
    const swapped = adminView({ questions: [adminQuestion({ id: "bbbbbb22" }), adminQuestion({ id: "aaaaaa11" })] });

    it("la question a changé de place", () => {
      const msg: ClientMessage = { type: "moveQuestion", id: "aaaaaa11", direction: "down" };
      expect(confirmedBy(msg, swapped, two)).toBe(true);
      expect(confirmedBy(msg, two, two)).toBe(false);
      expect(confirmedBy({ type: "moveQuestion", id: "bbbbbb22", direction: "up" }, swapped, two)).toBe(true);
    });

    it("rien à attendre sans vue de départ, hors liste ou déjà au bout", () => {
      expect(expectationFor({ type: "moveQuestion", id: "aaaaaa11", direction: "down" }, null)).toBeNull();
      expect(expectationFor({ type: "moveQuestion", id: "aaaaaa11", direction: "down" }, playerView())).toBeNull();
      expect(expectationFor({ type: "moveQuestion", id: "inconnu1", direction: "down" }, two)).toBeNull();
      expect(expectationFor({ type: "moveQuestion", id: "aaaaaa11", direction: "up" }, two)).toBeNull();
      expect(expectationFor({ type: "moveQuestion", id: "bbbbbb22", direction: "down" }, two)).toBeNull();
    });
  });

  it("start, openLeaderboard", () => {
    expect(confirmedBy({ type: "start" }, adminView({ started: true }))).toBe(true);
    expect(confirmedBy({ type: "start" }, adminView({ started: false }))).toBe(false);
    expect(confirmedBy({ type: "openLeaderboard" }, adminView({ leaderboardOpen: true }))).toBe(true);
    expect(confirmedBy({ type: "openLeaderboard" }, adminView({ leaderboardOpen: false }))).toBe(false);
  });

  it("closeQuestion et revealQuestion portent sur la bonne question", () => {
    const view = (over: object, id = "q1abcd9z") => adminView({ questions: [adminQuestion({ id: "zzzzzz00", closed: true, revealed: true }), adminQuestion({ id, ...over })] });
    expect(confirmedBy({ type: "closeQuestion", id: "q1abcd9z" }, view({ closed: true }))).toBe(true);
    expect(confirmedBy({ type: "closeQuestion", id: "q1abcd9z" }, view({ closed: false }))).toBe(false);
    expect(confirmedBy({ type: "revealQuestion", id: "q1abcd9z" }, view({ revealed: true }))).toBe(true);
    expect(confirmedBy({ type: "revealQuestion", id: "q1abcd9z" }, view({ revealed: false }))).toBe(false);
    expect(confirmedBy({ type: "revealQuestion", id: "q1abcd9z" }, adminView())).toBe(false);
  });

  it("revealAll : toutes les questions dévoilées", () => {
    const all = adminView({ questions: [adminQuestion({ id: "aaaaaa11", revealed: true }), adminQuestion({ id: "bbbbbb22", revealed: true })] });
    const some = adminView({ questions: [adminQuestion({ id: "aaaaaa11", revealed: true }), adminQuestion({ id: "bbbbbb22", revealed: false })] });
    expect(confirmedBy({ type: "revealAll" }, all)).toBe(true);
    expect(confirmedBy({ type: "revealAll" }, some)).toBe(false);
  });

  it("kickPlayer et mergePlayers : le pseudo a disparu, les autres restent", () => {
    const view = adminView({ players: [adminPlayer({ name: "Zoé" })] });
    expect(confirmedBy({ type: "kickPlayer", name: "Léa" }, view)).toBe(true);
    expect(confirmedBy({ type: "kickPlayer", name: "Zoé" }, view)).toBe(false);
    expect(confirmedBy({ type: "mergePlayers", from: "Léa", into: "Zoé" }, view)).toBe(true);
    expect(confirmedBy({ type: "mergePlayers", from: "Zoé", into: "Léa" }, view)).toBe(false);
    const both = adminView({ players: [adminPlayer({ name: "Zoé" }), adminPlayer({ name: "Léa" })] });
    expect(confirmedBy({ type: "kickPlayer", name: "Léa" }, both)).toBe(false);
    expect(confirmedBy({ type: "mergePlayers", from: "Léa", into: "Zoé" }, both)).toBe(false);
    expect(expectationFor({ type: "kickPlayer", name: "Léa" }, null)!.label).toBe("L'exclusion de Léa n'a pas été enregistrée.");
    expect(expectationFor({ type: "mergePlayers", from: "Léa", into: "Zoé" }, null)!.label).toBe("La fusion de Léa n'a pas été enregistrée.");
  });

  describe("clearAnswers", () => {
    const questions = [adminQuestion({ id: "aaaaaa11" }), adminQuestion({ id: "bbbbbb22", revealed: true })];
    const msg: ClientMessage = { type: "clearAnswers", name: "Léa" };

    it("les questions non dévoilées n'ont plus de réponse ; un résultat dévoilé reste acquis", () => {
      expect(confirmedBy(msg, adminView({ questions, players: [adminPlayer({ name: "Léa", choices: [null, 1] })] }))).toBe(true);
      expect(confirmedBy(msg, adminView({ questions, players: [adminPlayer({ name: "Léa", choices: [0, 1] })] }))).toBe(false);
    });

    it("regarde le bon joueur, pas le premier", () => {
      const players = [adminPlayer({ name: "Zoé", choices: [0, 1] }), adminPlayer({ name: "Léa", choices: [null, 1] })];
      expect(confirmedBy(msg, adminView({ questions, players }))).toBe(true);
    });

    it("un joueur exclu entre-temps n'a plus rien à effacer", () => {
      expect(confirmedBy(msg, adminView({ questions, players: [] }))).toBe(true);
    });
  });
});

describe("clés et libellés", () => {
  const two = adminView({ questions: [adminQuestion({ id: "aaaaaa11" }), adminQuestion({ id: "bbbbbb22" })] });
  const cases: [ClientMessage, string, string][] = [
    [{ type: "answer", playerId: "p", questionId: "q1abcd9z", choice: 0 }, "answer:q1abcd9z", "Ta réponse n'a pas été enregistrée."],
    [{ type: "setTitle", title: "T" }, "setTitle", "Le titre n'a pas été enregistré."],
    [{ type: "setNavigation", allowed: true }, "setNavigation", "Le réglage de la navigation n'a pas été enregistré."],
    [{ type: "addQuestion", question: input }, "question:q1abcd9z", "La question n'a pas été enregistrée."],
    [{ type: "updateQuestion", question: input }, "question:q1abcd9z", "La question n'a pas été enregistrée."],
    [{ type: "removeQuestion", id: "q1abcd9z" }, "question:q1abcd9z", "La suppression de la question n'a pas été enregistrée."],
    [{ type: "moveQuestion", id: "aaaaaa11", direction: "down" }, "move:aaaaaa11", "Le déplacement de la question n'a pas été enregistré."],
    [{ type: "start" }, "start", "Le démarrage de la partie n'a pas été enregistré."],
    [{ type: "closeQuestion", id: "q1abcd9z" }, "close:q1abcd9z", "La fermeture des réponses n'a pas été enregistrée."],
    [{ type: "revealQuestion", id: "q1abcd9z" }, "reveal:q1abcd9z", "Le dévoilement n'a pas été enregistré."],
    [{ type: "revealAll" }, "revealAll", "Le dévoilement n'a pas été enregistré."],
    [{ type: "openLeaderboard" }, "openLeaderboard", "L'ouverture du classement n'a pas été enregistrée."],
    [{ type: "kickPlayer", name: "Léa" }, "kick:Léa", "L'exclusion de Léa n'a pas été enregistrée."],
    [{ type: "clearAnswers", name: "Léa" }, "clear:Léa", "L'effacement des réponses de Léa n'a pas été enregistré."],
    [{ type: "mergePlayers", from: "Léa", into: "Zoé" }, "merge:Léa", "La fusion de Léa n'a pas été enregistrée."],
  ];

  it.each(cases)("%j", (msg, key, label) => {
    const expectation = expectationFor(msg, two)!;
    expect(expectation.key).toBe(key);
    expect(expectation.label).toBe(label);
  });

  it("ne confond pas une question avec une autre qui lui ressemble", () => {
    const like = { ...adminQuestion({ id: "autre123", text: input.text, answers: input.answers, correct: 1 }) };
    expect(confirmedBy({ type: "addQuestion", question: input }, adminView({ questions: [like] }))).toBe(false);
  });

  it("answer : seule la question concernée compte", () => {
    const expectation = expectationFor({ type: "answer", playerId: "p", questionId: "q1abcd9z", choice: 2 }, null)!;
    const other = playerQuestion({ id: "autre123", choice: 0 });
    expect(expectation.confirmed(playerView({ questions: [playerQuestion({ choice: 2 }), other] }))).toBe(true);
    expect(expectation.confirmed(playerView({ questions: [other, playerQuestion({ choice: 2 })] }))).toBe(true);
    expect(expectation.confirmed(playerView({ questions: [playerQuestion({ choice: 1 }), playerQuestion({ id: "autre123", choice: 2 })] }))).toBe(false);
  });
});
