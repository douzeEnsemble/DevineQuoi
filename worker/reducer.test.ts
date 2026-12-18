import { describe, expect, it } from "vitest";
import { LIMITS } from "../shared/types";
import type { ClientMessage, GameState, QuestionInput } from "../shared/types";
import { applyMessage, createGame, isAdminMessage } from "./reducer";

const P1 = "player-0000000001";
const P2 = "player-0000000002";

function quiz(id: string, overrides: Partial<QuestionInput> = {}): QuestionInput {
  return { id, text: "Que voit-on ?", kind: "quiz", answers: ["Un chat", "Un chien", "Un lapin"], correct: 1, shuffle: false, ...overrides };
}

function draft(): GameState {
  return createGame("abc123", "Rallye")!;
}

function started(...questions: QuestionInput[]): GameState {
  const state = draft();
  for (const question of questions.length ? questions : [quiz("q1abcd"), quiz("q2abcd", { kind: "poll", correct: null })]) {
    applyMessage(state, { type: "addQuestion", question });
  }
  applyMessage(state, { type: "start" });
  return state;
}

function joined(): GameState {
  const state = started();
  applyMessage(state, { type: "join", playerId: P1, name: "Léa" });
  return state;
}

const error = (state: GameState, msg: ClientMessage) => {
  const result = applyMessage(state, msg);
  return result.ok ? "ok" : result.error;
};

describe("createGame", () => {
  it("crée une partie vide en brouillon", () => {
    expect(createGame("abc123", "  Mon   rallye ")).toEqual({
      code: "abc123",
      title: "Mon rallye",
      started: false,
      questions: [],
      players: [],
      answers: [],
      banned: [],
      leaderboardOpen: false,
      navigation: true,
    });
  });

  it("refuse un titre vide ou trop long", () => {
    expect(createGame("abc123", "   ")).toBeNull();
    expect(createGame("abc123", "x".repeat(LIMITS.title + 1))).toBeNull();
    expect(createGame("abc123", "x".repeat(LIMITS.title))).not.toBeNull();
  });

  describe("copie d'une partie", () => {
    it("reprend les questions, sans joueur, réponse ni état d'avancement", () => {
      const state = createGame("abc123", "Copie", { questions: [quiz("q1abcd", { place: " Sous l'escalier ", shuffle: true }), quiz("q2abcd", { kind: "poll", correct: null })] })!;
      expect(state.questions.map(({ id, kind, correct, shuffle, place, closed, revealed }) => [id, kind, correct, shuffle, place, closed, revealed])).toEqual([
        ["q1abcd", "quiz", 1, true, "Sous l'escalier", false, false],
        ["q2abcd", "poll", null, false, "", false, false],
      ]);
      expect([state.started, state.players, state.answers, state.leaderboardOpen]).toEqual([false, [], [], false]);
    });

    it("reprend le réglage de navigation, et le laisse permis par défaut", () => {
      expect(createGame("abc123", "T", { navigation: false })!.navigation).toBe(false);
      expect(createGame("abc123", "T", { navigation: true })!.navigation).toBe(true);
      expect(createGame("abc123", "T", { questions: [] })!.navigation).toBe(true);
    });

    it("refuse toute la partie si une question est refusée", () => {
      expect(createGame("abc123", "T", { questions: [quiz("q1abcd"), quiz("q2abcd", { text: "" })] })).toBeNull();
      expect(createGame("abc123", "T", { questions: [quiz("q1abcd"), quiz("q1abcd")] })).toBeNull();
      expect(createGame("abc123", "T", { questions: [quiz("q1abcd"), null] })).toBeNull();
      // Pas une liste : refusé sans planter, qu'il soit itérable ou non.
      for (const questions of ["non", {}, 3]) expect(createGame("abc123", "T", { questions })).toBeNull();
    });

    it("refuse plus de questions que la limite, et accepte la limite", () => {
      const many = (count: number) => Array.from({ length: count }, (_, index) => quiz(`q${String(index).padStart(5, "0")}`));
      expect(createGame("abc123", "T", { questions: many(LIMITS.questions) })!.questions).toHaveLength(LIMITS.questions);
      expect(createGame("abc123", "T", { questions: many(LIMITS.questions + 1) })).toBeNull();
    });
  });
});

describe("isAdminMessage", () => {
  it("distingue les messages des joueurs de ceux de l'organisateur", () => {
    expect(isAdminMessage({ type: "join", playerId: P1, name: "a" })).toBe(false);
    expect(isAdminMessage({ type: "answer", playerId: P1, questionId: "q", choice: 0 })).toBe(false);
    expect(isAdminMessage({ type: "start" })).toBe(true);
    expect(isAdminMessage({ type: "kickPlayer", name: "a" })).toBe(true);
    expect(isAdminMessage({ type: "clearAnswers", name: "a" })).toBe(true);
    expect(isAdminMessage({ type: "deleteGame" })).toBe(true);
    expect(isAdminMessage({ type: "moveQuestion", id: "q", direction: "up" })).toBe(true);
  });
});

describe("setTitle", () => {
  it("renomme la partie en brouillon", () => {
    const state = draft();
    expect(applyMessage(state, { type: "setTitle", title: " Soirée " })).toEqual({ ok: true, revealed: [] });
    expect(state.title).toBe("Soirée");
  });

  it("refuse un titre invalide et garde l'ancien", () => {
    const state = draft();
    expect(error(state, { type: "setTitle", title: "" })).toBe("invalid");
    expect(state.title).toBe("Rallye");
  });

  it("refuse une fois la partie démarrée", () => {
    expect(error(started(), { type: "setTitle", title: "Autre" })).toBe("started");
  });
});

describe("setNavigation", () => {
  it("coupe puis rétablit la navigation, avant comme après le démarrage", () => {
    const state = draft();
    expect(state.navigation).toBe(true);
    expect(applyMessage(state, { type: "setNavigation", allowed: false })).toEqual({ ok: true, revealed: [] });
    expect(state.navigation).toBe(false);
    const running = started();
    expect(error(running, { type: "setNavigation", allowed: false })).toBe("ok");
    expect(running.navigation).toBe(false);
    expect(error(running, { type: "setNavigation", allowed: true })).toBe("ok");
    expect(running.navigation).toBe(true);
  });

  it("refuse une valeur qui n'est pas un booléen", () => {
    const state = draft();
    expect(error(state, { type: "setNavigation", allowed: "non" as unknown as boolean })).toBe("invalid");
    expect(state.navigation).toBe(true);
  });

  it("est un message d'organisateur", () => {
    expect(isAdminMessage({ type: "setNavigation", allowed: false })).toBe(true);
  });
});

describe("addQuestion", () => {
  it("ajoute un quiz normalisé, ni clos ni dévoilé", () => {
    const state = draft();
    const result = applyMessage(state, {
      type: "addQuestion",
      question: quiz("q1abcd", { text: "  Quel   objet ? ", answers: [" A ", "B"], correct: 0 }),
    });
    expect(result.ok).toBe(true);
    expect(state.questions).toEqual([
      { id: "q1abcd", text: "Quel objet ?", kind: "quiz", answers: ["A", "B"], correct: 0, shuffle: false, place: "", closed: false, revealed: false },
    ]);
  });

  it("garde où est l'objet (facultatif, borné), et refuse un lieu trop long", () => {
    const state = draft();
    applyMessage(state, { type: "addQuestion", question: quiz("q1abcd", { place: "  Sous  l'escalier " }) });
    applyMessage(state, { type: "addQuestion", question: quiz("q2abcd", { place: "   " }) });
    applyMessage(state, { type: "addQuestion", question: quiz("q3abcd") });
    expect(state.questions.map((question) => question.place)).toEqual(["Sous l'escalier", "", ""]);
    expect(error(state, { type: "addQuestion", question: quiz("q4abcd", { place: "x".repeat(LIMITS.place + 1) }) })).toBe("invalid");
    expect(error(state, { type: "addQuestion", question: quiz("q5abcd", { place: 3 as unknown as string }) })).toBe("invalid");
  });

  it("garde l'option de mélange, et la prend pour fausse si elle manque ou n'est pas un booléen", () => {
    const state = draft();
    applyMessage(state, { type: "addQuestion", question: quiz("q1abcd", { shuffle: true }) });
    const sansChamp = { ...quiz("q2abcd") } as Partial<QuestionInput>;
    delete sansChamp.shuffle;
    applyMessage(state, { type: "addQuestion", question: sansChamp as QuestionInput });
    applyMessage(state, { type: "addQuestion", question: quiz("q3abcd", { shuffle: "true" as never }) });
    expect(state.questions.map((question) => question.shuffle)).toEqual([true, false, false]);
  });

  it("met à jour l'option de mélange avec la question", () => {
    const state = draft();
    applyMessage(state, { type: "addQuestion", question: quiz("q1abcd") });
    applyMessage(state, { type: "updateQuestion", question: quiz("q1abcd", { shuffle: true }) });
    expect(state.questions[0].shuffle).toBe(true);
  });

  it("ajoute un sondage sans bonne réponse, même si une est envoyée", () => {
    const state = draft();
    applyMessage(state, { type: "addQuestion", question: quiz("q1abcd", { kind: "poll", correct: 2 }) });
    expect(state.questions[0].correct).toBeNull();
    expect(state.questions[0].kind).toBe("poll");
  });

  it("refuse une question mal formée", () => {
    const state = draft();
    const bad: Partial<QuestionInput>[] = [
      { text: "" },
      { text: "x".repeat(LIMITS.question + 1) },
      { id: "ABC" },
      { id: "q1abcd-q1abcd" },
      { id: undefined },
      { kind: "autre" as never },
      { answers: "oui" as never },
      { answers: ["seule"], correct: 0 },
      { answers: Array.from({ length: LIMITS.maxAnswers + 1 }, (_, i) => `r${i}`) },
      { answers: ["A", ""] },
      { answers: ["A", "x".repeat(LIMITS.answer + 1)] },
      { answers: ["A", 3 as never] },
      { answers: ["A", " A "], correct: 0 },
      { correct: null },
      { correct: -1 },
      { correct: 3 },
      { correct: 1.5 },
      { correct: "1" as never },
    ];
    for (const override of bad) {
      expect(error(state, { type: "addQuestion", question: quiz("q1abcd", override) })).toBe("invalid");
    }
    expect(state.questions).toEqual([]);
  });

  it("accepte les valeurs limites", () => {
    const state = draft();
    const answers = Array.from({ length: LIMITS.maxAnswers }, (_, i) => `r${i}`);
    expect(
      error(state, {
        type: "addQuestion",
        question: quiz("abcdef", { text: "x".repeat(LIMITS.question), answers: answers.map((a) => a.padEnd(LIMITS.answer, "x")), correct: LIMITS.maxAnswers - 1 }),
      }),
    ).toBe("ok");
    expect(error(state, { type: "addQuestion", question: quiz("abcdefghijkl", { answers: ["A", "B"], correct: 0 }) })).toBe("ok");
    expect(error(state, { type: "addQuestion", question: quiz("abcde1", { answers: ["A", "B"], correct: 0 }) })).toBe("ok");
  });

  it("refuse un identifiant déjà pris", () => {
    const state = draft();
    applyMessage(state, { type: "addQuestion", question: quiz("q1abcd") });
    expect(error(state, { type: "addQuestion", question: quiz("q1abcd") })).toBe("duplicate_question");
    expect(state.questions).toHaveLength(1);
  });

  it("refuse au-delà du nombre maximal de questions", () => {
    const state = draft();
    for (let i = 0; i < LIMITS.questions; i++) {
      expect(error(state, { type: "addQuestion", question: quiz(`q${String(i).padStart(5, "0")}`) })).toBe("ok");
    }
    expect(error(state, { type: "addQuestion", question: quiz("qplusun1") })).toBe("too_many_questions");
  });

  it("refuse une fois démarrée", () => {
    expect(error(started(), { type: "addQuestion", question: quiz("q9abcd") })).toBe("started");
  });
});

describe("updateQuestion", () => {
  it("remplace la question au même identifiant et à la même place", () => {
    const state = draft();
    applyMessage(state, { type: "addQuestion", question: quiz("q1abcd") });
    applyMessage(state, { type: "addQuestion", question: quiz("q2abcd") });
    expect(applyMessage(state, { type: "updateQuestion", question: quiz("q1abcd", { text: "Nouveau" }) }).ok).toBe(true);
    expect(state.questions.map((question) => question.text)).toEqual(["Nouveau", "Que voit-on ?"]);
    expect(state.questions.map((question) => question.id)).toEqual(["q1abcd", "q2abcd"]);
  });

  it("refuse une question invalide ou inconnue", () => {
    const state = draft();
    applyMessage(state, { type: "addQuestion", question: quiz("q1abcd") });
    expect(error(state, { type: "updateQuestion", question: quiz("q1abcd", { text: "" }) })).toBe("invalid");
    expect(error(state, { type: "updateQuestion", question: quiz("q9abcd") })).toBe("unknown_question");
    expect(error(started(), { type: "updateQuestion", question: quiz("q9abcd") })).toBe("unknown_question");
  });

  it("après démarrage, corrige une question sans réponse ni résultat, en gardant son état fermé", () => {
    const state = joined();
    applyMessage(state, { type: "closeQuestion", id: "q1abcd" });
    expect(error(state, { type: "updateQuestion", question: quiz("q1abcd", { text: "Corrigée" }) })).toBe("ok");
    expect(state.questions[0]).toMatchObject({ text: "Corrigée", closed: true, revealed: false });
  });

  it("après démarrage, refuse une question qui a une réponse ou dont le résultat est dévoilé", () => {
    const state = joined();
    applyMessage(state, { type: "answer", playerId: P1, questionId: "q1abcd", choice: 0 });
    expect(error(state, { type: "updateQuestion", question: quiz("q1abcd") })).toBe("started");
    applyMessage(state, { type: "revealQuestion", id: "q2abcd" });
    expect(error(state, { type: "updateQuestion", question: quiz("q2abcd", { kind: "poll", correct: null }) })).toBe("started");
  });

  it("après démarrage, la réponse à une autre question ne bloque pas la correction", () => {
    const state = joined();
    applyMessage(state, { type: "answer", playerId: P1, questionId: "q1abcd", choice: 0 });
    expect(error(state, { type: "updateQuestion", question: quiz("q2abcd", { text: "Corrigée" }) })).toBe("ok");
  });
});

describe("moveQuestion", () => {
  const order = (state: GameState) => state.questions.map((question) => question.id);
  const three = () => {
    const state = draft();
    for (const id of ["q1abcd", "q2abcd", "q3abcd"]) applyMessage(state, { type: "addQuestion", question: quiz(id) });
    return state;
  };

  it("monte et descend une question d'un cran", () => {
    const state = three();
    expect(error(state, { type: "moveQuestion", id: "q2abcd", direction: "up" })).toBe("ok");
    expect(order(state)).toEqual(["q2abcd", "q1abcd", "q3abcd"]);
    expect(error(state, { type: "moveQuestion", id: "q2abcd", direction: "down" })).toBe("ok");
    expect(order(state)).toEqual(["q1abcd", "q2abcd", "q3abcd"]);
  });

  it("ne bouge pas une question déjà en tête ou en queue", () => {
    const state = three();
    expect(error(state, { type: "moveQuestion", id: "q1abcd", direction: "up" })).toBe("ok");
    expect(error(state, { type: "moveQuestion", id: "q3abcd", direction: "down" })).toBe("ok");
    expect(order(state)).toEqual(["q1abcd", "q2abcd", "q3abcd"]);
  });

  it("refuse une question inconnue, ou après démarrage", () => {
    expect(error(three(), { type: "moveQuestion", id: "inconnue", direction: "up" })).toBe("unknown_question");
    expect(error(started(), { type: "moveQuestion", id: "q1abcd", direction: "down" })).toBe("started");
  });
});

describe("deleteGame", () => {
  it("laisse l'état intact : c'est la coque qui efface le stockage", () => {
    const state = joined();
    const before = structuredClone(state);
    expect(error(state, { type: "deleteGame" })).toBe("ok");
    expect(state).toEqual(before);
  });
});

describe("clearAnswers", () => {
  it("efface les réponses du joueur aux questions non dévoilées, pas celles des autres ni les résultats acquis", () => {
    const state = joined();
    applyMessage(state, { type: "join", playerId: P2, name: "Tom" });
    for (const [playerId, questionId] of [[P1, "q1abcd"], [P1, "q2abcd"], [P2, "q1abcd"]]) {
      applyMessage(state, { type: "answer", playerId, questionId, choice: 0 });
    }
    applyMessage(state, { type: "revealQuestion", id: "q2abcd" });
    expect(error(state, { type: "clearAnswers", name: "Léa" })).toBe("ok");
    expect(state.answers.map((answer) => [answer.playerId, answer.questionId])).toEqual([[P1, "q2abcd"], [P2, "q1abcd"]]);
    // Il peut de nouveau répondre à la question encore ouverte.
    expect(error(state, { type: "answer", playerId: P1, questionId: "q1abcd", choice: 1 })).toBe("ok");
  });

  it("refuse un joueur inconnu", () => {
    expect(error(joined(), { type: "clearAnswers", name: "Personne" })).toBe("unknown_player");
  });
});

describe("removeQuestion", () => {
  it("supprime la question", () => {
    const state = draft();
    applyMessage(state, { type: "addQuestion", question: quiz("q1abcd") });
    applyMessage(state, { type: "addQuestion", question: quiz("q2abcd") });
    expect(error(state, { type: "removeQuestion", id: "q2abcd" })).toBe("ok");
    expect(state.questions.map((question) => question.id)).toEqual(["q1abcd"]);
  });

  it("refuse une question inconnue ou après démarrage", () => {
    expect(error(draft(), { type: "removeQuestion", id: "q1abcd" })).toBe("unknown_question");
    expect(error(started(), { type: "removeQuestion", id: "q1abcd" })).toBe("started");
  });
});

describe("start", () => {
  it("démarre une partie qui a des questions", () => {
    const state = draft();
    applyMessage(state, { type: "addQuestion", question: quiz("q1abcd") });
    expect(error(state, { type: "start" })).toBe("ok");
    expect(state.started).toBe(true);
  });

  it("refuse sans question, ou une seconde fois", () => {
    const state = draft();
    expect(error(state, { type: "start" })).toBe("no_questions");
    expect(state.started).toBe(false);
    expect(error(started(), { type: "start" })).toBe("started");
  });
});

describe("closeQuestion", () => {
  it("clôt les réponses sans dévoiler", () => {
    const state = started();
    expect(applyMessage(state, { type: "closeQuestion", id: "q1abcd" })).toEqual({ ok: true, revealed: [] });
    expect(state.questions[0]).toMatchObject({ closed: true, revealed: false });
    expect(state.questions[1].closed).toBe(false);
  });

  it("refuse avant le démarrage ou pour une question inconnue", () => {
    expect(error(draft(), { type: "closeQuestion", id: "q1abcd" })).toBe("not_started");
    expect(error(started(), { type: "closeQuestion", id: "inconnue" })).toBe("unknown_question");
  });
});

describe("revealQuestion", () => {
  it("dévoile et clôt une question, et la signale", () => {
    const state = started();
    expect(applyMessage(state, { type: "revealQuestion", id: "q2abcd" })).toEqual({ ok: true, revealed: ["q2abcd"] });
    expect(state.questions[1]).toMatchObject({ closed: true, revealed: true });
    expect(state.questions[0]).toMatchObject({ closed: false, revealed: false });
  });

  it("ne signale pas une question déjà dévoilée", () => {
    const state = started();
    applyMessage(state, { type: "revealQuestion", id: "q1abcd" });
    expect(applyMessage(state, { type: "revealQuestion", id: "q1abcd" })).toEqual({ ok: true, revealed: [] });
  });

  it("dévoile même une question déjà close", () => {
    const state = started();
    applyMessage(state, { type: "closeQuestion", id: "q1abcd" });
    expect(applyMessage(state, { type: "revealQuestion", id: "q1abcd" })).toEqual({ ok: true, revealed: ["q1abcd"] });
  });

  it("refuse avant le démarrage ou pour une question inconnue", () => {
    expect(error(draft(), { type: "revealQuestion", id: "q1abcd" })).toBe("not_started");
    expect(error(started(), { type: "revealQuestion", id: "inconnue" })).toBe("unknown_question");
  });
});

describe("revealAll", () => {
  it("dévoile les questions restantes seulement", () => {
    const state = started();
    applyMessage(state, { type: "revealQuestion", id: "q1abcd" });
    expect(applyMessage(state, { type: "revealAll" })).toEqual({ ok: true, revealed: ["q2abcd"] });
    expect(state.questions.every((question) => question.revealed && question.closed)).toBe(true);
  });

  it("refuse avant le démarrage", () => {
    expect(error(draft(), { type: "revealAll" })).toBe("not_started");
  });
});

describe("openLeaderboard", () => {
  it("ouvre le classement", () => {
    const state = started();
    expect(error(state, { type: "openLeaderboard" })).toBe("ok");
    expect(state.leaderboardOpen).toBe(true);
  });

  it("refuse avant le démarrage", () => {
    const state = draft();
    expect(error(state, { type: "openLeaderboard" })).toBe("not_started");
    expect(state.leaderboardOpen).toBe(false);
  });
});

describe("join", () => {
  it("inscrit un joueur avec son pseudo normalisé", () => {
    const state = started();
    expect(error(state, { type: "join", playerId: P1, name: "  Léa  " })).toBe("ok");
    expect(state.players).toEqual([{ id: P1, name: "Léa" }]);
  });

  it("numérote les pseudos déjà pris, sans tenir compte de la casse", () => {
    const state = started();
    applyMessage(state, { type: "join", playerId: P1, name: "Léa" });
    applyMessage(state, { type: "join", playerId: P2, name: "léa" });
    applyMessage(state, { type: "join", playerId: "player-0000000003", name: "LÉA" });
    expect(state.players.map((player) => player.name)).toEqual(["Léa", "léa 2", "LÉA 3"]);
  });

  it("est sans effet si le joueur est déjà inscrit : il garde son pseudo", () => {
    const state = joined();
    expect(error(state, { type: "join", playerId: P1, name: "Autre" })).toBe("ok");
    expect(state.players).toEqual([{ id: P1, name: "Léa" }]);
  });

  it("refuse avant le démarrage", () => {
    expect(error(draft(), { type: "join", playerId: P1, name: "Léa" })).toBe("not_started");
  });

  it("refuse un identifiant ou un pseudo invalide", () => {
    const state = started();
    for (const playerId of ["court", "a".repeat(65), "avec espace 0000000", undefined as never, ["a".repeat(16)] as never]) {
      expect(error(state, { type: "join", playerId, name: "Léa" })).toBe("invalid");
    }
    expect(error(state, { type: "join", playerId: P1, name: " " })).toBe("invalid");
    expect(error(state, { type: "join", playerId: P1, name: "x".repeat(LIMITS.player + 1) })).toBe("invalid");
    expect(state.players).toEqual([]);
    expect(error(state, { type: "join", playerId: "a".repeat(16), name: "x".repeat(LIMITS.player) })).toBe("ok");
    expect(error(state, { type: "join", playerId: "A-".repeat(32), name: "Bob" })).toBe("ok");
  });

  it("refuse un joueur exclu", () => {
    const state = joined();
    applyMessage(state, { type: "kickPlayer", name: "Léa" });
    expect(error(state, { type: "join", playerId: P1, name: "Léa" })).toBe("banned");
  });

  it("refuse quand la partie est pleine, mais pas un joueur déjà inscrit", () => {
    const state = started();
    for (let i = 0; i < LIMITS.players; i++) {
      expect(error(state, { type: "join", playerId: `player-${String(i).padStart(10, "0")}`, name: `J${i}` })).toBe("ok");
    }
    expect(error(state, { type: "join", playerId: P2 + "x", name: "Trop" })).toBe("full");
    expect(error(state, { type: "join", playerId: "player-0000000000", name: "J0" })).toBe("ok");
  });
});

describe("answer", () => {
  const answer = (choice: number, over: Partial<Extract<ClientMessage, { type: "answer" }>> = {}): ClientMessage => ({
    type: "answer",
    playerId: P1,
    questionId: "q1abcd",
    choice,
    ...over,
  });

  it("enregistre la réponse", () => {
    const state = joined();
    expect(applyMessage(state, answer(2))).toEqual({ ok: true, revealed: [] });
    expect(state.answers).toEqual([{ questionId: "q1abcd", playerId: P1, choice: 2 }]);
  });

  it("accepte les deux bornes des choix", () => {
    const state = joined();
    applyMessage(state, { type: "join", playerId: P2, name: "Tom" });
    expect(error(state, answer(0))).toBe("ok");
    expect(error(state, answer(2, { playerId: P2 }))).toBe("ok");
  });

  it("refuse un choix hors limites ou qui n'est pas un entier", () => {
    const state = joined();
    for (const choice of [-1, 3, 0.5, "1" as never, NaN]) expect(error(state, answer(choice))).toBe("invalid");
    expect(state.answers).toEqual([]);
  });

  it("remplace la réponse précédente tant que la question est ouverte, sans toucher aux autres", () => {
    const state = joined();
    applyMessage(state, answer(0));
    expect(error(state, answer(1))).toBe("ok");
    expect(error(state, answer(1, { questionId: "q2abcd" }))).toBe("ok");
    expect(state.answers).toEqual([
      { questionId: "q1abcd", playerId: P1, choice: 1 },
      { questionId: "q2abcd", playerId: P1, choice: 1 },
    ]);
  });

  it("refuse de changer une réponse une fois la question fermée", () => {
    const state = joined();
    applyMessage(state, answer(0));
    state.questions[0].closed = true;
    expect(error(state, answer(1))).toBe("closed");
    expect(state.answers.map((a) => a.choice)).toEqual([0]);
  });

  it("accepte la même question d'un autre joueur", () => {
    const state = joined();
    applyMessage(state, { type: "join", playerId: P2, name: "Tom" });
    applyMessage(state, answer(0));
    expect(error(state, answer(0, { playerId: P2 }))).toBe("ok");
  });

  it("refuse avant le démarrage", () => {
    expect(error(draft(), answer(0))).toBe("not_started");
  });

  it("refuse un joueur inconnu ou exclu", () => {
    const state = joined();
    expect(error(state, answer(0, { playerId: P2 }))).toBe("unknown_player");
    applyMessage(state, { type: "kickPlayer", name: "Léa" });
    expect(error(state, answer(0))).toBe("unknown_player");
  });

  it("refuse une question inconnue", () => {
    expect(error(joined(), answer(0, { questionId: "inconnue" }))).toBe("unknown_question");
  });

  it("refuse une question close ou dévoilée", () => {
    const state = joined();
    applyMessage(state, { type: "closeQuestion", id: "q1abcd" });
    applyMessage(state, { type: "revealQuestion", id: "q2abcd" });
    expect(error(state, answer(0))).toBe("closed");
    expect(error(state, answer(0, { questionId: "q2abcd" }))).toBe("closed");
  });
});

describe("kickPlayer", () => {
  it("retire le joueur et ses réponses seulement, et l'exclut", () => {
    const state = joined();
    applyMessage(state, { type: "join", playerId: P2, name: "Tom" });
    applyMessage(state, { type: "answer", playerId: P1, questionId: "q1abcd", choice: 0 });
    applyMessage(state, { type: "answer", playerId: P2, questionId: "q1abcd", choice: 1 });
    expect(error(state, { type: "kickPlayer", name: "Léa" })).toBe("ok");
    expect(state.players).toEqual([{ id: P2, name: "Tom" }]);
    expect(state.answers).toEqual([{ questionId: "q1abcd", playerId: P2, choice: 1 }]);
    expect(state.banned).toEqual([P1]);
  });

  it("refuse un pseudo inconnu", () => {
    const state = joined();
    expect(error(state, { type: "kickPlayer", name: "léa" })).toBe("unknown_player");
    expect(state.players).toHaveLength(1);
  });
});

describe("mergePlayers", () => {
  const twoPlayers = () => {
    const state = joined();
    applyMessage(state, { type: "join", playerId: P2, name: "Léa 2" });
    return state;
  };

  it("est réservé à l'organisateur", () => {
    expect(isAdminMessage({ type: "mergePlayers", from: "a", into: "b" })).toBe(true);
  });

  it("verse les réponses de l'un dans l'autre ; celles déjà données par le joueur conservé priment", () => {
    const state = twoPlayers();
    applyMessage(state, { type: "answer", playerId: P1, questionId: "q1abcd", choice: 0 });
    applyMessage(state, { type: "answer", playerId: P2, questionId: "q1abcd", choice: 1 });
    applyMessage(state, { type: "answer", playerId: P2, questionId: "q2abcd", choice: 2 });
    expect(error(state, { type: "mergePlayers", from: "Léa 2", into: "Léa" })).toBe("ok");
    expect(state.players).toEqual([{ id: P1, name: "Léa" }]);
    expect(state.answers).toEqual([
      { questionId: "q1abcd", playerId: P1, choice: 0 },
      { questionId: "q2abcd", playerId: P1, choice: 2 },
    ]);
  });

  it("ne touche pas aux réponses des autres joueurs", () => {
    const state = twoPlayers();
    applyMessage(state, { type: "join", playerId: "player-0000000003", name: "Tom" });
    applyMessage(state, { type: "answer", playerId: "player-0000000003", questionId: "q1abcd", choice: 2 });
    applyMessage(state, { type: "answer", playerId: P2, questionId: "q1abcd", choice: 1 });
    applyMessage(state, { type: "mergePlayers", from: "Léa 2", into: "Léa" });
    expect(state.answers).toEqual([
      { questionId: "q1abcd", playerId: "player-0000000003", choice: 2 },
      { questionId: "q1abcd", playerId: P1, choice: 1 },
    ]);
  });

  it("garde l'appareil de l'ancien pseudo relié au joueur conservé : il répond sans se réinscrire", () => {
    const state = twoPlayers();
    applyMessage(state, { type: "mergePlayers", from: "Léa 2", into: "Léa" });
    expect(error(state, { type: "join", playerId: P2, name: "Léa 2" })).toBe("ok");
    expect(state.players).toHaveLength(1);
    expect(error(state, { type: "answer", playerId: P2, questionId: "q1abcd", choice: 1 })).toBe("ok");
    expect(error(state, { type: "answer", playerId: P2, questionId: "q1abcd", choice: 2 })).toBe("ok");
    expect(state.answers).toEqual([{ questionId: "q1abcd", playerId: P1, choice: 2 }]);
  });

  it("reporte les liens déjà posés sur le pseudo qui disparaît", () => {
    const state = twoPlayers();
    applyMessage(state, { type: "join", playerId: "player-0000000003", name: "Tom" });
    applyMessage(state, { type: "join", playerId: "player-0000000004", name: "Zoé" });
    applyMessage(state, { type: "mergePlayers", from: "Zoé", into: "Tom" });
    applyMessage(state, { type: "mergePlayers", from: "Léa 2", into: "Léa" });
    // Une fusion ne touche pas aux liens des autres joueurs.
    expect(state.aliases).toEqual({ "player-0000000004": "player-0000000003", [P2]: P1 });
    applyMessage(state, { type: "mergePlayers", from: "Tom", into: "Léa" });
    expect(state.aliases).toEqual({ [P2]: P1, "player-0000000003": P1, "player-0000000004": P1 });
  });

  it("refuse un pseudo inconnu ou le même des deux côtés", () => {
    const state = twoPlayers();
    expect(error(state, { type: "mergePlayers", from: "Zoé", into: "Léa" })).toBe("unknown_player");
    expect(error(state, { type: "mergePlayers", from: "Léa", into: "Zoé" })).toBe("unknown_player");
    expect(error(state, { type: "mergePlayers", from: "Léa", into: "Léa" })).toBe("invalid");
    expect(state.players).toHaveLength(2);
  });
});
