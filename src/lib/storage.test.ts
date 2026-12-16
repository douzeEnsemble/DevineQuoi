// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { readJson, writeJson } from "./storage";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("readJson", () => {
  it("rend la valeur de repli quand la clé est absente", () => {
    expect(readJson("k", [1])).toEqual([1]);
  });

  it("lit une valeur écrite", () => {
    localStorage.setItem("k", '{"a":1}');
    expect(readJson("k", null)).toEqual({ a: 1 });
  });

  it("lit une valeur fausse sans la confondre avec une absence", () => {
    localStorage.setItem("k", "false");
    expect(readJson("k", true)).toBe(false);
  });

  it("rend le repli pour un JSON invalide", () => {
    localStorage.setItem("k", "{pas du json");
    expect(readJson("k", "repli")).toBe("repli");
  });

  it("rend le repli si le stockage est indisponible", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqué");
    });
    expect(readJson("k", "repli")).toBe("repli");
  });
});

describe("writeJson", () => {
  it("écrit en JSON", () => {
    writeJson("k", { a: [1, 2] });
    expect(localStorage.getItem("k")).toBe('{"a":[1,2]}');
  });

  it("ne lève pas si le stockage est indisponible", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("plein");
    });
    expect(() => writeJson("k", 1)).not.toThrow();
  });
});
