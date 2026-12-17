// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { profileForm } from "./profileForm";

describe("profileForm", () => {
  it("associe le libellé au champ et limite la longueur du pseudo", () => {
    const form = profileForm("Ton pseudo", "Jouer", () => {});
    const input = form.querySelector("input")!;
    expect(form.querySelector("label")!.htmlFor).toBe(input.id);
    expect(form.querySelector("label")!.textContent).toBe("Ton pseudo");
    expect(input.getAttributeNames().sort()).toEqual(["autocomplete", "id", "maxlength", "placeholder", "type"]);
    expect(input.getAttribute("maxlength")).toBe("24");
    expect(input.getAttribute("autocomplete")).toBe("nickname");
    expect(form.querySelector("button")!.textContent).toBe("Jouer");
  });

  it("donne un identifiant de champ différent à chaque formulaire", () => {
    const a = profileForm("a", "ok", () => {}).querySelector("input")!.id;
    const b = profileForm("b", "ok", () => {}).querySelector("input")!.id;
    expect(a).not.toBe(b);
  });

  it("envoie le pseudo nettoyé sans recharger la page", () => {
    const onSubmit = vi.fn();
    const form = profileForm("Ton pseudo", "Jouer", onSubmit);
    form.querySelector("input")!.value = "  Léa   Marie ";
    const event = new Event("submit", { cancelable: true });
    form.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith("Léa Marie");
  });

  it("n'envoie rien pour un pseudo vide", () => {
    const onSubmit = vi.fn();
    const form = profileForm("Ton pseudo", "Jouer", onSubmit);
    form.querySelector("input")!.value = "   ";
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("identifiants des champs", () => {
  it("s'incrémentent de un à chaque formulaire", () => {
    const number = (form: HTMLFormElement) => Number(form.querySelector("input")!.id.replace("profile-name-", ""));
    const a = number(profileForm("a", "ok", () => {}));
    const b = number(profileForm("b", "ok", () => {}));
    expect(b).toBe(a + 1);
  });

  it("a une structure exacte", () => {
    const form = profileForm("Ton pseudo", "Jouer", () => {});
    const id = form.querySelector("input")!.id;
    expect(form.outerHTML).toBe(
      `<form class="inline-form" novalidate=""><label for="${id}">Ton pseudo</label><input id="${id}" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Jouer</button></form>`,
    );
  });
});

describe("saisie vide", () => {
  it("explique sous le champ, en français, qu'il faut un pseudo, puis l'efface dès qu'on écrit", () => {
    const onSubmit = vi.fn();
    const form = profileForm("Ton pseudo", "Jouer", onSubmit);
    document.body.replaceChildren(form);
    const input = form.querySelector("input")!;
    input.value = "   ";
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(form.querySelector(".error")!.textContent).toBe("Écris un prénom ou un pseudo pour jouer.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(input);
    input.value = "Léa";
    input.dispatchEvent(new Event("input"));
    expect(form.querySelector(".error")!.textContent).toBe("");
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith("Léa");
  });
});

