// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { markOwnerKeySaved, markResultSeen, ownerKeySaved, seenResults } from "./memo";

afterEach(() => localStorage.clear());

describe("résultats vus", () => {
  it("ne retient rien au départ, puis chaque question une seule fois, par partie", () => {
    expect(seenResults("ABC123")).toEqual([]);
    markResultSeen("ABC123", "q1");
    markResultSeen("ABC123", "q1");
    markResultSeen("ABC123", "q2");
    expect(seenResults("ABC123")).toEqual(["q1", "q2"]);
    expect(seenResults("AUTRE1")).toEqual([]);
  });

  it("ignore un contenu stocké qui n'est pas une liste de textes", () => {
    localStorage.setItem("dq:seen:ABC123", '{"a":1}');
    expect(seenResults("ABC123")).toEqual([]);
    localStorage.setItem("dq:seen:ABC123", '["q1",3,null]');
    expect(seenResults("ABC123")).toEqual(["q1"]);
  });
});

describe("lien d'organisateur mis de côté", () => {
  it("est faux au départ, vrai une fois marqué, pour cette partie seulement", () => {
    expect(ownerKeySaved("ABC123")).toBe(false);
    markOwnerKeySaved("ABC123");
    expect(ownerKeySaved("ABC123")).toBe(true);
    expect(ownerKeySaved("AUTRE1")).toBe(false);
  });

  it("se range sous une clé nommée par la partie", () => {
    markOwnerKeySaved("ABC123");
    expect(localStorage.getItem("dq:key-saved:ABC123")).toBe("true");
  });

  it("ne prend pas une valeur étrangère pour un « oui »", () => {
    localStorage.setItem("dq:key-saved:ABC123", '"oui"');
    expect(ownerKeySaved("ABC123")).toBe(false);
  });
});
