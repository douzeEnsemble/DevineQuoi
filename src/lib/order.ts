import { readJson, writeJson } from "./storage";

// Ordre d'affichage des réponses d'une question à réponses mélangées : propre
// à l'appareil, tiré une fois puis retenu, pour qu'un rechargement ne
// rebatte pas les cartes sous le doigt du joueur. Le serveur ne le connaît pas :
// il ne manipule que les indices d'origine.
function isPermutation(value: unknown, length: number): value is number[] {
  return Array.isArray(value) && value.length === length && new Set(value).size === length && value.every((index) => Number.isInteger(index) && index >= 0 && index < length);
}

// Tirage sans biais : une clé aléatoire par indice, puis tri sur ces clés.
function shuffled(length: number): number[] {
  return Array.from({ length }, (_, index) => ({ index, key: Math.random() }))
    .sort((a, b) => a.key - b.key)
    .map((entry) => entry.index);
}

export function answerOrder(code: string, questionId: string, length: number): number[] {
  const key = `dq:order:${code}:${questionId}`;
  const stored = readJson<unknown>(key, null);
  if (isPermutation(stored, length)) return stored;
  const order = shuffled(length);
  writeJson(key, order);
  return order;
}
