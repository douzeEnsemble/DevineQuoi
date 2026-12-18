import { readJson, writeJson } from "./storage";

// Mémoire de l'appareil : parties qu'on organise (avec le jeton, seule trace
// de la main sur la partie) et parties où l'on a joué.
export interface OwnedGame {
  code: string;
  token: string;
  title: string;
}

export interface PlayedGame {
  code: string;
  title: string;
}

const OWNED_KEY = "dq:owned";
const PLAYED_KEY = "dq:played";
const MAX_REMEMBERED = 20;

function valid<T extends { code: string; title: string }>(stored: unknown, extra: (item: Record<string, unknown>) => boolean): T[] {
  if (!Array.isArray(stored)) return [];
  return stored.filter((item) => typeof item?.code === "string" && typeof item.title === "string" && extra(item));
}

export function ownedGames(): OwnedGame[] {
  return valid<OwnedGame>(readJson<unknown>(OWNED_KEY, null), (item) => typeof item.token === "string");
}

export function playedGames(): PlayedGame[] {
  return valid<PlayedGame>(readJson<unknown>(PLAYED_KEY, null), () => true);
}

// La plus récente en premier ; une partie déjà connue est remontée, pas dupliquée.
export function rememberOwned(game: OwnedGame): void {
  writeJson(OWNED_KEY, [game, ...ownedGames().filter((known) => known.code !== game.code)].slice(0, MAX_REMEMBERED));
}

// Une partie supprimée n'a plus à figurer parmi celles qu'on organise.
export function forgetOwned(code: string): void {
  writeJson(OWNED_KEY, ownedGames().filter((known) => known.code !== code));
}

export function rememberPlayed(game: PlayedGame): void {
  writeJson(PLAYED_KEY, [{ code: game.code, title: game.title }, ...playedGames().filter((known) => known.code !== game.code)].slice(0, MAX_REMEMBERED));
}

export function notificationsEnabled(code: string): boolean {
  return readJson<string[] | null>("dq:push", null)?.includes(code) === true;
}

export function setNotificationsEnabled(code: string): void {
  const known = readJson<string[]>("dq:push", []);
  if (!known.includes(code)) writeJson("dq:push", [...known, code]);
}
