// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openLinkDialog, qrButton } from "./linkDialog";

const URL_ = "https://devinequoi.test/#/q/ABC123/q1abcd9z";
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const buttons = () => Array.from(document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'));

beforeEach(() => {
  document.body.innerHTML = '<div id="status" role="status"></div>';
  Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
});
afterEach(() => vi.restoreAllMocks());

describe("qrButton", () => {
  it("montre le QR code dans un bouton qui annonce un dialogue", () => {
    const button = qrButton(URL_, "Lien et QR code de la question");
    expect(button.outerHTML).toBe(
      '<button type="button" class="qr-button" aria-haspopup="dialog" aria-label="Agrandir le QR code : Lien et QR code de la question"><div class="qr" role="img" aria-label="QR code : Lien et QR code de la question"></div></button>',
    );
  });

  it("ouvre le dialogue au clic", () => {
    const button = qrButton(URL_, "Question 1");
    document.body.append(button);
    button.click();
    expect(dialog()).not.toBeNull();
  });
});

describe("openLinkDialog", () => {
  const open = () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    openLinkDialog(opener, URL_, "Question 1");
    return opener;
  };

  it("affiche un grand QR code, le lien, et de quoi le copier", () => {
    open();
    const box = dialog()!;
    expect(box.getAttribute("aria-modal")).toBe("true");
    expect(box.getAttribute("aria-labelledby")).toBe("link-dialog-title");
    expect(document.getElementById("link-dialog-title")!.textContent).toBe("Question 1");
    expect(box.querySelector(".qr")!.getAttribute("aria-label")).toBe("QR code : Question 1");
    expect(box.querySelector("code")!.textContent).toBe(URL_);
    expect(buttons().map((b) => b.textContent)).toEqual(["×", "Copier le lien", "Enregistrer en image"]);
    expect(document.activeElement).toBe(box);
  });

  it("a une structure exacte", () => {
    open();
    expect(document.body.innerHTML).toMatchInlineSnapshot(`"<div id="status" role="status"></div><button></button><div class="prefs-overlay"><div class="prefs-dialog link-dialog" role="dialog" aria-modal="true" aria-labelledby="link-dialog-title" tabindex="-1"><button type="button" class="prefs-close" aria-label="Fermer"><span aria-hidden="true">×</span></button><h2 id="link-dialog-title">Question 1</h2><div class="qr" role="img" aria-label="QR code : Question 1"></div><p><code>https://devinequoi.test/#/q/ABC123/q1abcd9z</code></p><p class="actions"><button type="button" class="btn">Copier le lien</button><button type="button" class="btn">Enregistrer en image</button></p></div></div>"`);
  });

  it("copie le lien", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    open();
    buttons()[1].click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(writeText).toHaveBeenCalledExactlyOnceWith(URL_);
  });

  it("propose la feuille de partage du téléphone quand elle existe", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    open();
    expect(buttons().map((b) => b.textContent)).toEqual(["×", "Copier le lien", "Partager", "Enregistrer en image"]);
    buttons()[2].click();
    expect(share).toHaveBeenCalledExactlyOnceWith({ title: "Question 1", url: URL_ });
  });

  it("se ferme par le bouton ×, rend le focus au QR code et libère le clavier", () => {
    const opener = open();
    buttons()[0].click();
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(opener);
    // Plus d'écouteur : Échap ne rend plus le focus au QR code.
    const other = document.createElement("button");
    document.body.append(other);
    other.focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(document.activeElement).toBe(other);
  });

  it("se ferme avec Échap", () => {
    const opener = open();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("se ferme en cliquant à côté, mais pas dans le dialogue", () => {
    open();
    dialog()!.click();
    expect(dialog()).not.toBeNull();
    dialog()!.parentElement!.click();
    expect(dialog()).toBeNull();
  });

  it("garde le focus dans le dialogue avec Tab et Maj+Tab, et ignore les autres touches", () => {
    open();
    const [close, copy, save] = buttons();
    const press = (init: KeyboardEventInit) => {
      const event = new KeyboardEvent("keydown", { cancelable: true, ...init });
      document.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(press({ key: "a" })).toBe(false);
    // Depuis le dialogue lui-même.
    expect(press({ key: "Tab" })).toBe(true);
    expect(document.activeElement).toBe(close);
    expect(press({ key: "Tab", shiftKey: true })).toBe(true);
    expect(document.activeElement).toBe(save);
    // Depuis le milieu : le navigateur fait son travail.
    close.focus();
    expect(press({ key: "Tab" })).toBe(false);
    copy.focus();
    expect(press({ key: "Tab", shiftKey: true })).toBe(false);
    expect(press({ key: "Tab" })).toBe(false);
    save.focus();
    expect(press({ key: "Tab" })).toBe(true);
    expect(document.activeElement).toBe(close);
  });
});
