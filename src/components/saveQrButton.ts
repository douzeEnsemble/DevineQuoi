import { announce, h } from "../lib/dom";
import { renderQrPng } from "../lib/qr";

// « Question 1 » de la partie ABC123 → qr-abc123-question-1.png
export function qrFileName(label: string): string {
  const slug = label
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `qr-${slug}.png`;
}

// Enregistre le QR code en image PNG (galerie du téléphone, dossier de téléchargements).
export function saveQrButton(url: string, label: string, className = "btn"): HTMLButtonElement {
  const button = h("button", { type: "button", class: className }, "Enregistrer en image");
  button.addEventListener("click", async () => {
    try {
      const link = h("a", { href: await renderQrPng(url), download: qrFileName(label) });
      document.body.append(link);
      link.click();
      link.remove();
      announce("QR code enregistré en image.");
    } catch {
      announce("Enregistrement impossible : fais plutôt une capture d'écran du QR code.");
    }
  });
  return button;
}
