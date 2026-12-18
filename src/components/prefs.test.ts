// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { prefsButton } from "./prefs";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("data-theme");
  ["data-large-text", "data-high-contrast", "data-reduce-motion"].forEach((name) => document.documentElement.removeAttribute(name));
});

function open() {
  const button = prefsButton();
  document.body.append(button);
  button.click();
  return button;
}
const dialog = () => document.querySelector<HTMLElement>(".prefs-dialog")!;
const themes = () => Array.from(document.querySelectorAll<HTMLInputElement>(".theme-segment input"));
const options = () => Array.from(document.querySelectorAll<HTMLInputElement>(".prefs-option input"));
const adapted = () => options()[2];
const flags = () => ["data-large-text", "data-high-contrast", "data-reduce-motion"].map((name) => document.documentElement.hasAttribute(name));
const toggle = (input: HTMLInputElement, checked: boolean) => {
  input.checked = checked;
  input.dispatchEvent(new Event("change"));
};
const press = (key: string, init: KeyboardEventInit = {}) => document.dispatchEvent(new KeyboardEvent("keydown", { key, ...init }));

describe("prefsButton", () => {
  it("est un bouton rond nommé qui annonce un dialogue", () => {
    const button = prefsButton();
    expect(button.getAttribute("aria-label")).toBe("Apparence et accessibilité");
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    expect(document.querySelector(".prefs-dialog")).toBeNull();
  });

  it("ouvre un dialogue modal qui prend le focus", () => {
    open();
    expect(dialog().getAttribute("role")).toBe("dialog");
    expect(dialog().getAttribute("aria-modal")).toBe("true");
    expect(document.activeElement).toBe(dialog());
    expect(document.querySelector("#prefs-title")!.textContent).toBe("Apparence et accessibilité");
  });

  it("propose les trois thèmes, dit lequel est choisi et l'applique", () => {
    open();
    const [auto, light, dark] = themes();
    expect(Array.from(document.querySelectorAll(".theme-segment span")).map((s) => s.textContent)).toEqual(["Auto", "Clair", "Sombre"]);
    expect([auto, light, dark].map((i) => i.checked)).toEqual([true, false, false]);
    dark.checked = true;
    dark.dispatchEvent(new Event("change"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    light.dispatchEvent(new Event("change"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    auto.dispatchEvent(new Event("change"));
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  });

  it("reprend les préférences enregistrées", () => {
    localStorage.setItem("dq:a11y", '{"highContrast":true,"reduceMotion":true}');
    localStorage.setItem("dq:theme", "dark");
    open();
    expect(options().map((i) => i.checked)).toEqual([false, true, true]);
    expect(themes().map((i) => i.checked)).toEqual([false, false, true]);
  });

  it("dit en infobulle ce que l'appareil impose en Auto", () => {
    const titles = () => {
      open();
      const result = Array.from(document.querySelectorAll<HTMLElement>(".theme-segment")).map((l) => l.title);
      document.body.innerHTML = "";
      return result;
    };
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("dark") }));
    expect(titles()).toEqual(["Suit l'appareil (sombre)", "", ""]);
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(titles()).toEqual(["Suit l'appareil (clair)", "", ""]);
  });

  it("propose trois réglages nommés, indépendants", () => {
    open();
    expect(Array.from(document.querySelectorAll(".prefs-option strong")).map((s) => s.textContent)).toEqual(["Texte plus grand", "Contraste élevé", "Réduire les animations"]);
    const [text, contrast, motion] = options();
    toggle(text, true);
    expect(flags()).toEqual([true, false, false]);
    toggle(contrast, true);
    expect(flags()).toEqual([true, true, false]);
    toggle(motion, true);
    expect(flags()).toEqual([true, true, true]);
    toggle(text, false);
    toggle(motion, false);
    expect(flags()).toEqual([false, true, false]);
    toggle(contrast, false);
    expect(flags()).toEqual([false, false, false]);
  });

  it("se ferme par le bouton, par Échap ou par le fond, et rend le focus au bouton", () => {
    const button = open();
    document.querySelector<HTMLButtonElement>(".prefs-close")!.click();
    expect(document.querySelector(".prefs-overlay")).toBeNull();
    expect(document.activeElement).toBe(button);
    button.click();
    press("Escape");
    expect(document.querySelector(".prefs-overlay")).toBeNull();
    button.click();
    dialog().click();
    expect(document.querySelector(".prefs-overlay")).not.toBeNull();
    document.querySelector<HTMLElement>(".prefs-overlay")!.click();
    expect(document.querySelector(".prefs-overlay")).toBeNull();
    press("Escape");
  });

  it("garde le focus dans le dialogue avec Tab et Maj+Tab", () => {
    open();
    const close = document.querySelector<HTMLElement>(".prefs-close")!;
    const last = adapted();
    last.focus();
    const forward = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });
    document.dispatchEvent(forward);
    expect(forward.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(close);
    const back = new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, cancelable: true });
    document.dispatchEvent(back);
    expect(document.activeElement).toBe(last);
    dialog().focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, cancelable: true }));
    expect(document.activeElement).toBe(last);
    // Au milieu, Tab suit son cours.
    themes()[0].focus();
    const middle = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });
    document.dispatchEvent(middle);
    expect(middle.defaultPrevented).toBe(false);
    press("a");
    expect(document.querySelector(".prefs-overlay")).not.toBeNull();
    // Une autre touche ne bouge rien, même sur le dernier champ.
    last.focus();
    const other = new KeyboardEvent("keydown", { key: "a", cancelable: true });
    document.dispatchEvent(other);
    expect(other.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(last);
  });

  it("n'écoute plus le clavier une fois fermé", () => {
    const button = open();
    document.querySelector<HTMLButtonElement>(".prefs-close")!.click();
    const focus = vi.spyOn(button, "focus");
    press("Escape");
    expect(focus).not.toHaveBeenCalled();
  });
});

describe("structure", () => {
  it("a une structure exacte", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const button = open();
    expect(button.outerHTML).toMatchInlineSnapshot(`"<button type="button" class="prefs-btn" aria-label="Apparence et accessibilité" aria-haspopup="dialog" title="Apparence et accessibilité"><span class="prefs-icon" aria-hidden="true"></span></button>"`);
    expect(document.querySelector(".prefs-overlay")!.outerHTML).toMatchInlineSnapshot(`"<div class="prefs-overlay"><div class="prefs-dialog" role="dialog" aria-modal="true" aria-labelledby="prefs-title" tabindex="-1"><button type="button" class="prefs-close" aria-label="Fermer"><span aria-hidden="true">×</span></button><h2 id="prefs-title">Apparence et accessibilité</h2><fieldset class="theme-segments"><legend class="sr-only">Thème</legend><label class="theme-segment" title="Suit l'appareil (clair)"><input type="radio" name="theme" value="system"><span>Auto</span></label><label class="theme-segment" title=""><input type="radio" name="theme" value="light"><span>Clair</span></label><label class="theme-segment" title=""><input type="radio" name="theme" value="dark"><span>Sombre</span></label></fieldset><ul class="prefs-options"><li><label class="prefs-option"><input type="checkbox"><strong>Texte plus grand</strong></label></li><li><label class="prefs-option"><input type="checkbox"><strong>Contraste élevé</strong></label></li><li><label class="prefs-option"><input type="checkbox"><strong>Réduire les animations</strong></label></li></ul></div></div>"`);
  });
});
