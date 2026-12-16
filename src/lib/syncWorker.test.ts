import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("syncWorker", () => {
  it("vise wrangler dev en local quand la variable est absente ou vide", async () => {
    vi.stubEnv("VITE_SYNC_WORKER_URL", "");
    const { apiUrl, wsUrl } = await import("./syncWorker");
    expect(apiUrl("/api/games")).toBe("http://127.0.0.1:8787/api/games");
    expect(wsUrl("/api/games/ABC/ws")).toBe("ws://127.0.0.1:8787/api/games/ABC/ws");
  });

  it("utilise l'URL du Worker, sans barre finale", async () => {
    vi.stubEnv("VITE_SYNC_WORKER_URL", "https://devinequoi.exemple.workers.dev/");
    const { apiUrl, wsUrl } = await import("./syncWorker");
    expect(apiUrl("/api/games")).toBe("https://devinequoi.exemple.workers.dev/api/games");
    expect(wsUrl("/api/games/ABC/ws")).toBe("wss://devinequoi.exemple.workers.dev/api/games/ABC/ws");
  });

  it("garde une URL sans barre finale telle quelle", async () => {
    vi.stubEnv("VITE_SYNC_WORKER_URL", "https://w.test");
    const { apiUrl } = await import("./syncWorker");
    expect(apiUrl("/x")).toBe("https://w.test/x");
  });
});
