import { describe, expect, it } from "vitest";
import { agreeText, percent } from "./percent";

describe("percent", () => {
  it("arrondit à l'entier", () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(2, 3)).toBe(67);
    expect(percent(1, 2)).toBe(50);
  });

  it("vaut 0 sans réponse", () => {
    expect(percent(0, 0)).toBe(0);
  });
});

describe("agreeText", () => {
  it("dit le pourcentage et le décompte", () => {
    expect(agreeText({ count: 3, total: 8 })).toBe("38 % des joueurs ont répondu comme toi (3 sur 8, tu comptes dedans).");
    expect(agreeText({ count: 2, total: 2 })).toBe("100 % des joueurs ont répondu comme toi (2 sur 2, tu comptes dedans).");
  });
});
