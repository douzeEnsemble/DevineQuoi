// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { prefsGroup } from "./prefs";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-a11y");
});

describe("prefsGroup", () => {
  it("regroupe le thème et l'affichage adapté dans un groupe nommé", () => {
    const group = prefsGroup();
    expect(group.getAttribute("role")).toBe("group");
    expect(group.getAttribute("aria-label")).toBe("Réglages d'affichage");
    expect(group.className).toBe("prefs");
    // Repliés dans un seul bloc : « Affichage ».
    expect(group.children).toHaveLength(1);
    expect(group.querySelector("details.prefs-panel > summary")!.textContent).toBe("Affichage : thème et texte adapté");
    expect(group.querySelectorAll("button")).toHaveLength(4);
  });

  it("propose les trois thèmes côte à côte, dit lequel est choisi et l'applique", () => {
    const group = prefsGroup();
    const [auto, light, dark] = Array.from(group.querySelectorAll<HTMLButtonElement>(".theme-choice button"));
    expect([auto.textContent, light.textContent, dark.textContent]).toEqual(["Auto", "Clair", "Sombre"]);
    expect([auto, light, dark].map((button) => button.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
    dark.click();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect([auto, light, dark].map((button) => button.getAttribute("aria-pressed"))).toEqual(["false", "false", "true"]);
    light.click();
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    auto.click();
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    expect(auto.getAttribute("aria-pressed")).toBe("true");
  });

  it("dit en infobulle ce que l'appareil impose en Auto : sombre ou clair", () => {
    const titles = () => Array.from(prefsGroup().querySelectorAll<HTMLButtonElement>(".theme-choice button")).map((button) => button.title);
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("dark") }));
    expect(titles()).toEqual(["Suit l'appareil (sombre)", "", ""]);
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(titles()).toEqual(["Suit l'appareil (clair)", "", ""]);
  });

  it("active et désactive l'affichage adapté", () => {
    const a11y = prefsGroup().querySelector<HTMLButtonElement>(".prefs-body > button")!;
    expect(a11y.getAttribute("aria-pressed")).toBe("false");
    expect(a11y.textContent).toBe("Affichage adapté : désactivé");
    a11y.click();
    expect(a11y.textContent).toBe("Affichage adapté : activé");
    expect(a11y.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.hasAttribute("data-a11y")).toBe(true);
    a11y.click();
    expect(a11y.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.hasAttribute("data-a11y")).toBe(false);
  });

  it("reprend les préférences enregistrées", () => {
    localStorage.setItem("dq:a11y", "true");
    localStorage.setItem("dq:theme", "dark");
    const group = prefsGroup();
    expect(group.querySelector(".prefs-body > button")!.getAttribute("aria-pressed")).toBe("true");
    expect(Array.from(group.querySelectorAll(".theme-choice button")).map((button) => button.getAttribute("aria-pressed"))).toEqual(["false", "false", "true"]);
  });
});

describe("structure", () => {
  it("a une structure exacte", () => {
    expect(prefsGroup().outerHTML).toMatchInlineSnapshot(`"<div class="prefs" role="group" aria-label="Réglages d'affichage"><details class="prefs-panel"><summary>Affichage : thème et texte adapté</summary><div class="prefs-body"><div class="theme-choice" role="group" aria-label="Thème"><button type="button" class="btn" title="Suit l'appareil (clair)" aria-pressed="true">Auto</button><button type="button" class="btn" title="" aria-pressed="false">Clair</button><button type="button" class="btn" title="" aria-pressed="false">Sombre</button></div><button type="button" class="btn" aria-pressed="false" title="Texte plus grand, contraste renforcé, animations réduites">Affichage adapté : désactivé</button></div></details></div>"`);
  });
});
