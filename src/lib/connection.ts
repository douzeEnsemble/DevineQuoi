import { GAME_GONE_CLOSE_CODE } from "../../shared/types";
import type { AdminView, ClientMessage, ErrorCode, HelloMessage, PlayerView, ServerMessage } from "../../shared/types";
import { gameTitle } from "./api";
import { wsUrl } from "./syncWorker";

type View = PlayerView | AdminView;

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
  private queue: ClientMessage[] = [];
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
      for (const msg of this.queue.splice(0)) ws.send(JSON.stringify(msg));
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
        for (const listener of this.viewListeners) listener(msg.view);
      } else {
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
    this.ws?.close();
  }

  send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
    else this.queue.push(msg);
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

  onGone(listener: () => void): void {
    this.goneListeners.add(listener);
  }
}
