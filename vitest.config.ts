import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      // Voir worker/test/cloudflareWorkersShim.ts.
      "cloudflare:workers": path.resolve(import.meta.dirname, "worker/test/cloudflareWorkersShim.ts"),
    },
  },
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
      exclude: ["**/*.test.ts", "shared/types.ts", "worker/gameRoom.ts", "worker/test/**"],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 },
    },
  },
});
