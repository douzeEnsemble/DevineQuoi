// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mounts = vi.hoisted(() => {
  const stops: Record<string, ReturnType<typeof vi.fn>> = {};
  const make = (name: string) => vi.fn((..._args: unknown[]) => (stops[name] = vi.fn()));
  return { stops, home: make("home"), question: make("question"), game: make("game"), admin: make("admin"), print: make("print") };
});

vi.mock("./views/home", () => ({ mountHome: mounts.home }));
vi.mock("./views/question", () => ({ mountQuestion: mounts.question }));
vi.mock("./views/game", () => ({ mountGame: mounts.game }));
vi.mock("./views/admin", () => ({ mountAdmin: mounts.admin }));
vi.mock("./views/print", () => ({ mountPrint: mounts.print }));
vi.mock("./style.css", () => ({}));
const registerSW = vi.hoisted(() => vi.fn(() => async () => {}));
vi.mock("virtual:pwa-register", () => ({ registerSW }));

const TOKEN = "t".repeat(43);

// Chaque import de main.ts pose un écouteur sur window : on les retire entre les tests.
const listeners: [string, EventListenerOrEventListenerObject][] = [];
const addEventListener = window.addEventListener.bind(window);

beforeEach(() => {
  vi.spyOn(window, "addEventListener").mockImplementation((type: string, listener: EventListenerOrEventListenerObject) => {
    listeners.push([type, listener]);
    addEventListener(type, listener);
  });
  vi.resetModules();
  for (const mount of [mounts.home, mounts.question, mounts.game, mounts.admin, mounts.print]) mount.mockClear();
  document.body.innerHTML = '<div id="prefs"></div><span id="version"></span><div id="status" role="status">ancien</div><main id="main" tabindex="-1"></main>';
  location.hash = "";
});

afterEach(() => {
  for (const [type, listener] of listeners.splice(0)) window.removeEventListener(type, listener);
  vi.restoreAllMocks();
});

async function boot(hash = "") {
  location.hash = hash;
  await import("./main");
}

describe("routage", () => {
  it("affiche l'accueil par défaut, avec la version et les réglages", async () => {
    await boot();
    expect(mounts.home).toHaveBeenCalledOnce();
    const [root, deps] = mounts.home.mock.calls[0] as unknown as [HTMLElement, { navigate: (hash: string) => void }];
    expect(root).toBe(document.getElementById("main"));
    expect(document.getElementById("version")!.textContent).toBe("9.9.9-test");
    expect(document.querySelector("#prefs .prefs-btn")).not.toBeNull();
    expect(document.getElementById("status")!.textContent).toBe("");
    expect(document.activeElement).toBe(root);
    deps.navigate("#/p/ABC123");
    expect(location.hash).toBe("#/p/ABC123");
  });

  it("donne le focus à la page sans la faire défiler", async () => {
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    await boot();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    focus.mockRestore();
  });

  it("dit qu'un lien est abîmé, au-dessus de l'accueil", async () => {
    await boot("#/q/ZZZZZZ/abc");
    expect(mounts.home).toHaveBeenCalledOnce();
    const alert = document.getElementById("main")!.querySelector("p.error")!;
    expect(alert.getAttribute("role")).toBe("alert");
    expect(alert.textContent).toBe("Ce lien est incomplet ou abîmé. Rescanne le QR code, ou saisis le code de la partie.");
    expect(document.getElementById("main")!.firstElementChild).toBe(alert);
  });

  it("applique le thème et l'affichage adapté enregistrés avant le premier rendu", async () => {
    localStorage.setItem("dq:theme", "dark");
    localStorage.setItem("dq:a11y", '{"largeText":true,"reduceMotion":true}');
    await boot();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(["data-large-text", "data-high-contrast", "data-reduce-motion"].map((name) => document.documentElement.hasAttribute(name))).toEqual([true, false, true]);
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    ["data-large-text", "data-high-contrast", "data-reduce-motion"].forEach((name) => document.documentElement.removeAttribute(name));
  });

  it("monte chaque page selon l'adresse", async () => {
    await boot("#/q/ABC123/q1abcd9z");
    expect(mounts.question.mock.calls[0].slice(1, 3)).toEqual(["ABC123", "q1abcd9z"]);
    vi.resetModules();
    await boot("#/p/ABC123");
    expect(mounts.game.mock.calls[0][1]).toBe("ABC123");
    vi.resetModules();
    await boot(`#/admin/ABC123/${TOKEN}`);
    expect(mounts.admin.mock.calls[0].slice(1, 3)).toEqual(["ABC123", TOKEN]);
    vi.resetModules();
    await boot(`#/print/ABC123/${TOKEN}`);
    expect(mounts.print.mock.calls[0].slice(1, 3)).toEqual(["ABC123", TOKEN]);
  });

  it("démonte la page précédente et monte la suivante quand l'adresse change", async () => {
    await boot();
    document.getElementById("status")!.textContent = "message";
    location.hash = "#/p/ABC123";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(mounts.stops.home).toHaveBeenCalledOnce();
    expect(mounts.game).toHaveBeenCalledOnce();
    expect(document.getElementById("status")!.textContent).toBe("");
  });

  it("fournit une connexion de jeu aux pages", async () => {
    await boot();
    const deps = mounts.home.mock.calls[0][1] as { connect: (code: string, hello: object) => object };
    vi.stubGlobal("WebSocket", class { addEventListener() {} });
    expect(deps.connect("ABC123", { type: "hello" })).toHaveProperty("connect");
    vi.unstubAllGlobals();
  });

  it("enregistre le service worker avec une mise à jour annoncée", async () => {
    await boot();
    expect(registerSW).toHaveBeenCalledOnce();
    expect(document.getElementById("offline-banner")).not.toBeNull();
  });
});
