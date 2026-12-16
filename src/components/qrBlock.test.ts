// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { qrBlock } from "./qrBlock";

describe("qrBlock", () => {
  it("décrit le QR code puis y insère le SVG", async () => {
    const box = qrBlock("https://devinequoi.test/#/q/ABC123/q1abcd9z", "QR code de la question 1");
    expect(box.getAttributeNames()).toEqual(["class", "role", "aria-label"]);
    expect(box.className).toBe("qr");
    expect(box.getAttribute("role")).toBe("img");
    expect(box.getAttribute("aria-label")).toBe("QR code de la question 1");
    expect(box.querySelector("svg")).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(box.querySelector("svg")).not.toBeNull();
  });
});
