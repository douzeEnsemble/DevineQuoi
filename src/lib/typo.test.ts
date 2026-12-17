import { describe, expect, it } from "vitest";
import { fr } from "./typo";

describe("fr", () => {
  it("lie ? ! ; au mot précédent par une fine insécable, et : par une insécable", () => {
    expect(fr("Quoi ? Oui ! Peut-être ; voici : tout")).toBe("Quoi ? Oui ! Peut-être ; voici : tout");
  });
  it("laisse intact un texte sans espace avant ces signes", () => {
    expect(fr("Quoi? 12:30")).toBe("Quoi? 12:30");
  });
});
