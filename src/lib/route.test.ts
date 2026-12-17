// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { parseRoute, routeHash, routeUrl } from "./route";
import type { Route } from "./route";

const TOKEN = "a".repeat(43);

const cases: [string, Route][] = [
  ["#/q/ABC123/q1abcd9z", { name: "question", code: "ABC123", questionId: "q1abcd9z" }],
  ["#/p/ABC123", { name: "game", code: "ABC123" }],
  [`#/admin/ABC123/${TOKEN}`, { name: "admin", code: "ABC123", token: TOKEN }],
  [`#/print/ABC123/${TOKEN}`, { name: "print", code: "ABC123", token: TOKEN }],
  ["#/", { name: "home" }],
];

describe("parseRoute", () => {
  it.each(cases)("lit %s", (hash, route) => {
    expect(parseRoute(hash)).toEqual(route);
  });

  it("met le code de partie en majuscules", () => {
    expect(parseRoute("#/p/abc123")).toEqual({ name: "game", code: "ABC123" });
    expect(parseRoute("#/q/abc123/q1abcd9z")).toMatchObject({ code: "ABC123" });
    expect(parseRoute(`#/admin/abc123/${TOKEN}`)).toMatchObject({ code: "ABC123" });
    expect(parseRoute(`#/print/abc123/${TOKEN}`)).toMatchObject({ code: "ABC123" });
  });

  it("renvoie l'accueil pour tout le reste", () => {
    for (const hash of [
      "",
      "#",
      "#/inconnu",
      "x#/p/ABC123",
      `x#/print/ABC123/${TOKEN}`,
      `x#/admin/ABC123/${TOKEN}`,
      "x#/q/ABC123/q1abcd9z",
    ]) {
      expect(parseRoute(hash)).toEqual({ name: "home" });
    }
  });

  it("reconnaît un lien de l'application abîmé ou tronqué, sans le prendre pour l'accueil", () => {
    for (const hash of [
      "#/p/AB",
      "#/p/ABCDEFGHIJK",
      "#/p/ABC123/en-trop",
      "#/p/ABC 123",
      "#/q/ABC123/Q1ABCD9Z",
      "#/q/ABC123/q1abc",
      "#/q/ABC123/q1abcd9zq1abcd",
      "#/q/ABC123",
      `#/admin/ABC123/${"a".repeat(19)}`,
      `#/admin/ABC123/${"a".repeat(65)}`,
      `#/admin/ABC123/${TOKEN}/x`,
      `#/print/ABC123/${"a".repeat(19)}`,
      `#/print/ABC123/${TOKEN}/x`,
      "#/q/ZZZZZZ/abc",
      "#/q/",
    ]) {
      expect(parseRoute(hash)).toEqual({ name: "broken" });
    }
    expect(routeHash({ name: "broken" })).toBe("#/");
  });

  it("accepte les bornes de longueur", () => {
    expect(parseRoute("#/p/ABCD")).toEqual({ name: "game", code: "ABCD" });
    expect(parseRoute("#/p/ABCDEFGHIJ")).toEqual({ name: "game", code: "ABCDEFGHIJ" });
    expect(parseRoute("#/q/ABC123/abcdef")).toMatchObject({ questionId: "abcdef" });
    expect(parseRoute("#/q/ABC123/abcdefghijkl")).toMatchObject({ questionId: "abcdefghijkl" });
    expect(parseRoute(`#/admin/ABC123/${"a".repeat(20)}`)).toMatchObject({ name: "admin" });
    expect(parseRoute(`#/admin/ABC123/${"a_-".repeat(21)}A`)).toMatchObject({ name: "admin" });
    expect(parseRoute(`#/print/ABC123/${"a".repeat(64)}`)).toMatchObject({ name: "print" });
  });
});

describe("routeHash", () => {
  it.each(cases)("est l'inverse de parseRoute pour %s", (hash, route) => {
    expect(routeHash(route)).toBe(hash);
  });
});

describe("routeUrl", () => {
  it("préfixe l'origine et le chemin de la page", () => {
    expect(routeUrl({ name: "game", code: "ABC123" })).toBe(`${location.origin}${location.pathname}#/p/ABC123`);
  });
});
