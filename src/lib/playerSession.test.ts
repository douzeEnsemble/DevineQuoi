import { describe, expect, it, vi } from "vitest";
import type { PlayerView } from "../../shared/types";
import { newlyRevealed, reopened, trackPlayer } from "./playerSession";

const profile = { id: "p1", name: "Léa" };

function playerView(over: Partial<PlayerView> = {}): PlayerView {
  return { code: "ABC123", title: "T", started: true, me: null, score: null, questions: [], leaderboard: null, navigation: true, ...over };
}

function setup() {
  let emit: (view: PlayerView) => void = () => {};
  const source = {
    onView: (listener: (view: PlayerView) => void) => (emit = listener),
    send: vi.fn(),
  };
  const onView = vi.fn();
  trackPlayer(source as never, profile, onView);
  return { emit: (view: PlayerView) => emit(view), send: source.send, onView };
}

describe("trackPlayer", () => {
  it("inscrit le joueur absent dès que la partie a démarré, une seule fois", () => {
    const { emit, send, onView } = setup();
    emit(playerView({ started: false }));
    expect(send).not.toHaveBeenCalled();
    emit(playerView());
    expect(send).toHaveBeenCalledExactlyOnceWith({ type: "join", playerId: "p1", name: "Léa" });
    emit(playerView());
    expect(send).toHaveBeenCalledOnce();
    expect(onView).toHaveBeenCalledTimes(3);
  });

  it("ne fait rien pour un joueur déjà inscrit, et réinscrit s'il disparaît ensuite", () => {
    const { emit, send } = setup();
    emit(playerView({ me: "Léa" }));
    expect(send).not.toHaveBeenCalled();
    emit(playerView({ me: null }));
    expect(send).toHaveBeenCalledOnce();
    emit(playerView({ me: "Léa" }));
    emit(playerView({ me: null }));
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("transmet la vue telle quelle", () => {
    const { emit, onView } = setup();
    const view = playerView({ me: "Léa", title: "Autre" });
    emit(view);
    expect(onView).toHaveBeenCalledExactlyOnceWith(view);
  });
});

describe("newlyRevealed", () => {
  const question = (id: string, revealed: boolean) => ({ id, text: id, kind: "quiz" as const, answers: ["a", "b"], shuffle: false, closed: revealed, revealed, choice: null, agree: null, result: null });

  it("rend les questions dévoilées depuis la vue précédente", () => {
    const before = playerView({ questions: [question("a", true), question("b", false), question("c", false)] });
    const after = playerView({ questions: [question("a", true), question("b", true), question("c", false)] });
    expect(newlyRevealed(before, after).map((q) => q.id)).toEqual(["b"]);
  });

  it("ne rend rien à la première vue ni quand rien ne change", () => {
    const view = playerView({ questions: [question("a", true)] });
    expect(newlyRevealed(null, view)).toEqual([]);
    expect(newlyRevealed(view, view)).toEqual([]);
  });
});

describe("reopened", () => {
  const question = (id: string, choice: number | null) => ({ id, text: id, kind: "quiz" as const, answers: ["a", "b"], shuffle: false, closed: false, revealed: false, choice, agree: null, result: null });

  it("rend les questions dont la réponse a été effacée depuis la vue précédente", () => {
    const before = playerView({ questions: [question("a", 0), question("b", 1), question("c", null)] });
    const after = playerView({ questions: [question("a", 0), question("b", null), question("c", null)] });
    expect(reopened(before, after).map((q) => q.id)).toEqual(["b"]);
  });

  it("ne rend rien à la première vue ni quand rien ne change", () => {
    const view = playerView({ questions: [question("a", null)] });
    expect(reopened(null, view)).toEqual([]);
    expect(reopened(view, view)).toEqual([]);
  });
});
