// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeConnection } from "../test/fakeConnection";
import { adminQuestion, adminView, playerView } from "../test/factories";
import { renderQrPng, renderQrSvg } from "../lib/qr";
import { mountPrint } from "./print";
import { fr } from "../lib/typo";

vi.mock("../lib/qr", () => ({ renderQrSvg: vi.fn(async () => "<svg></svg>"), renderQrPng: vi.fn(async () => "data:image/png;base64,AAAA") }));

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

  it("avertit, avant le démarrage seulement, que les numéros suivent l'ordre actuel", () => {
    mount();
    connection.emitView(adminView());
    expect(root.querySelector(".no-print")!.textContent).toContain("Les numéros suivent l'ordre actuel des questions");
    connection.emitView(adminView({ started: true }));
    expect(root.querySelector(".no-print")!.textContent).not.toContain("Les numéros suivent");
  });

  it("imprime où est l'objet, quand l'organisateur l'a dit", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ place: "Sous l'escalier" }), adminQuestion({ id: "q2abcd9z" })] }));
    expect(Array.from(root.querySelectorAll(".qr-card")).map((card) => card.querySelector(".qr-place")?.textContent ?? null)).toEqual([null, "Objet : Sous l'escalier", null]);
  });

  it("fait une carte pour rejoindre la partie et une par question", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ text: "Un ?" }), adminQuestion({ id: "q2abcd9z", text: "Deux ?" })] }));
    const cards = Array.from(root.querySelectorAll(".sheet figure"));
    expect(cards.map((card) => card.querySelector("figcaption")!.textContent)).toEqual(["RejoindreScanne pour rejoindre la partieRallyeRallye · ABC123", `Question 1Scanne pour répondreUn${fr(" ?")}Rallye · ABC123`, `Question 2Scanne pour répondreDeux${fr(" ?")}Rallye · ABC123`]);
    expect(cards.map((card) => card.querySelector(".qr")!.getAttribute("aria-label"))).toEqual(["QR code pour rejoindre la partie", "QR code de la question 1", "QR code de la question 2"]);
    expect(root.querySelector("h1")!.textContent).toBe("QR codes : Rallye");
  });

  it("propose d'imprimer et de revenir, hors de la planche imprimée", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    mount();
    connection.emitView(adminView());
    const header = root.querySelector(".no-print")!;
    expect(root.querySelector(".sheet")!.closest(".no-print")).toBeNull();
    (header.querySelector(".btn.primary") as HTMLButtonElement).click();
    expect(print).toHaveBeenCalledOnce();
    expect(header.querySelector("a")!.getAttribute("href")).toBe(`#/admin/ABC123/${TOKEN}`);
    expect(header.textContent).toContain("Découpe chaque carte et pose-la près de l'objet correspondant.");
  });

  describe("choix des QR codes", () => {
    const twoQuestions = () => adminView({ questions: [adminQuestion({ id: "q1abcd9z" }), adminQuestion({ id: "q2abcd9z" })] });
    const boxes = () => Array.from(root.querySelectorAll<HTMLInputElement>(".print-choice input"));
    const shown = () => Array.from(root.querySelectorAll<HTMLElement>(".qr-card")).map((card) => !card.hidden);
    const printButton = () => root.querySelector<HTMLButtonElement>(".btn.primary")!;
    const click = (label: string) => Array.from(root.querySelectorAll<HTMLButtonElement>(".print-choice button")).find((b) => b.textContent === label)!.click();

    it("propose chaque carte, toutes cochées au départ", () => {
      mount();
      connection.emitView(twoQuestions());
      expect(root.querySelector(".print-choice legend")!.textContent).toBe("QR codes à imprimer");
      expect(Array.from(root.querySelectorAll(".print-choice label")).map((label) => label.textContent)).toEqual(["Rejoindre la partie", "Question 1", "Question 2"]);
      expect(boxes().map((box) => box.checked)).toEqual([true, true, true]);
      expect(shown()).toEqual([true, true, true]);
      expect(printButton().disabled).toBe(false);
    });

    it("écarte une carte décochée de la planche, et la remet", () => {
      mount();
      connection.emitView(twoQuestions());
      boxes()[1].checked = false;
      boxes()[1].dispatchEvent(new Event("change"));
      expect(shown()).toEqual([true, false, true]);
      boxes()[1].checked = true;
      boxes()[1].dispatchEvent(new Event("change"));
      expect(shown()).toEqual([true, true, true]);
      connection.emitView(twoQuestions());
      expect(boxes().map((box) => box.checked)).toEqual([true, true, true]);
    });

    it("n'imprime que la partie d'un geste, puis recoche tout", () => {
      mount();
      connection.emitView(twoQuestions());
      click("Seulement la partie");
      expect(boxes().map((box) => box.checked)).toEqual([true, false, false]);
      expect(shown()).toEqual([true, false, false]);
      click("Tout cocher");
      expect(boxes().map((box) => box.checked)).toEqual([true, true, true]);
      expect(shown()).toEqual([true, true, true]);
    });

    it("garde le choix quand le serveur renvoie une vue", () => {
      mount();
      connection.emitView(twoQuestions());
      click("Seulement la partie");
      connection.emitView(twoQuestions());
      expect(boxes().map((box) => box.checked)).toEqual([true, false, false]);
      expect(shown()).toEqual([true, false, false]);
    });

    it("désactive « Imprimer » et le dit quand plus rien n'est choisi", () => {
      mount();
      connection.emitView(twoQuestions());
      for (const box of boxes()) {
        box.checked = false;
        box.dispatchEvent(new Event("change"));
      }
      expect(printButton().disabled).toBe(true);
      expect(root.querySelector(".print-choice .warning")!.textContent).toBe("Aucun QR code choisi : il n'y a rien à imprimer.");
      boxes()[0].checked = true;
      boxes()[0].dispatchEvent(new Event("change"));
      expect(printButton().disabled).toBe(false);
      expect(root.querySelector(".print-choice .warning")!.textContent).toBe("");
    });

    it("ne retient pas une carte écartée dont la question a disparu", () => {
      mount();
      connection.emitView(twoQuestions());
      click("Seulement la partie");
      connection.emitView(adminView({ questions: [] }));
      boxes()[0].checked = false;
      boxes()[0].dispatchEvent(new Event("change"));
      connection.emitView(twoQuestions());
      expect(shown()).toEqual([false, false, false]);
      expect(printButton().disabled).toBe(true);
    });
  });

  it("enregistre en image le QR code de chaque carte, sous un nom qui dit laquelle", async () => {
    const downloads: (string | null)[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.getAttribute("download"));
    });
    document.body.innerHTML = '<div id="status" role="status"></div>';
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ id: "q1abcd9z" })] }));
    const saves = Array.from(root.querySelectorAll<HTMLButtonElement>(".qr-card > button"));
    expect(saves.map((b) => [b.textContent, b.className])).toEqual([
      ["Enregistrer en image", "btn no-print"],
      ["Enregistrer en image", "btn no-print"],
    ]);
    vi.mocked(renderQrPng).mockClear();
    saves.forEach((b) => b.click());
    await vi.waitFor(() => expect(downloads).toHaveLength(2));
    const base = `${location.origin}${location.pathname}`;
    expect(vi.mocked(renderQrPng).mock.calls.map(([url]) => url)).toEqual([`${base}#/p/ABC123`, `${base}#/q/ABC123/q1abcd9z`]);
    expect(downloads).toEqual(["qr-abc123-rejoindre.png", "qr-abc123-question-1.png"]);
  });

  it("n'imprime le texte des questions que si on le demande", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ text: "Un ?" })] }));
    const sheet = root.querySelector(".sheet")!;
    const box = root.querySelector<HTMLInputElement>("#with-text")!;
    expect(box.checked).toBe(false);
    expect(sheet.classList.contains("with-text")).toBe(false);
    box.checked = true;
    box.dispatchEvent(new Event("change"));
    expect(sheet.classList.contains("with-text")).toBe(true);
    box.checked = false;
    box.dispatchEvent(new Event("change"));
    expect(sheet.classList.contains("with-text")).toBe(false);
  });
});

describe("structure", () => {
  it("a une structure exacte", () => {
    mount();
    connection.emitView(adminView({ questions: [adminQuestion({ text: "Un ?" })] }));
    expect(root.innerHTML.replace(/<div class="qr"[^>]*>/g, '<div class="qr">')).toMatchInlineSnapshot(`"<div class="page-body"><div class="no-print"><h1>QR codes : Rallye</h1><p>Découpe chaque carte et pose-la près de l'objet correspondant.</p><p class="hint">Les numéros suivent l'ordre actuel des questions : imprime une fois l'ordre arrêté, car la partie démarrée ne se réordonne plus.</p><p class="hint">À l'impression, laisse l'échelle à 100 % : réduit, un QR code se scanne moins bien.</p><fieldset class="print-choice"><legend>QR codes à imprimer</legend><label class="check"><input type="checkbox" checked="" data-choice="join"><span>Rejoindre la partie</span></label><label class="check"><input type="checkbox" checked="" data-choice="q1abcd9z"><span>Question 1</span></label><p class="actions"><button type="button" class="btn">Tout cocher</button><button type="button" class="btn">Seulement la partie</button></p><p class="warning" role="status"></p></fieldset><label class="check" for="with-text"><input id="with-text" type="checkbox"><span>Imprimer aussi le texte des questions (il peut donner un indice)</span></label><p class="actions"><button type="button" class="btn primary">Imprimer</button><a class="btn" href="#/admin/ABC123/ttttttttttttttttttttttttttttttttttttttttttt">Retour à la partie</a></p></div><div class="sheet"><figure class="qr-card" data-card="join"><div class="qr"></div><figcaption><strong class="qr-number">Rejoindre</strong><span class="qr-invite">Scanne pour rejoindre la partie</span><span class="qr-text">Rallye</span><span class="qr-code">Rallye · ABC123</span></figcaption><button type="button" class="btn no-print">Enregistrer en image</button></figure><figure class="qr-card" data-card="q1abcd9z"><div class="qr"></div><figcaption><strong class="qr-number">Question 1</strong><span class="qr-invite">Scanne pour répondre</span><span class="qr-text">Un ?</span><span class="qr-code">Rallye · ABC123</span></figcaption><button type="button" class="btn no-print">Enregistrer en image</button></figure></div></div>"`);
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
