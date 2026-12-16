// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { announce, h, replaceChildren } from "./dom";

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
  it("écrit dans la région de statut", () => {
    document.body.innerHTML = '<div id="status" role="status"></div>';
    announce("Dévoilé");
    expect(document.getElementById("status")!.textContent).toBe("Dévoilé");
  });
});
