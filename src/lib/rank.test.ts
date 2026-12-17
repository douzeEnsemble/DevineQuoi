import { describe, expect, it } from "vitest";
import { ordinal, ranked } from "./rank";

describe("ranked", () => {
  it("donne le même rang aux égalités et saute les places suivantes", () => {
    const rows = ranked([
      { name: "Zoé", points: 2 },
      { name: "Ana", points: 1 },
      { name: "Léa", points: 1 },
      { name: "Tom", points: 0 },
    ]);
    expect(rows.map(({ rank, tied }) => [rank, tied])).toEqual([[1, false], [2, true], [2, true], [4, false]]);
  });

  it("est vide pour un classement vide", () => {
    expect(ranked([])).toEqual([]);
  });
});

describe("ordinal", () => {
  it("dit 1er, 2e, et à égalité", () => {
    expect(ordinal({ rank: 1, tied: false })).toBe("1er");
    expect(ordinal({ rank: 2, tied: false })).toBe("2e");
    expect(ordinal({ rank: 1, tied: true })).toBe("1er à égalité");
  });
});
