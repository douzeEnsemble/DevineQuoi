import { getAccessibilityPreference, setAccessibilityPreference } from "../lib/accessibilityPreference";
import { h } from "../lib/dom";
import { cycleThemePreference, getThemePreference, themeLabel } from "../lib/theme";

// Réglages d'affichage en coin de page, à part de la navigation (A11Y-11) :
// thème Auto / Clair / Sombre, et réglages d'accessibilité (texte plus grand,
// contraste renforcé, animations réduites — voir style.css, [data-a11y]).
export function prefsGroup(): HTMLElement {
  const theme = h("button", { type: "button", class: "btn round", "aria-label": `Thème : ${themeLabel(getThemePreference())}. Changer` }, "◐");
  theme.addEventListener("click", () => {
    theme.setAttribute("aria-label", `Thème : ${themeLabel(cycleThemePreference())}. Changer`);
  });

  const a11y = h(
    "button",
    { type: "button", class: "btn round", "aria-pressed": String(getAccessibilityPreference()), "aria-label": "Affichage adapté : texte plus grand, contraste renforcé, animations réduites" },
    "Aa",
  );
  a11y.addEventListener("click", () => {
    const enabled = a11y.getAttribute("aria-pressed") !== "true";
    setAccessibilityPreference(enabled);
    a11y.setAttribute("aria-pressed", String(enabled));
  });

  return h("div", { class: "prefs", role: "group", "aria-label": "Réglages d'affichage" }, theme, a11y);
}

