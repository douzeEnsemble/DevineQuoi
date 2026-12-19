// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderQrPng } from "../lib/qr";
import { qrFileName, saveQrButton } from "./saveQrButton";

vi.mock("../lib/qr", () => ({ renderQrPng: vi.fn(async () => "data:image/png;base64,AAAA") }));

beforeEach(() => {
  document.body.innerHTML = '<div id="status" role="status"></div>';
});
afterEach(() => vi.restoreAllMocks());

describe("qrFileName", () => {
  it("fait un nom de fichier sans accent ni signe", () => {
    expect(qrFileName("ABC123 Question 1")).toBe("qr-abc123-question-1.png");
    expect(qrFileName("  Été : « Rejoindre » !  ")).toBe("qr-ete-rejoindre.png");
  });
});

describe("saveQrButton", () => {
  it("a une structure exacte", () => {
    expect(saveQrButton("https://x.test/#/p/ABC123", "Rejoindre").outerHTML).toBe('<button type="button" class="btn">Enregistrer en image</button>');
    expect(saveQrButton("https://x.test", "x", "btn no-print").className).toBe("btn no-print");
  });

  it("télécharge l'image PNG du QR code sous un nom lisible, sans laisser de lien dans la page", async () => {
    const inPage: boolean[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      inPage.push(document.body.contains(this));
    });
    const button = saveQrButton("https://x.test/#/p/ABC123", "ABC123 Rejoindre");
    button.click();
    await vi.waitFor(() => expect(click).toHaveBeenCalledOnce());
    const clicked = click.mock.contexts[0] as HTMLAnchorElement;
    expect(inPage).toEqual([true]);
    expect(renderQrPng).toHaveBeenCalledExactlyOnceWith("https://x.test/#/p/ABC123");
    expect(clicked.getAttribute("href")).toBe("data:image/png;base64,AAAA");
    expect(clicked.getAttribute("download")).toBe("qr-abc123-rejoindre.png");
    expect(document.querySelector("a")).toBeNull();
    expect(document.getElementById("status")!.textContent).toBe("QR code enregistré en image.");
  });

  it("dit quand l'enregistrement échoue", async () => {
    vi.mocked(renderQrPng).mockRejectedValueOnce(new Error("boom"));
    saveQrButton("https://x.test", "x").click();
    await vi.waitFor(() => expect(document.getElementById("status")!.textContent).toBe("Enregistrement impossible : fais plutôt une capture d'écran du QR code."));
  });
});
