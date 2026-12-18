import { announce, h } from "../lib/dom";

export const COPIED_MS = 2000;

// Le bouton le dit lui-même (« Copié ✓ ») : l'annonce vocale seule ne se voit pas.
export function copyButton(label: string, text: string, onCopied?: () => void): HTMLButtonElement {
  const button = h("button", { type: "button", class: "btn" }, label);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text);
      announce("Lien copié.");
      onCopied?.();
      button.textContent = "Copié ✓";
      setTimeout(() => {
        button.textContent = label;
      }, COPIED_MS);
    } catch {
      announce("Copie impossible : sélectionne le lien et copie-le à la main.");
    }
  });
  return button;
}

// Feuille de partage du téléphone (mail, notes, messages), là où elle existe.
export function shareButton(title: string, url: string, onShared?: () => void): HTMLButtonElement | null {
  if (typeof navigator.share !== "function") return null;
  const button = h("button", { type: "button", class: "btn" }, "Partager");
  button.addEventListener("click", () => {
    onShared?.();
    // Fermer la feuille sans choisir rejette la promesse : ce n'est pas une erreur.
    navigator.share({ title, url }).catch(() => {});
  });
  return button;
}
