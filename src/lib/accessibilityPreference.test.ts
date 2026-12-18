// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyAccessibilityPreference, getAccessibilityPreference, setAccessibilityPreference } from "./accessibilityPreference";

const NONE = { largeText: false, highContrast: false, reduceMotion: false };
const ATTRIBUTES = ["data-large-text", "data-high-contrast", "data-reduce-motion"];
const attributes = () => ATTRIBUTES.map((name) => document.documentElement.hasAttribute(name));

describe("accessibilityPreference", () => {
  beforeEach(() => {
    localStorage.clear();
    ATTRIBUTES.forEach((name) => document.documentElement.removeAttribute(name));
  });

  it("désactive tout par défaut, et pour toute valeur illisible", () => {
    expect(getAccessibilityPreference()).toEqual(NONE);
    for (const raw of ["false", "null", "1", "on", "", "{", '{"largeText":"oui"}']) {
      localStorage.setItem("dq:a11y", raw);
      expect(getAccessibilityPreference()).toEqual(NONE);
    }
  });

  it("lit l'ancien « true » comme les trois réglages activés", () => {
    localStorage.setItem("dq:a11y", "true");
    expect(getAccessibilityPreference()).toEqual({ largeText: true, highContrast: true, reduceMotion: true });
  });

  it("lit chaque réglage séparément", () => {
    localStorage.setItem("dq:a11y", JSON.stringify({ largeText: true }));
    expect(getAccessibilityPreference()).toEqual({ ...NONE, largeText: true });
    localStorage.setItem("dq:a11y", JSON.stringify({ highContrast: true }));
    expect(getAccessibilityPreference()).toEqual({ ...NONE, highContrast: true });
    localStorage.setItem("dq:a11y", JSON.stringify({ reduceMotion: true }));
    expect(getAccessibilityPreference()).toEqual({ ...NONE, reduceMotion: true });
  });

  it("désactive tout si localStorage lève", () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(getAccessibilityPreference()).toEqual(NONE);
    spy.mockRestore();
  });

  it("apply pose ou retire chaque attribut séparément", () => {
    applyAccessibilityPreference({ ...NONE, largeText: true });
    expect(attributes()).toEqual([true, false, false]);
    applyAccessibilityPreference({ ...NONE, highContrast: true });
    expect(attributes()).toEqual([false, true, false]);
    applyAccessibilityPreference({ ...NONE, reduceMotion: true });
    expect(attributes()).toEqual([false, false, true]);
    applyAccessibilityPreference(NONE);
    expect(attributes()).toEqual([false, false, false]);
  });

  it("set persiste en JSON et applique", () => {
    setAccessibilityPreference({ largeText: true, highContrast: false, reduceMotion: true });
    expect(localStorage.getItem("dq:a11y")).toBe('{"largeText":true,"highContrast":false,"reduceMotion":true}');
    expect(attributes()).toEqual([true, false, true]);
  });

  it("set applique quand même si localStorage lève", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => setAccessibilityPreference({ ...NONE, highContrast: true })).not.toThrow();
    expect(attributes()).toEqual([false, true, false]);
    spy.mockRestore();
  });
});
