import { vi } from "vitest";
import type { AdminView, ClientMessage, ErrorCode, PlayerView } from "../../shared/types";
import type { Unconfirmed } from "../lib/connection";

// Connexion factice pour les tests de vues : on déclenche à la main les vues,
// erreurs et changements d'état que le serveur enverrait.
export function fakeConnection() {
  let view: (v: PlayerView | AdminView) => void = () => {};
  let error: (e: ErrorCode) => void = () => {};
  let status: (c: boolean) => void = () => {};
  let gone: () => void = () => {};
  let unconfirmed: (u: Unconfirmed) => void = () => {};
  let confirmed: (key: string) => void = () => {};
  return {
    connect: vi.fn(),
    disconnect: vi.fn(),
    send: vi.fn<(msg: ClientMessage) => void>(),
    onView: (listener: (v: PlayerView | AdminView) => void) => (view = listener),
    onError: (listener: (e: ErrorCode) => void) => (error = listener),
    onStatus: (listener: (c: boolean) => void) => (status = listener),
    onGone: (listener: () => void) => (gone = listener),
    onUnconfirmed: (listener: (u: Unconfirmed) => void) => (unconfirmed = listener),
    onConfirmed: (listener: (key: string) => void) => (confirmed = listener),
    emitView: (v: PlayerView | AdminView) => view(v),
    emitError: (e: ErrorCode) => error(e),
    emitStatus: (c: boolean) => status(c),
    emitGone: () => gone(),
    emitUnconfirmed: (u: Unconfirmed) => unconfirmed(u),
    emitConfirmed: (key: string) => confirmed(key),
  };
}

export type FakeConnection = ReturnType<typeof fakeConnection>;
