// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { confirmButton } from "./confirmButton";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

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
});
