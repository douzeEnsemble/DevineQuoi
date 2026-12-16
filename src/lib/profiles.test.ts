// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { addProfile, currentProfile, listProfiles, selectProfile } from "./profiles";

afterEach(() => localStorage.clear());

describe("profils de l'appareil", () => {
  it("n'a aucun profil au départ", () => {
    expect(listProfiles()).toEqual([]);
    expect(currentProfile()).toBeNull();
  });

  it("crée un profil, qui devient le profil courant", () => {
    const léa = addProfile("Léa");
    expect(léa.name).toBe("Léa");
    expect(léa.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(listProfiles()).toEqual([léa]);
    expect(currentProfile()).toEqual(léa);
  });

  it("garde plusieurs profils et change de joueur", () => {
    const léa = addProfile("Léa");
    const tom = addProfile("Tom");
    expect(listProfiles()).toEqual([léa, tom]);
    expect(currentProfile()).toEqual(tom);
    selectProfile(léa.id);
    expect(currentProfile()).toEqual(léa);
  });

  it("ignore un profil courant qui n'existe plus", () => {
    addProfile("Léa");
    selectProfile("disparu");
    expect(currentProfile()).toBeNull();
  });

  it("ignore les données mal formées", () => {
    localStorage.setItem("dq:profiles", JSON.stringify([{ id: "a", name: "Ok" }, { id: 1, name: "x" }, { id: "b" }, { name: "c" }, null, "texte"]));
    expect(listProfiles()).toEqual([{ id: "a", name: "Ok" }]);
    localStorage.setItem("dq:profiles", '{"id":"a","name":"Ok"}');
    expect(listProfiles()).toEqual([]);
  });
});

describe("clés de stockage", () => {
  it("écrit la liste et le profil courant sous des clés fixes", () => {
    const léa = addProfile("Léa");
    expect(JSON.parse(localStorage.getItem("dq:profiles")!)).toEqual([léa]);
    expect(JSON.parse(localStorage.getItem("dq:current")!)).toBe(léa.id);
    selectProfile("autre");
    expect(JSON.parse(localStorage.getItem("dq:current")!)).toBe("autre");
  });
});
