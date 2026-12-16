import { describe, expect, it } from "vitest";
import { base64Url, generateCode, generateToken, hashToken } from "./ids";

describe("generateCode", () => {
  it("rend 6 caractères sans ambiguïté par défaut", () => {
    for (let i = 0; i < 50; i++) expect(generateCode()).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  });

  it("respecte la longueur demandée", () => {
    expect(generateCode(10)).toHaveLength(10);
  });

  it("peut produire tous les caractères de l'alphabet (aucun biais de découpe)", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) for (const char of generateCode(10)) seen.add(char);
    expect(seen.size).toBe(32);
  });
});

describe("generateToken", () => {
  it("rend 43 caractères base64url, différents à chaque appel", () => {
    const a = generateToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generateToken()).not.toBe(a);
  });
});

describe("base64Url", () => {
  it("remplace + et /, retire le remplissage", () => {
    expect(base64Url(new Uint8Array([251, 255, 190]))).toBe("-_--");
    expect(base64Url(new Uint8Array([1]))).toBe("AQ");
    expect(base64Url(new Uint8Array([1, 2]))).toBe("AQI");
    expect(base64Url(new Uint8Array([63, 63, 63, 62, 62, 62]))).toBe("Pz8_Pj4-");
  });
});

describe("hashToken", () => {
  it("rend le SHA-256 hexadécimal", async () => {
    expect(await hashToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
