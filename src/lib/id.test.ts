import { describe, expect, it } from "vitest";
import { playerId, questionId } from "./id";

describe("questionId", () => {
  it("rend 8 caractères minuscules ou chiffres", () => {
    for (let i = 0; i < 50; i++) expect(questionId()).toMatch(/^[a-z0-9]{8}$/);
  });

  it("utilise tout l'alphabet", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) for (const char of questionId()) seen.add(char);
    expect(seen.size).toBe(36);
  });
});

describe("playerId", () => {
  it("rend un UUID différent à chaque appel", () => {
    const id = playerId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(playerId()).not.toBe(id);
  });
});
