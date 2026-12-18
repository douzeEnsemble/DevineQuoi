import { getAccessibilityPreference, setAccessibilityPreference } from "../lib/accessibilityPreference";
import { h } from "../lib/dom";
import { getThemePreference, setThemePreference, themeLabel } from "../lib/theme";
import type { ThemePreference } from "../lib/theme";
import type { AccessibilityPreference } from "../lib/accessibilityPreference";

// Réglages d'affichage, comme dans toute la famille douzeEnsemble : un bouton rond en haut
// à droite de chaque écran ouvre un seul dialogue : thème Auto / Clair / Sombre et trois réglages
// d'accessibilité indépendants (voir style.css, [data-large-text], [data-high-contrast], [data-reduce-motion]).
// Chaque choix s'applique tout de suite et se garde sur l'appareil.
const THEMES: ThemePreference[] = ["system", "light", "dark"];
const OPTIONS: { key: keyof AccessibilityPreference; label: string }[] = [
  { key: "largeText", label: "Texte plus grand" },
  { key: "highContrast", label: "Contraste élevé" },
  { key: "reduceMotion", label: "Réduire les animations" },
];
const FOCUSABLE = "button, input";

const TITLE = "Apparence et accessibilité";

// En Auto, ce que l'appareil impose reste dit, en infobulle : le segment garde la même largeur que les deux autres.
function themeTitle(preference: ThemePreference): string {
  return preference === "system" ? `Suit l'appareil (${window.matchMedia("(prefers-color-scheme: dark)").matches ? "sombre" : "clair"})` : "";
}

export function prefsButton(): HTMLButtonElement {
  const button = h("button", { type: "button", class: "prefs-btn", "aria-label": TITLE, "aria-haspopup": "dialog", title: TITLE }, h("span", { class: "prefs-icon", "aria-hidden": "true" }));
  button.addEventListener("click", () => openPrefs(button));
  return button;
}

export function openPrefs(opener: HTMLElement): void {
  const segments = THEMES.map((preference) => {
    const input = h("input", { type: "radio", name: "theme", value: preference });
    input.checked = preference === getThemePreference();
    input.addEventListener("change", () => setThemePreference(preference));
    return h("label", { class: "theme-segment", title: themeTitle(preference) }, input, h("span", {}, themeLabel(preference)));
  });
  const options = OPTIONS.map(({ key, label }) => {
    const input = h("input", { type: "checkbox" });
    input.checked = getAccessibilityPreference()[key];
    input.addEventListener("change", () => setAccessibilityPreference({ ...getAccessibilityPreference(), [key]: input.checked }));
    return h("li", {}, h("label", { class: "prefs-option" }, input, h("strong", {}, label)));
  });

  const close = h("button", { type: "button", class: "prefs-close", "aria-label": "Fermer" }, h("span", { "aria-hidden": "true" }, "×"));
  const dialog = h(
    "div",
    { class: "prefs-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "prefs-title", tabindex: "-1" },
    close,
    h("h2", { id: "prefs-title" }, TITLE),
    h("fieldset", { class: "theme-segments" }, h("legend", { class: "sr-only" }, "Thème"), ...segments),
    h("ul", { class: "prefs-options" }, ...options),
  );
  const overlay = h("div", { class: "prefs-overlay" }, dialog);

  function shut(): void {
    overlay.remove();
    document.removeEventListener("keydown", onKey);
    opener.focus();
  }
  function onKey(event: KeyboardEvent): void {
    if (event.key === "Escape") return shut();
    if (event.key !== "Tab") return;
    // Le focus reste dans le dialogue : Tab depuis le dernier champ revient au premier, et inversement.
    const fields = dialog.querySelectorAll<HTMLElement>(FOCUSABLE);
    const first = fields[0];
    const last = fields[fields.length - 1];
    const edge = event.shiftKey ? first : last;
    if (document.activeElement === edge || document.activeElement === dialog) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }
  document.addEventListener("keydown", onKey);
  close.addEventListener("click", shut);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) shut();
  });

  document.body.append(overlay);
  dialog.focus();
}
