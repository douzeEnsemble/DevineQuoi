import type { HelloMessage } from "../../shared/types";
import type { GameConnection } from "../lib/connection";

export interface Deps {
  navigate: (hash: string) => void;
  connect: (code: string, hello: HelloMessage) => Pick<GameConnection, "connect" | "disconnect" | "send" | "onView" | "onError" | "onStatus" | "onGone" | "onUnconfirmed" | "onConfirmed">;
}

