// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { prefsGroup } from "./prefs";

afterEach(() => {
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
    expect(group.children).toHaveLength(2);
  });

  it("fait tourner le thème Auto, Clair, Sombre et le dit", () => {
    const [theme] = Array.from(prefsGroup().children) as HTMLButtonElement[];
    expect(theme.getAttribute("aria-label")).toBe("Thème : Auto. Changer");
    theme.click();
    expect(theme.getAttribute("aria-label")).toBe("Thème : Clair. Changer");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    theme.click();
    expect(theme.getAttribute("aria-label")).toBe("Thème : Sombre. Changer");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    theme.click();
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  });

  it("active et désactive l'affichage adapté", () => {
    const [, a11y] = Array.from(prefsGroup().children) as HTMLButtonElement[];
    expect(a11y.getAttribute("aria-pressed")).toBe("false");
    a11y.click();
    expect(a11y.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.hasAttribute("data-a11y")).toBe(true);
    a11y.click();
    expect(a11y.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.hasAttribute("data-a11y")).toBe(false);
  });

  it("reprend les préférences enregistrées", () => {
    localStorage.setItem("dq:a11y", "true");
    localStorage.setItem("dq:theme", "dark");
    const [theme, a11y] = Array.from(prefsGroup().children) as HTMLButtonElement[];
    expect(a11y.getAttribute("aria-pressed")).toBe("true");
    expect(theme.getAttribute("aria-label")).toBe("Thème : Sombre. Changer");
  });
});

describe("structure", () => {
  it("a une structure exacte", () => {
    expect(prefsGroup().outerHTML).toMatchInlineSnapshot(`"<div class="prefs" role="group" aria-label="Réglages d'affichage"><button type="button" class="btn round" aria-label="Thème : Auto. Changer">◐</button><button type="button" class="btn round" aria-pressed="false" aria-label="Affichage adapté : texte plus grand, contraste renforcé, animations réduites">Aa</button></div>"`);
  });
});
