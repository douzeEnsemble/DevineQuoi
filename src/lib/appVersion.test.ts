import { describe, expect, it } from "vitest";
import { appVersion } from "./appVersion";

describe("appVersion", () => {
  it("vaut la valeur fixe des tests, jamais un tag git", () => {
    expect(appVersion).toBe("9.9.9-test");
  });
});
