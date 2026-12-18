// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { forgetOwned, notificationsEnabled, ownedGames, playedGames, rememberOwned, rememberPlayed, setNotificationsEnabled } from "./games";

afterEach(() => localStorage.clear());

describe("forgetOwned", () => {
  it("retire une partie organisée et garde les autres", () => {
    rememberOwned({ code: "AAAAAA", token: "t1", title: "Un" });
    rememberOwned({ code: "BBBBBB", token: "t2", title: "Deux" });
    forgetOwned("AAAAAA");
    expect(ownedGames()).toEqual([{ code: "BBBBBB", token: "t2", title: "Deux" }]);
    forgetOwned("ZZZZZZ");
    expect(ownedGames()).toHaveLength(1);
  });
});

describe("parties organisées", () => {
  it("garde le jeton, la plus récente en premier, sans doublon", () => {
    expect(ownedGames()).toEqual([]);
    rememberOwned({ code: "AAAAAA", token: "t1", title: "Un" });
    rememberOwned({ code: "BBBBBB", token: "t2", title: "Deux" });
    rememberOwned({ code: "AAAAAA", token: "t1", title: "Un bis" });
    expect(ownedGames()).toEqual([
      { code: "AAAAAA", token: "t1", title: "Un bis" },
      { code: "BBBBBB", token: "t2", title: "Deux" },
    ]);
  });

  it("n'en garde que vingt", () => {
    for (let i = 0; i < 25; i++) rememberOwned({ code: `C${i}`, token: "t", title: "x" });
    expect(ownedGames()).toHaveLength(20);
    expect(ownedGames()[0].code).toBe("C24");
    expect(ownedGames()[19].code).toBe("C5");
  });

  it("ignore les données mal formées", () => {
    localStorage.setItem("dq:owned", JSON.stringify([{ code: "A", title: "t", token: "x" }, { code: "B", title: "t" }, { code: 1, title: "t", token: "x" }, { code: "C", title: 2, token: "x" }, null]));
    expect(ownedGames()).toEqual([{ code: "A", title: "t", token: "x" }]);
    localStorage.setItem("dq:owned", '"texte"');
    expect(ownedGames()).toEqual([]);
  });
});

describe("parties jouées", () => {
  it("garde code et titre seulement, la plus récente en premier, sans doublon", () => {
    rememberPlayed({ code: "AAAAAA", title: "Un" });
    rememberPlayed({ code: "BBBBBB", title: "Deux" });
    rememberPlayed({ code: "AAAAAA", title: "Un bis", token: "secret" } as never);
    expect(playedGames()).toEqual([
      { code: "AAAAAA", title: "Un bis" },
      { code: "BBBBBB", title: "Deux" },
    ]);
  });

  it("n'en garde que vingt, et ignore les données mal formées", () => {
    for (let i = 0; i < 25; i++) rememberPlayed({ code: `C${i}`, title: "x" });
    expect(playedGames()).toHaveLength(20);
    localStorage.setItem("dq:played", JSON.stringify([{ code: "A", title: "t" }, { code: "B" }]));
    expect(playedGames()).toEqual([{ code: "A", title: "t" }]);
  });
});

describe("clés de stockage", () => {
  it("écrit les parties sous des clés fixes", () => {
    rememberOwned({ code: "AAAAAA", token: "t", title: "Un" });
    rememberPlayed({ code: "BBBBBB", title: "Deux" });
    expect(JSON.parse(localStorage.getItem("dq:owned")!)).toEqual([{ code: "AAAAAA", token: "t", title: "Un" }]);
    expect(JSON.parse(localStorage.getItem("dq:played")!)).toEqual([{ code: "BBBBBB", title: "Deux" }]);
  });
});

describe("notifications", () => {
  it("retient les parties pour lesquelles elles sont activées", () => {
    expect(notificationsEnabled("AAAAAA")).toBe(false);
    setNotificationsEnabled("AAAAAA");
    setNotificationsEnabled("AAAAAA");
    setNotificationsEnabled("BBBBBB");
    expect(notificationsEnabled("AAAAAA")).toBe(true);
    expect(notificationsEnabled("BBBBBB")).toBe(true);
    expect(notificationsEnabled("CCCCCC")).toBe(false);

    expect(JSON.parse(localStorage.getItem("dq:push")!)).toEqual(["AAAAAA", "BBBBBB"]);
    localStorage.setItem("dq:push", "null");
    expect(notificationsEnabled("AAAAAA")).toBe(false);
  });
});
