// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAME_GONE_CLOSE_CODE } from "../../shared/types";
import { gameTitle } from "./api";
import { GameConnection } from "./connection";

vi.mock("./api", () => ({ gameTitle: vi.fn() }));

class FakeSocket {
  static OPEN = 1;
  static instances: FakeSocket[] = [];
  readyState = 0;
  sent: string[] = [];
  closed = false;
  private listeners: Record<string, ((event: unknown) => void)[]> = {};
  constructor(public url: string) {
    FakeSocket.instances.push(this);
  }
  addEventListener(type: string, listener: (event: unknown) => void) {
    (this.listeners[type] ??= []).push(listener);
  }
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.closed = true;
  }
  emit(type: string, event: unknown = {}) {
    for (const listener of this.listeners[type] ?? []) listener(event);
  }
  open() {
    this.readyState = 1;
    this.emit("open");
  }
}

const HELLO = { type: "hello", playerId: "p1" } as const;
const last = () => FakeSocket.instances[FakeSocket.instances.length - 1];
const view = { code: "ABC123", title: "T" };
const message = (data: unknown) => ({ data: typeof data === "string" ? data : JSON.stringify(data) });

beforeEach(() => {
  FakeSocket.instances = [];
  vi.stubGlobal("WebSocket", FakeSocket);
  vi.mocked(gameTitle).mockReset();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function connected() {
  const connection = new GameConnection("ABC123", HELLO);
  connection.connect();
  last().open();
  return connection;
}

describe("connexion", () => {
  it("ouvre le WebSocket de la partie, puis se présente", () => {
    const connection = new GameConnection("ABC123", HELLO);
    const status = vi.fn();
    connection.onStatus(status);
    connection.connect();
    expect(last().url).toBe("ws://127.0.0.1:8787/api/games/ABC123/ws");
    expect(last().sent).toEqual([]);
    last().open();
    expect(last().sent).toEqual([JSON.stringify(HELLO)]);
    expect(status).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("rejoue après le hello les messages envoyés avant l'ouverture", () => {
    const connection = new GameConnection("ABC123", HELLO);
    connection.send({ type: "start" });
    connection.connect();
    connection.send({ type: "revealAll" });
    expect(last().sent).toEqual([]);
    last().open();
    expect(last().sent).toEqual([JSON.stringify(HELLO), '{"type":"start"}', '{"type":"revealAll"}']);
    connection.send({ type: "openLeaderboard" });
    expect(last().sent).toHaveLength(4);
    expect(last().sent[3]).toBe('{"type":"openLeaderboard"}');
  });

  it("donne les vues et les erreurs aux écouteurs, et ignore le JSON invalide", () => {
    const connection = new GameConnection("ABC123", HELLO);
    const onView = vi.fn();
    const onError = vi.fn();
    connection.onView(onView);
    connection.onError(onError);
    connection.connect();
    last().emit("message", message({ type: "state", view }));
    last().emit("message", message({ type: "error", error: "closed" }));
    last().emit("message", message("{pas du json"));
    expect(onView).toHaveBeenCalledExactlyOnceWith(view);
    expect(onError).toHaveBeenCalledExactlyOnceWith("closed");
  });

  it("ferme la connexion sur erreur", () => {
    new GameConnection("ABC123", HELLO).connect();
    last().emit("error");
    expect(last().closed).toBe(true);
  });
});

describe("reconnexion", () => {
  it("se reconnecte après une coupure, avec un délai qui grandit puis retombe", async () => {
    const connection = new GameConnection("ABC123", HELLO);
    const status = vi.fn();
    connection.onStatus(status);
    connection.connect();
    last().open();
    last().emit("message", message({ type: "state", view }));
    status.mockClear();

    last().emit("close");
    await vi.advanceTimersByTimeAsync(0);
    expect(status).toHaveBeenCalledExactlyOnceWith(false);
    expect(FakeSocket.instances).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(999);
    expect(FakeSocket.instances).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(FakeSocket.instances).toHaveLength(2);

    last().emit("close");
    await vi.advanceTimersByTimeAsync(1699);
    expect(FakeSocket.instances).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(FakeSocket.instances).toHaveLength(3);

    last().open();
    last().emit("close");
    await vi.advanceTimersByTimeAsync(1000);
    expect(FakeSocket.instances).toHaveLength(4);
  });

  it("plafonne le délai à 15 secondes", async () => {
    const connection = new GameConnection("ABC123", HELLO);
    connection.connect();
    last().emit("message", message({ type: "state", view }));
    for (let i = 0; i < 12; i++) {
      last().emit("close");
      await vi.advanceTimersByTimeAsync(15000);
    }
    const count = FakeSocket.instances.length;
    last().emit("close");
    await vi.advanceTimersByTimeAsync(14999);
    expect(FakeSocket.instances).toHaveLength(count);
    await vi.advanceTimersByTimeAsync(1);
    expect(FakeSocket.instances).toHaveLength(count + 1);
  });

  it("ne se reconnecte plus après disconnect", async () => {
    const connection = connected();
    const status = vi.fn();
    connection.onStatus(status);
    connection.disconnect();
    expect(last().closed).toBe(true);
    last().emit("close");
    await vi.advanceTimersByTimeAsync(20000);
    expect(FakeSocket.instances).toHaveLength(1);
    expect(status).not.toHaveBeenCalled();
  });

  it("annule une reconnexion déjà programmée", async () => {
    const connection = new GameConnection("ABC123", HELLO);
    connection.connect();
    last().emit("message", message({ type: "state", view }));
    last().emit("close");
    await vi.advanceTimersByTimeAsync(0);
    connection.disconnect();
    await vi.advanceTimersByTimeAsync(20000);
    expect(FakeSocket.instances).toHaveLength(1);
  });

  it("disconnect avant toute connexion ne plante pas", () => {
    expect(() => new GameConnection("ABC123", HELLO).disconnect()).not.toThrow();
  });
});

describe("partie introuvable", () => {
  it("prévient quand la connexion échoue avant toute vue et que la partie n'existe pas", async () => {
    vi.mocked(gameTitle).mockResolvedValue(null);
    const connection = new GameConnection("ABC123", HELLO);
    const gone = vi.fn();
    connection.onGone(gone);
    connection.connect();
    last().emit("close");
    await vi.advanceTimersByTimeAsync(20000);
    expect(gameTitle).toHaveBeenCalledWith("ABC123");
    expect(gone).toHaveBeenCalledOnce();
    expect(FakeSocket.instances).toHaveLength(1);
  });

  it("ne vérifie ni ne réessaie quand le serveur ferme la connexion parce que la partie est supprimée", async () => {
    vi.mocked(gameTitle).mockClear();
    const connection = new GameConnection("ABC123", HELLO);
    const gone = vi.fn();
    const status = vi.fn();
    connection.onGone(gone);
    connection.onStatus(status);
    connection.connect();
    last().open();
    last().emit("message", message({ type: "state", view: { title: "Rallye" } }));
    last().emit("close", { code: GAME_GONE_CLOSE_CODE });
    await vi.advanceTimersByTimeAsync(20000);
    expect(gone).toHaveBeenCalledOnce();
    expect(status).toHaveBeenLastCalledWith(false);
    expect(gameTitle).not.toHaveBeenCalled();
    expect(FakeSocket.instances).toHaveLength(1);
  });

  it("réessaie quand la partie existe", async () => {
    vi.mocked(gameTitle).mockResolvedValue("Rallye");
    const connection = new GameConnection("ABC123", HELLO);
    const gone = vi.fn();
    connection.onGone(gone);
    connection.connect();
    last().emit("close");
    await vi.advanceTimersByTimeAsync(1000);
    expect(gone).not.toHaveBeenCalled();
    expect(FakeSocket.instances).toHaveLength(2);
  });

  it("ne revérifie pas une partie déjà vue", async () => {
    const connection = new GameConnection("ABC123", HELLO);
    connection.connect();
    last().emit("message", message({ type: "state", view }));
    last().emit("close");
    await vi.advanceTimersByTimeAsync(1000);
    expect(gameTitle).not.toHaveBeenCalled();
  });

  it("ne dit rien si l'utilisateur a quitté pendant la vérification", async () => {
    let answer: (title: string | null) => void = () => {};
    vi.mocked(gameTitle).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const connection = new GameConnection("ABC123", HELLO);
    const gone = vi.fn();
    connection.onGone(gone);
    connection.connect();
    last().emit("close");
    connection.disconnect();
    answer(null);
    await vi.advanceTimersByTimeAsync(20000);
    expect(gone).not.toHaveBeenCalled();
    expect(FakeSocket.instances).toHaveLength(1);
  });
});
