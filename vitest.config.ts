import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["shared/**/*.test.ts", "worker/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      // Tout shared/ et worker/. Exclus : shared/types.ts (types et constantes
      // seuls) et worker/gameRoom.ts (coque Durable Object — stockage, WebSocket —
      // exercée par l'e2e ; toute sa logique est dans reducer.ts et view.ts).
      include: ["shared/**/*.ts", "worker/**/*.ts"],
      exclude: ["**/*.test.ts", "shared/types.ts", "worker/gameRoom.ts"],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 },
    },
  },
});
