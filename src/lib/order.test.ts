// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answerOrder } from "./order";

const KEY = "dq:order:ABC123:q1abcd9z";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

function draws(...values: number[]): void {
  const random = vi.spyOn(Math, "random");
  for (const value of values) random.mockReturnValueOnce(value);
}

describe("answerOrder", () => {
  it("trie les indices selon les clés tirées, puis le retient sous une clé fixe", () => {
    draws(0.9, 0.1, 0.5);
    expect(answerOrder("ABC123", "q1abcd9z", 3)).toEqual([1, 2, 0]);
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual([1, 2, 0]);
  });

  it("tire une clé par réponse, ni plus ni moins", () => {
    const random = vi.spyOn(Math, "random");
    answerOrder("ABC123", "q1abcd9z", 4);
    expect(random).toHaveBeenCalledTimes(4);
  });

  it("renvoie l'ordre retenu sans retirer au sort", () => {
    localStorage.setItem(KEY, "[2,0,1]");
    const random = vi.spyOn(Math, "random");
    expect(answerOrder("ABC123", "q1abcd9z", 3)).toEqual([2, 0, 1]);
    expect(random).not.toHaveBeenCalled();
  });

  it("garde un ordre par question et par partie", () => {
    draws(0.3, 0.2, 0.1, 0.1, 0.2, 0.3);
    expect(answerOrder("ABC123", "q1abcd9z", 3)).toEqual([2, 1, 0]);
    expect(answerOrder("ABC123", "q2abcd9z", 3)).toEqual([0, 1, 2]);
    expect(answerOrder("ZZZ999", "q1abcd9z", 3)).not.toBeNull();
    expect(localStorage.getItem("dq:order:ABC123:q2abcd9z")).toBe("[0,1,2]");
    expect(localStorage.getItem("dq:order:ZZZ999:q1abcd9z")).not.toBeNull();
  });

  it.each([
    ["ce n'est pas un tableau", '{"0":0}'],
    ["il y a trop d'entrées", "[0,1,2,3]"],
    ["il manque des entrées", "[0,1]"],
    ["une entrée est répétée", "[0,0,1]"],
    ["une entrée est hors bornes", "[0,1,3]"],
    ["une entrée est négative", "[0,1,-1]"],
    ["une entrée n'est pas entière", "[0,1,1.5]"],
    ["une entrée n'est pas un nombre", '[0,1,"2"]'],
    ["le texte n'est pas du JSON", "pas du json"],
  ])("retire au sort quand %s", (_, stored) => {
    localStorage.setItem(KEY, stored);
    draws(0.2, 0.3, 0.1);
    expect(answerOrder("ABC123", "q1abcd9z", 3)).toEqual([2, 0, 1]);
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual([2, 0, 1]);
  });

  it("refuse un ordre trop long même sans doublon parmi ses valeurs distinctes", () => {
    localStorage.setItem(KEY, "[0,0,1]");
    draws(0.9, 0.1);
    expect(answerOrder("ABC123", "q1abcd9z", 2)).toEqual([1, 0]);
  });

  it("accepte tout ordre valide, y compris l'identité", () => {
    localStorage.setItem(KEY, "[0,1,2]");
    expect(answerOrder("ABC123", "q1abcd9z", 3)).toEqual([0, 1, 2]);
  });
});
