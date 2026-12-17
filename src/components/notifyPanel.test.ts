// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { notificationsEnabled, setNotificationsEnabled } from "../lib/games";
import { notifyPanel } from "./notifyPanel";

beforeEach(() => {
  document.body.innerHTML = '<div id="status" role="status"></div>';
});
afterEach(() => localStorage.clear());

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("notifyPanel", () => {
  it("propose d'activer les notifications en précisant qu'elles sont propres à cette partie", () => {
    const panel = notifyPanel("ABC123", async () => "enabled");
    expect(panel.querySelector("button")!.textContent).toBe("Me prévenir des résultats");
    expect(panel.querySelector(".hint")!.textContent).toBe("Les notifications ne concernent que cette partie.");
  });

  it("confirme et se souvient quand c'est activé", async () => {
    const enable = vi.fn(async () => "enabled" as const);
    const panel = notifyPanel("ABC123", enable);
    const button = panel.querySelector("button")!;
    button.click();
    expect(button.disabled).toBe(true);
    await flush();
    expect(panel.querySelector("button")).toBeNull();
    expect(panel.textContent).toBe("Tu seras prévenu quand un résultat sera dévoilé.");
    expect(document.getElementById("status")!.textContent).toBe("C'est noté : tu seras prévenu quand un résultat sera dévoilé.");
    expect(notificationsEnabled("ABC123")).toBe(true);
    expect(enable).toHaveBeenCalledOnce();
  });

  it("explique l'échec, ne mémorise rien et permet de réessayer", async () => {
    const panel = notifyPanel("ABC123", async () => "denied");
    const button = panel.querySelector("button")!;
    button.click();
    await flush();
    expect(button.disabled).toBe(false);
    expect(panel.querySelector(".hint")!.textContent).toContain("refusées");
    expect(document.getElementById("status")!.textContent).toContain("refusées");
    expect(notificationsEnabled("ABC123")).toBe(false);
  });

  it("affiche directement l'état activé pour une partie déjà autorisée", () => {
    setNotificationsEnabled("ABC123");
    const panel = notifyPanel("ABC123", async () => "enabled");
    expect(panel.querySelector("button")).toBeNull();
    expect(panel.textContent).toBe("Tu seras prévenu quand un résultat sera dévoilé.");
  });
});

describe("structure", () => {
  it("a une structure exacte", () => {
    expect(notifyPanel("ABC123", async () => "enabled").outerHTML).toMatchInlineSnapshot(`"<div class="notify"><button type="button" class="btn">Me prévenir des résultats</button><p class="hint">Les notifications ne concernent que cette partie.</p></div>"`);
    setNotificationsEnabled("ABC123");
    expect(notifyPanel("ABC123", async () => "enabled").outerHTML).toMatchInlineSnapshot(`"<div class="notify"><p>Tu seras prévenu quand un résultat sera dévoilé.</p></div>"`);
  });
});
