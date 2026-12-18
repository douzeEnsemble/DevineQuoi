// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { prefsButton } from "./prefs";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-a11y");
});

function open() {
  const button = prefsButton();
  document.body.append(button);
  button.click();
  return button;
}
const dialog = () => document.querySelector<HTMLElement>(".prefs-dialog")!;
const themes = () => Array.from(document.querySelectorAll<HTMLInputElement>(".theme-segment input"));
const adapted = () => document.querySelector<HTMLInputElement>(".prefs-option input")!;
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
    localStorage.setItem("dq:a11y", "true");
    localStorage.setItem("dq:theme", "dark");
    open();
    expect(adapted().checked).toBe(true);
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

  it("active et désactive l'affichage adapté", () => {
    open();
    adapted().checked = true;
    adapted().dispatchEvent(new Event("change"));
    expect(document.documentElement.hasAttribute("data-a11y")).toBe(true);
    adapted().checked = false;
    adapted().dispatchEvent(new Event("change"));
    expect(document.documentElement.hasAttribute("data-a11y")).toBe(false);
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
  });
});
