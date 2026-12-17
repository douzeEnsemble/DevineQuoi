import type { QuestionInput } from "../../shared/types";
import { apiUrl } from "./syncWorker";

export interface CreatedGame {
  code: string;
  adminToken: string;
}

export type CreateResult = { ok: true; game: CreatedGame } | { ok: false; error: "invalid" | "rate_limited" | "network" };

// Une partie copiée d'une autre : ses questions (avec de nouveaux identifiants) et sa navigation.
export interface GameCopy {
  questions: QuestionInput[];
  navigation: boolean;
}

export async function createGame(title: string, copy?: GameCopy): Promise<CreateResult> {
  let response: Response;
  try {
    response = await fetch(apiUrl("/api/games"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, ...copy }),
    });
  } catch {
    return { ok: false, error: "network" };
  }
  if (response.ok) return { ok: true, game: (await response.json()) as CreatedGame };
  return { ok: false, error: response.status === 429 ? "rate_limited" : "invalid" };
}

// La partie existe-t-elle ? Rend son titre, ou null.
export async function gameTitle(code: string): Promise<string | null> {
  try {
    const response = await fetch(apiUrl(`/api/games/${encodeURIComponent(code)}`));
    return response.ok ? ((await response.json()) as { title: string }).title : null;
  } catch {
    return null;
  }
}

export async function vapidKey(): Promise<string | null> {
  try {
    const response = await fetch(apiUrl("/api/vapid-key"));
    return response.ok ? ((await response.json()) as { key: string }).key : null;
  } catch {
    return null;
  }
}

export async function registerPush(code: string, playerId: string, endpoint: string): Promise<boolean> {
  try {
    const response = await fetch(apiUrl(`/api/games/${encodeURIComponent(code)}/push`), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ playerId, endpoint }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

