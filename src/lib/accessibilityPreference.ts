// Même schéma que theme.ts : préférence persistée en localStorage, appliquée via des
// attributs sur <html> pour que le CSS seul décide de ce qui change. Trois réglages
// indépendants, comme dans toute la famille douzeEnsemble : texte plus grand,
// contraste élevé, animations réduites (voir style.css, [data-large-text],
// [data-high-contrast], [data-reduce-motion]).
export interface AccessibilityPreference {
  largeText: boolean;
  highContrast: boolean;
  reduceMotion: boolean;
}

const KEY = "dq:a11y";

// L'ancien « Affichage adapté » (« true », d'avant les trois réglages) les activait tous les trois : on le lit ainsi.
// Rien de stocké ou valeur illisible : tout est désactivé.
export function getAccessibilityPreference(): AccessibilityPreference {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === "true") return { largeText: true, highContrast: true, reduceMotion: true };
    // Rien de stocké : JSON.parse(null) vaut null, dont la lecture d'une propriété lève, et le catch donne les valeurs par défaut.
    const parsed = JSON.parse(raw as string);
    return { largeText: parsed.largeText === true, highContrast: parsed.highContrast === true, reduceMotion: parsed.reduceMotion === true };
  } catch {
    return { largeText: false, highContrast: false, reduceMotion: false };
  }
}

export function applyAccessibilityPreference(pref: AccessibilityPreference): void {
  const root = document.documentElement;
  root.toggleAttribute("data-large-text", pref.largeText);
  root.toggleAttribute("data-high-contrast", pref.highContrast);
  root.toggleAttribute("data-reduce-motion", pref.reduceMotion);
}

export function setAccessibilityPreference(pref: AccessibilityPreference): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(pref));
  } catch {
    // stockage indisponible, la préférence ne persistera pas au rechargement
  }
  applyAccessibilityPreference(pref);
}
