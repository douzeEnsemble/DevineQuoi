import { readJson, writeJson } from "./storage";

// Deux petites mémoires de l'appareil, par partie : les résultats déjà regardés
// (pour ne signaler que les nouveaux) et le lien d'organisateur déjà mis de côté
// (pour ne l'ouvrir d'office qu'à la première arrivée).
const SEEN_KEY = "dq:seen:";
const KEY_SAVED = "dq:key-saved:";

export function seenResults(code: string): string[] {
  const stored = readJson<unknown>(SEEN_KEY + code, []);
  return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
}

export function markResultSeen(code: string, questionId: string): void {
  const seen = seenResults(code);
  if (!seen.includes(questionId)) writeJson(SEEN_KEY + code, [...seen, questionId]);
}

export function ownerKeySaved(code: string): boolean {
  return readJson<unknown>(KEY_SAVED + code, false) === true;
}

export function markOwnerKeySaved(code: string): void {
  writeJson(KEY_SAVED + code, true);
}
