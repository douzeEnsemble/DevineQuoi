// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STATUS_DURATION_MS, announce, h, replaceChildren } from "./dom";

describe("h", () => {
  it("crée l'élément avec ses attributs et ses enfants", () => {
    const el = h("a", { href: "#/x", class: "lien" }, "Texte ", h("b", {}, "gras"));
    expect(el.outerHTML).toBe('<a href="#/x" class="lien">Texte <b>gras</b></a>');
  });

  it("pose un attribut booléen vrai et ignore faux, null et undefined", () => {
    const el = h("button", { disabled: true, hidden: false, title: null, id: undefined });
    expect(el.getAttributeNames()).toEqual(["disabled"]);
    expect(el.getAttribute("disabled")).toBe("");
  });

  it("branche les écouteurs d'événement par leur nom", () => {
    const onclick = vi.fn();
    const el = h("button", { click: onclick });
    el.click();
    expect(onclick).toHaveBeenCalledOnce();
    expect(el.getAttributeNames()).toEqual([]);
  });

  it("ignore les enfants vides", () => {
    expect(h("p", {}, null, false, undefined, "a", "").outerHTML).toBe("<p>a</p>");
  });

  it("n'interprète jamais le texte comme du HTML", () => {
    const el = h("p", {}, "<img src=x onerror=alert(1)>");
    expect(el.children).toHaveLength(0);
    expect(el.textContent).toBe("<img src=x onerror=alert(1)>");
  });
});

describe("replaceChildren", () => {
  it("remplace le contenu et ignore les enfants vides", () => {
    const parent = h("div", {}, "ancien");
    replaceChildren(parent, h("b", {}, "x"), null, false, "y");
    expect(parent.innerHTML).toBe("<b>x</b>y");
  });
});

describe("announce", () => {
  const status = () => document.getElementById("status")!.textContent;
  beforeEach(() => {
    document.body.innerHTML = '<div id="status" role="status"></div>';
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it("écrit dans la région de statut", () => {
    announce("Dévoilé");
    expect(status()).toBe("Dévoilé");
  });

  it("peut n'être lu que par les lecteurs d'écran (quiet), puis redevient visible", () => {
    announce("Silencieux", true);
    expect(document.getElementById("status")!.classList.contains("quiet")).toBe(true);
    announce("Visible");
    expect(document.getElementById("status")!.classList.contains("quiet")).toBe(false);
  });

  it("efface le message au bout de 6 secondes, ni avant ni après", () => {
    announce("Dévoilé");
    vi.advanceTimersByTime(STATUS_DURATION_MS - 1);
    expect(status()).toBe("Dévoilé");
    vi.advanceTimersByTime(1);
    expect(status()).toBe("");
    expect(STATUS_DURATION_MS).toBe(6000);
  });

  it("repart de zéro à chaque nouveau message", () => {
    announce("Premier");
    vi.advanceTimersByTime(4000);
    announce("Second");
    vi.advanceTimersByTime(4000);
    expect(status()).toBe("Second");
    vi.advanceTimersByTime(2000);
    expect(status()).toBe("");
  });
});
