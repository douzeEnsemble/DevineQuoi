// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { confirmButton } from "./confirmButton";

beforeEach(() => {
  document.body.innerHTML = '<div id="status" role="status"></div>';
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("confirmButton, détails", () => {
  it("sans sujet : jamais d'aria-label, même après réarmement ; le délai est posé sur le bouton", () => {
    const button = confirmButton("Exclure", "Sûr ?", () => {});
    button.click();
    expect(button.style.getPropertyValue("--delay")).toBe("4000ms");
    vi.advanceTimersByTime(4000);
    expect(button.hasAttribute("aria-label")).toBe(false);
  });

  it("une fois l'action faite, efface l'invitation, mais pas un autre message", () => {
    const button = confirmButton("Exclure", "Sûr ?", () => {});
    button.click();
    button.click();
    expect(document.getElementById("status")!.textContent).toBe("");
    expect(document.getElementById("status")!.classList.contains("quiet")).toBe(true);
    document.getElementById("status")!.textContent = "Autre";
    button.click();
    document.getElementById("status")!.textContent = "Autre";
    button.click();
    expect(document.getElementById("status")!.textContent).toBe("Autre");
  });

  it("fonctionne sans zone de statut", () => {
    const button = confirmButton("Exclure", "Sûr ?", () => {});
    button.click();
    document.getElementById("status")!.remove();
    expect(() => button.click()).not.toThrow();
  });
});

describe("confirmButton", () => {
  it("a le libellé et la classe demandés", () => {
    expect(confirmButton("Exclure", "Sûr ?", () => {}).outerHTML).toBe('<button type="button" class="btn">Exclure</button>');
    expect(confirmButton("Exclure", "Sûr ?", () => {}, "btn danger").className).toBe("btn danger");
  });

  it("demande confirmation au premier clic, agit au second", () => {
    const onConfirm = vi.fn();
    const button = confirmButton("Exclure", "Sûr ?", onConfirm);
    button.click();
    expect(button.textContent).toBe("Sûr ?");
    expect(onConfirm).not.toHaveBeenCalled();
    button.click();
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(button.textContent).toBe("Exclure");
  });

  it("redemande confirmation après le délai", () => {
    const onConfirm = vi.fn();
    const button = confirmButton("Exclure", "Sûr ?", onConfirm);
    button.click();
    vi.advanceTimersByTime(3999);
    expect(button.textContent).toBe("Sûr ?");
    vi.advanceTimersByTime(1);
    expect(button.textContent).toBe("Exclure");
    button.click();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(button.textContent).toBe("Sûr ?");
  });

  it("peut être confirmé plusieurs fois de suite", () => {
    const onConfirm = vi.fn();
    const button = confirmButton("Exclure", "Sûr ?", onConfirm);
    button.click();
    button.click();
    button.click();
    button.click();
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });
});

describe("délai de confirmation", () => {
  it("annule le délai en cours quand on confirme", () => {
    const button = confirmButton("Exclure", "Sûr ?", () => {});
    button.click();
    vi.advanceTimersByTime(1000);
    button.click();
    button.click();
    expect(button.textContent).toBe("Sûr ?");
    vi.advanceTimersByTime(3000);
    expect(button.textContent).toBe("Sûr ?");
    vi.advanceTimersByTime(1000);
    expect(button.textContent).toBe("Exclure");
  });

  it("annonce l'armement à voix basse, pour les lecteurs d'écran", () => {
    const button = confirmButton("Exclure", "Sûr ?", () => {});
    button.click();
    const status = document.getElementById("status")!;
    expect(status.textContent).toBe("Sûr ?. Appuie de nouveau dans 4 secondes pour confirmer.");
    expect(status.classList.contains("quiet")).toBe(true);
  });

  it("efface l'invitation à confirmer une fois l'action faite, mais pas un autre message", () => {
    const button = confirmButton("Exclure", "Sûr ?", () => {});
    const status = document.getElementById("status")!;
    button.click();
    button.click();
    expect(status.textContent).toBe("");
    button.click();
    status.textContent = "Lien copié.";
    button.click();
    expect(status.textContent).toBe("Lien copié.");
  });

  it("nomme sur qui porte l'action : pour le lecteur d'écran au repos, sur le bouton une fois armé", () => {
    const onConfirm = vi.fn();
    const button = confirmButton("Exclure", "Confirmer : exclure", onConfirm, "btn", "Max");
    expect(button.getAttribute("aria-label")).toBe("Exclure (Max)");
    button.click();
    expect(button.textContent).toBe("Confirmer : exclure Max");
    expect(button.hasAttribute("aria-label")).toBe(false);
    vi.advanceTimersByTime(4000);
    expect(button.textContent).toBe("Exclure");
    expect(button.getAttribute("aria-label")).toBe("Exclure (Max)");
    button.click();
    button.click();
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(document.getElementById("status")!.textContent).toBe("");
  });
});
