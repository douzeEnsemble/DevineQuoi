// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { md, plain } from "./markdown";
import { fr } from "./typo";

const html = (text: string) => {
  const box = document.createElement("div");
  box.append(...(md(text) as Node[]));
  return box.innerHTML;
};

describe("md", () => {
  it("met en forme gras, italique, souligné, barré et code", () => {
    expect(html("**gras**")).toBe("<strong>gras</strong>");
    expect(html("*italique*")).toBe("<em>italique</em>");
    expect(html("__souligné__")).toBe("<u>souligné</u>");
    expect(html("~~barré~~")).toBe("<s>barré</s>");
    expect(html("`code`")).toBe("<code>code</code>");
  });
  it("imbrique les marques", () => {
    expect(html("**gras et *italique* ici**")).toBe("<strong>gras et <em>italique</em> ici</strong>");
    expect(html("__**les deux**__")).toBe("<u><strong>les deux</strong></u>");
  });
  it("garde le texte autour", () => {
    expect(html("De quelle couleur est le **chat** ?")).toBe(`De quelle couleur est le <strong>chat</strong>${fr(" ?")}`);
  });
  it("ne touche pas aux signes isolés, mal fermés ou collés à des espaces", () => {
    for (const text of ["2 * 3 * 4", "**ouvert", "a * b", "snake_case_name", "**  **", "5*"]) expect(html(text)).toBe(text);
  });
  it("laisse un signe échappé tel quel", () => {
    expect(html("\\*pas italique\\*")).toBe("*pas italique*");
    expect(html("a\\\\b")).toBe("a\\b");
  });
  it("ne met pas en forme à l'intérieur du code", () => {
    expect(html("`**x**`")).toBe("<code>**x**</code>");
  });
  it("n'interprète jamais de HTML", () => {
    expect(html("<img src=x onerror=alert(1)> **<b>x</b>**")).toBe("&lt;img src=x onerror=alert(1)&gt; <strong>&lt;b&gt;x&lt;/b&gt;</strong>");
  });
});

describe("plain", () => {
  it("retire les signes et garde le texte", () => {
    expect(plain("De **quelle** *couleur* est __le__ ~~chat~~ `x` ?")).toBe("De quelle couleur est le chat x ?");
    expect(plain("\\*litéral\\*")).toBe("*litéral*");
    expect(plain("2 * 3")).toBe("2 * 3");
  });
});
