import { describe, expect, it } from "vitest";
import { renderQrSvg } from "./qr";

describe("renderQrSvg", () => {
  it("génère un SVG à partir du texte fourni", async () => {
    const svg = await renderQrSvg("https://example.com/l/ABCDEF");
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
  });

  it("utilise la couleur de l'app pour les modules et un fond transparent", async () => {
    const svg = await renderQrSvg("x");
    expect(svg).toContain('stroke="#000000"');
    expect(svg).not.toContain("#ffffff");
  });
});

describe("renderQrPng", () => {
  it("génère une image PNG en adresse de données, sur fond blanc", async () => {
    const { renderQrPng } = await import("./qr");
    const url = await renderQrPng("https://example.com/l/ABCDEF");
    expect(url.startsWith("data:image/png;base64,")).toBe(true);
    const bytes = Buffer.from(url.split(",")[1], "base64");
    expect(bytes.subarray(1, 4).toString()).toBe("PNG");
    // En-tête IHDR : largeur et hauteur de 1024 pixels.
    expect(bytes.readUInt32BE(16)).toBe(1024);
    expect(bytes.readUInt32BE(20)).toBe(1024);
    // Le premier pixel (la marge) est blanc et opaque : jamais transparent.
    const { inflateSync } = await import("node:zlib");
    const chunks: Buffer[] = [];
    for (let at = 8; at < bytes.length; at += 12 + bytes.readUInt32BE(at)) {
      if (bytes.subarray(at + 4, at + 8).toString() === "IDAT") chunks.push(bytes.subarray(at + 8, at + 8 + bytes.readUInt32BE(at)));
    }
    expect(Array.from(inflateSync(Buffer.concat(chunks)).subarray(1, 5))).toEqual([255, 255, 255, 255]);
  });
});
