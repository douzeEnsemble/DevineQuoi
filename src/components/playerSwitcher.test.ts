// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { addProfile, currentProfile } from "../lib/profiles";
import { playerSwitcher } from "./playerSwitcher";

afterEach(() => localStorage.clear());

describe("playerSwitcher", () => {
  it("dit qui joue et ne propose que les autres profils", () => {
    const léa = addProfile("Léa");
    addProfile("Tom");
    const zoé = addProfile("Zoé");
    const el = playerSwitcher(zoé, () => {}, () => {});
    expect(el.tagName).toBe("DETAILS");
    expect(el.querySelector("summary")!.textContent).toBe("Changer de joueur (tu es Zoé)");
    const buttons = Array.from(el.querySelectorAll("li button"));
    expect(buttons.map((b) => b.textContent)).toEqual(["Jouer en tant que Léa", "Jouer en tant que Tom"]);
    expect(léa.name).toBe("Léa");
  });

  it("change de profil courant puis prévient", () => {
    const léa = addProfile("Léa");
    const tom = addProfile("Tom");
    const onSwitch = vi.fn(() => expect(currentProfile()).toEqual(léa));
    const el = playerSwitcher(tom, onSwitch, () => {});
    (el.querySelector("li button") as HTMLButtonElement).click();
    expect(onSwitch).toHaveBeenCalledOnce();
  });

  it("n'affiche pas de liste quand il n'y a qu'un profil, mais propose d'en ajouter un", () => {
    const léa = addProfile("Léa");
    const onNew = vi.fn();
    const el = playerSwitcher(léa, () => {}, onNew);
    expect(el.querySelector("ul")).toBeNull();
    el.querySelector("input")!.value = "Tom";
    el.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(onNew).toHaveBeenCalledExactlyOnceWith("Tom");
    expect(el.querySelector("label")!.textContent).toBe("Ou un nouveau joueur");
    expect(el.querySelector("form button")!.textContent).toBe("Ajouter");
  });
});

describe("structure", () => {
  it("a une structure exacte, avec et sans autres profils", () => {
    const léa = addProfile("Léa");
    const alone = playerSwitcher(léa, () => {}, () => {});
    expect(alone.outerHTML.replace(/profile-name-\d+/g, "profile-name-N")).toMatchInlineSnapshot(`"<details class="switcher"><summary>Changer de joueur (tu es Léa)</summary><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
    const tom = addProfile("Tom");
    const both = playerSwitcher(tom, () => {}, () => {});
    expect(both.outerHTML.replace(/profile-name-\d+/g, "profile-name-N")).toMatchInlineSnapshot(`"<details class="switcher"><summary>Changer de joueur (tu es Tom)</summary><ul class="plain-list"><li><button type="button" class="btn">Jouer en tant que Léa</button></li></ul><form class="inline-form" novalidate=""><label for="profile-name-N">Ou un nouveau joueur</label><input id="profile-name-N" type="text" maxlength="24" autocomplete="nickname" placeholder="Ex. Léa"><p class="error" role="alert"></p><button type="submit" class="btn primary">Ajouter</button></form></details>"`);
  });
});
