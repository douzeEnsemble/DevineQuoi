import { h } from "../lib/dom";
import { copyButton, shareButton } from "./linkActions";
import { qrBlock } from "./qrBlock";
import { saveQrButton } from "./saveQrButton";

const FOCUSABLE = "button";

// Le QR code d'un lien, en bouton : un clic l'ouvre en grand, avec le lien à copier ou à partager.
// Utile pour le montrer à un écran ou le faire scanner de loin.
export function qrButton(url: string, label: string): HTMLButtonElement {
  const button = h("button", { type: "button", class: "qr-button", "aria-haspopup": "dialog", "aria-label": `Agrandir le QR code : ${label}` }, qrBlock(url, `QR code : ${label}`));
  button.addEventListener("click", () => openLinkDialog(button, url, label));
  return button;
}

export function openLinkDialog(opener: HTMLElement, url: string, label: string): void {
  const close = h("button", { type: "button", class: "prefs-close", "aria-label": "Fermer" }, h("span", { "aria-hidden": "true" }, "×"));
  const dialog = h(
    "div",
    { class: "prefs-dialog link-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "link-dialog-title", tabindex: "-1" },
    close,
    h("h2", { id: "link-dialog-title" }, label),
    qrBlock(url, `QR code : ${label}`),
    h("p", {}, h("code", {}, url)),
    h("p", { class: "actions" }, copyButton("Copier le lien", url), shareButton(label, url), saveQrButton(url, label)),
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
    // Le focus reste dans le dialogue : Tab depuis le dernier bouton revient au premier, et inversement.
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
