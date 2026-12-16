// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeConnection } from "../test/fakeConnection";
import { adminQuestion, adminView, playerView } from "../test/factories";
import { renderQrSvg } from "../lib/qr";
import { mountPrint } from "./print";

vi.mock("../lib/qr", () => ({ renderQrSvg: vi.fn(async () => "<svg></svg>") }));

const TOKEN = "t".repeat(43);
let root: HTMLElement;
let connection: ReturnType<typeof fakeConnection>;
const connect = vi.fn();

beforeEach(() => {
  root = document.createElement("main");
  connection = fakeConnection();
  connect.mockReset().mockReturnValue(connection);
});

const mount = () => mountPrint(root, "ABC123", TOKEN, { navigate: vi.fn(), connect });

describe("planche de QR codes", () => {
  it("se connecte en organisateur et se déconnecte au nettoyage", () => {
    const stop = mount();
    expect(document.title).toBe("QR codes · DevineQuoi");
    expect(connect).toHaveBeenCalledExactlyOnceWith("ABC123", { type: "hello", adminToken: TOKEN });
    expect(connection.connect).toHaveBeenCalledOnce();
    stop();
    expect(connection.disconnect).toHaveBeenCalledOnce();
  });

  it("refuse un lien sans les droits", () => {
    mount();
    connection.emitView(playerView());
    expect(root.querySelector("h1")!.textContent).toBe("Lien d'organisateur invalide");
    expect(root.querySelector(".sheet")).toBeNull();
  });

  it("fait une carte pour rejoindre la partie et une par question", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ text: "Un ?" }), adminQuestion({ id: "q2abcd9z", text: "Deux ?" })] }));
    const cards = Array.from(root.querySelectorAll(".sheet figure"));
    expect(cards.map((card) => card.querySelector("figcaption")!.textContent)).toEqual(["Rejoindre Rallye", "Question 1 Un ?", "Question 2 Deux ?"]);
    expect(cards.map((card) => card.querySelector(".qr")!.getAttribute("aria-label"))).toEqual(["QR code pour rejoindre la partie", "QR code de la question 1", "QR code de la question 2"]);
    expect(root.querySelector("h1")!.textContent).toBe("QR codes : Rallye");
  });

  it("propose d'imprimer et de revenir, hors de la planche imprimée", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    mount();
    connection.emitView(adminView());
    const header = root.querySelector(".no-print")!;
    expect(root.querySelector(".sheet")!.closest(".no-print")).toBeNull();
    (header.querySelector("button") as HTMLButtonElement).click();
    expect(print).toHaveBeenCalledOnce();
    expect(header.querySelector("a")!.getAttribute("href")).toBe(`#/admin/ABC123/${TOKEN}`);
    expect(header.textContent).toContain("Découpe chaque carte et pose-la près de l'objet correspondant.");
  });
});

describe("structure", () => {
  it("a une structure exacte", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ text: "Un ?" })] }));
    expect(root.innerHTML.replace(/<div class="qr"[^>]*>/g, '<div class="qr">')).toMatchInlineSnapshot(`"<div class="page-body"><div class="no-print"><h1>QR codes : Rallye</h1><p>Découpe chaque carte et pose-la près de l'objet correspondant.</p><p class="actions"><button type="button" class="btn primary">Imprimer</button><a class="btn" href="#/admin/ABC123/ttttttttttttttttttttttttttttttttttttttttttt">Retour à la partie</a></p></div><div class="sheet"><figure class="qr-card"><div class="qr"></div><figcaption><strong>Rejoindre</strong> Rallye</figcaption></figure><figure class="qr-card"><div class="qr"></div><figcaption><strong>Question 1</strong> Un ?</figcaption></figure></div></div>"`);
    connection.emitView(playerView());
    expect(root.innerHTML).toMatchInlineSnapshot(`"<div class="page-body"><h1>Lien d'organisateur invalide</h1><a href="#/">Retour à l'accueil</a></div>"`);
  });
});

describe("adresses encodées", () => {
  it("encode l'adresse de la partie puis celle de chaque question", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ id: "q1abcd9z" }), adminQuestion({ id: "q2abcd9z" })] }));
    const base = `${location.origin}${location.pathname}`;
    expect(vi.mocked(renderQrSvg).mock.calls.map(([url]) => url)).toEqual([`${base}#/p/ABC123`, `${base}#/q/ABC123/q1abcd9z`, `${base}#/q/ABC123/q2abcd9z`]);
  });
});
