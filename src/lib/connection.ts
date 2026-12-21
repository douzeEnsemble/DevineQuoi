import { GAME_GONE_CLOSE_CODE } from "../../shared/types";
import type { AdminView, ClientMessage, ErrorCode, HelloMessage, PlayerView, ServerMessage } from "../../shared/types";
import { gameTitle } from "./api";
import { expectationFor } from "./expectation";
import type { Expectation } from "./expectation";
import { wsUrl } from "./syncWorker";

type View = PlayerView | AdminView;

// Délai laissé à une vue pour porter ce qu'on a envoyé (l'état d'un autre
// appareil peut arriver avant le nôtre) avant de prévenir l'utilisateur.
export const CONFIRM_MS = 3000;

export interface Unconfirmed {
  key: string;
  label: string;
  // Renvoie le même message : la demande est de nouveau suivie.
  retry: () => void;
}

interface Pending {
  msg: ClientMessage;
  expectation: Expectation;
  alerted: boolean;
}

interface Queued {
  msg: ClientMessage;
  pending: Pending | undefined;
}

// Connexion WebSocket à une partie : se présente (hello) à chaque (re)connexion,
// se reconnecte seule, et garde les messages envoyés hors ligne pour les
// rejouer. Le client n'applique jamais rien localement : l'écran ne change que
// quand le serveur renvoie la vue.
export class GameConnection {
  private ws: WebSocket | null = null;
  private reconnectDelay = 1000;
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private closedByUser = false;
  private received = false;
  private queue: Queued[] = [];
  private lastView: View | null = null;
  private pending = new Map<string, Pending>();
  private unconfirmedListeners = new Set<(unconfirmed: Unconfirmed) => void>();
  private confirmedListeners = new Set<(key: string) => void>();
  private viewListeners = new Set<(view: View) => void>();
  private errorListeners = new Set<(error: ErrorCode) => void>();
  private statusListeners = new Set<(connected: boolean) => void>();
  private goneListeners = new Set<() => void>();

  constructor(
    private code: string,
    private hello: HelloMessage,
  ) {}

  connect(): void {
    const ws = new WebSocket(wsUrl(`/api/games/${encodeURIComponent(this.code)}/ws`));
    this.ws = ws;

    ws.addEventListener("open", () => {
      this.reconnectDelay = 1000;
      ws.send(JSON.stringify(this.hello));
      for (const listener of this.statusListeners) listener(true);
      for (const queued of this.queue.splice(0)) this.transmit(ws, queued);
    });

    ws.addEventListener("message", (event) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(event.data as string);
      } catch {
        return;
      }
      if (msg.type === "state") {
        this.received = true;
        this.lastView = msg.view;
        this.settleConfirmed(msg.view);
        for (const listener of this.viewListeners) listener(msg.view);
      } else {
        // Refusé : l'erreur dit déjà pourquoi, aucune alerte en plus.
        for (const key of [...this.pending.keys()]) this.settle(key);
        for (const listener of this.errorListeners) listener(msg.error);
      }
    });

    ws.addEventListener("close", (event) => void this.onClose(event.code));
    ws.addEventListener("error", () => ws.close());
  }

  // Une connexion refusée avant toute vue peut venir d'un code inconnu : on le
  // vérifie plutôt que de réessayer sans fin.
  private async onClose(code: number): Promise<void> {
    if (this.closedByUser) return;
    for (const listener of this.statusListeners) listener(false);
    // Le serveur dit lui-même qu'elle n'existe plus (suppression, fin de rétention) : inutile de vérifier ou de réessayer.
    const gone = code === GAME_GONE_CLOSE_CODE || (!this.received && (await gameTitle(this.code)) === null);
    if (this.closedByUser) return;
    if (gone) {
      for (const listener of this.goneListeners) listener();
      return;
    }
    this.reconnectTimer = setTimeout(() => this.connect(), this.reconnectDelay);
    this.reconnectDelay = Math.min(this.reconnectDelay * 1.7, 15000);
  }

  disconnect(): void {
    this.closedByUser = true;
    clearTimeout(this.reconnectTimer);
    for (const key of [...this.pending.keys()]) this.settle(key);
    this.ws?.close();
  }

  send(msg: ClientMessage): void {
    const expectation = expectationFor(msg, this.lastView);
    let pending: Pending | undefined;
    if (expectation !== null) {
      // Une demande plus récente remplace la précédente (et son alerte).
      this.settle(expectation.key);
      pending = { msg, expectation, alerted: false };
      this.pending.set(expectation.key, pending);
    }
    const queued = { msg, pending };
    if (this.ws?.readyState === WebSocket.OPEN) this.transmit(this.ws, queued);
    else this.queue.push(queued);
  }

  // Le délai de confirmation ne court qu'une fois le message réellement parti.
  private transmit(ws: WebSocket, queued: Queued): void {
    ws.send(JSON.stringify(queued.msg));
    const { pending } = queued;
    if (pending !== undefined) setTimeout(() => this.check(pending), CONFIRM_MS);
  }

  // Le délai n'est jamais annulé : une demande réglée, remplacée ou abandonnée n'est plus dans `pending`, et le contrôle s'arrête là.
  private check(pending: Pending): void {
    const { key, label } = pending.expectation;
    // La dernière vue peut porter la donnée sans qu'une nouvelle vue soit venue le dire.
    if (this.lastView !== null) this.settleConfirmed(this.lastView);
    if (this.pending.get(key) !== pending) return;
    pending.alerted = true;
    for (const listener of this.unconfirmedListeners) listener({ key, label, retry: () => this.send(pending.msg) });
  }

  private settleConfirmed(view: View): void {
    for (const [key, pending] of this.pending) if (pending.expectation.confirmed(view)) this.settle(key);
  }

  // Fin du suivi d'une demande ; si une alerte était affichée, elle tombe.
  private settle(key: string): void {
    const pending = this.pending.get(key);
    if (pending === undefined) return;
    this.pending.delete(key);
    if (pending.alerted) for (const listener of this.confirmedListeners) listener(key);
  }

  onView(listener: (view: View) => void): void {
    this.viewListeners.add(listener);
  }

  onError(listener: (error: ErrorCode) => void): void {
    this.errorListeners.add(listener);
  }

  onStatus(listener: (connected: boolean) => void): void {
    this.statusListeners.add(listener);
  }

  // Une demande acceptée mais absente de la vue, ou perdue : à signaler avec « Renvoyer ».
  onUnconfirmed(listener: (unconfirmed: Unconfirmed) => void): void {
    this.unconfirmedListeners.add(listener);
  }

  // L'alerte de cette clé n'a plus lieu d'être (la vue porte la donnée, ou la demande est remplacée).
  onConfirmed(listener: (key: string) => void): void {
    this.confirmedListeners.add(listener);
  }

  onGone(listener: () => void): void {
    this.goneListeners.add(listener);
  }
}
