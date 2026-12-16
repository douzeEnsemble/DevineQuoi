// Lecture/écriture JSON dans localStorage, sans jamais lever : un stockage
// indisponible (navigation privée) donne la valeur de repli, et l'écriture
// est simplement perdue au rechargement.
export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // stockage indisponible : la valeur ne persistera pas
  }
}
