import { getAccessibilityPreference, setAccessibilityPreference } from "../lib/accessibilityPreference";
import { h } from "../lib/dom";
import { getThemePreference, setThemePreference, themeLabel } from "../lib/theme";
import type { ThemePreference } from "../lib/theme";

// Réglages d'affichage en pied de page, à part de la navigation (A11Y-11) :
// thème Auto / Clair / Sombre, trois choix visibles, et réglages d'accessibilité
// (texte plus grand, contraste renforcé, animations réduites — voir style.css, [data-a11y]).
// En Auto, on dit ce que l'appareil impose : passer d'« Auto » à « Clair » sur un
// appareil clair ne change rien à l'écran, et le libellé doit alors l'expliquer.
const THEMES: ThemePreference[] = ["system", "light", "dark"];

function themeText(preference: ThemePreference): string {
  const label = themeLabel(preference);
  return label;
}

// En Auto, ce que l'appareil impose reste dit, en infobulle : le bouton garde la même largeur que les deux autres.
function themeTitle(preference: ThemePreference): string {
  return preference === "system" ? `Suit l'appareil (${window.matchMedia("(prefers-color-scheme: dark)").matches ? "sombre" : "clair"})` : "";
}

// L'état est dit en toutes lettres, comme pour le thème : une teinte ne suffit pas.
function a11yText(enabled: boolean): string {
  return `Affichage adapté : ${enabled ? "activé" : "désactivé"}`;
}

export function prefsGroup(): HTMLElement {
  const choices = THEMES.map((preference) => h("button", { type: "button", class: "btn", "aria-pressed": "false", title: themeTitle(preference) }, themeText(preference)));
  const showTheme = (current: ThemePreference) => choices.forEach((button, index) => button.setAttribute("aria-pressed", String(THEMES[index] === current)));
  choices.forEach((button, index) =>
    button.addEventListener("click", () => {
      setThemePreference(THEMES[index]);
      showTheme(THEMES[index]);
    }),
  );
  showTheme(getThemePreference());

  const a11y = h(
    "button",
    { type: "button", class: "btn", "aria-pressed": String(getAccessibilityPreference()), title: "Texte plus grand, contraste renforcé, animations réduites" },
    a11yText(getAccessibilityPreference()),
  );
  a11y.addEventListener("click", () => {
    const enabled = a11y.getAttribute("aria-pressed") !== "true";
    setAccessibilityPreference(enabled);
    a11y.setAttribute("aria-pressed", String(enabled));
    a11y.textContent = a11yText(enabled);
  });

  // Repliés : trois réglages qu'on touche une fois ne prennent pas la place d'un bouton d'action sur chaque écran.
  const panel = h("details", { class: "prefs-panel" }, h("summary", {}, "Affichage : thème et texte adapté"), h("div", { class: "prefs-body" }, h("div", { class: "theme-choice", role: "group", "aria-label": "Thème" }, ...choices), a11y));
  return h("div", { class: "prefs", role: "group", "aria-label": "Réglages d'affichage" }, panel);
}
