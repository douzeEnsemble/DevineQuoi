// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COPIED_MS, copyButton, shareButton } from "./linkActions";

const status = () => document.getElementById("status")!;
const clipboard = (writeText: unknown) => Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
const share = (value: unknown) => Object.defineProperty(navigator, "share", { value, configurable: true });

beforeEach(() => {
  document.body.innerHTML = '<div id="status" role="status"></div>';
});
afterEach(() => {
  vi.useRealTimers();
  share(undefined);
});

describe("copyButton", () => {
  it("copie le texte, l'annonce, appelle le rappel et dit « Copié ✓ » un instant", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    clipboard(writeText);
    const onCopied = vi.fn();
    const button = copyButton("Copier le lien", "https://x.test/#/p/ABC123", onCopied);
    expect(button.outerHTML).toBe('<button type="button" class="btn">Copier le lien</button>');
    button.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(writeText).toHaveBeenCalledExactlyOnceWith("https://x.test/#/p/ABC123");
    expect(status().textContent).toBe("Lien copié.");
    expect(onCopied).toHaveBeenCalledOnce();
    expect(button.textContent).toBe("Copié ✓");
    await vi.advanceTimersByTimeAsync(COPIED_MS - 1);
    expect(button.textContent).toBe("Copié ✓");
    await vi.advanceTimersByTimeAsync(1);
    expect(button.textContent).toBe("Copier le lien");
  });

  it("fonctionne sans rappel", async () => {
    clipboard(vi.fn().mockResolvedValue(undefined));
    const button = copyButton("Copier", "x");
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(button.textContent).toBe("Copié ✓");
  });

  it("explique l'échec sans toucher au bouton ni appeler le rappel", async () => {
    clipboard(vi.fn().mockRejectedValue(new Error("refusé")));
    const onCopied = vi.fn();
    const button = copyButton("Copier le lien", "x", onCopied);
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(status().textContent).toBe("Copie impossible : sélectionne le lien et copie-le à la main.");
    expect(button.textContent).toBe("Copier le lien");
    expect(onCopied).not.toHaveBeenCalled();
  });
});

describe("shareButton", () => {
  it("n'existe pas quand le navigateur ne sait pas partager", () => {
    share(undefined);
    expect(shareButton("Titre", "https://x.test")).toBeNull();
  });

  it("ouvre la feuille de partage et prévient, même si on la ferme sans choisir", async () => {
    const navigatorShare = vi.fn().mockRejectedValue(new Error("annulé"));
    share(navigatorShare);
    const onShared = vi.fn();
    const button = shareButton("Titre", "https://x.test", onShared)!;
    expect(button.outerHTML).toBe('<button type="button" class="btn">Partager</button>');
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onShared).toHaveBeenCalledOnce();
    expect(navigatorShare).toHaveBeenCalledExactlyOnceWith({ title: "Titre", url: "https://x.test" });
  });

  it("fonctionne sans rappel", () => {
    const navigatorShare = vi.fn().mockResolvedValue(undefined);
    share(navigatorShare);
    shareButton("Titre", "https://x.test")!.click();
    expect(navigatorShare).toHaveBeenCalledOnce();
  });
});
