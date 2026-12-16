import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // Valeur fixe : les tests ne dépendent pas des tags git (VER-09).
  define: { __APP_VERSION__: JSON.stringify("9.9.9-test") },
  resolve: {
    alias: {
      // Voir worker/test/cloudflareWorkersShim.ts.
      "cloudflare:workers": path.resolve(import.meta.dirname, "worker/test/cloudflareWorkersShim.ts"),
      // Voir src/test/pwaRegisterShim.ts.
      "virtual:pwa-register": path.resolve(import.meta.dirname, "src/test/pwaRegisterShim.ts"),
    },
  },
  test: {
    environment: "node",
    globals: true,
    include: ["shared/**/*.test.ts", "worker/**/*.test.ts", "src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      // Tout shared/, worker/ et src/ (jsdom déclaré par fichier de test).
      // Exclus : shared/types.ts (types et constantes seuls) ; worker/gameRoom.ts
      // (coque Durable Object — stockage, WebSocket —, exercée par l'e2e ; toute
      // sa logique est dans reducer, view, session et push) ; src/lib/pushBrowser.ts
      // (colle sur les API du navigateur : service worker, Notification ; la
      // logique est dans push.ts) ; les shims de test.
      include: ["shared/**/*.ts", "worker/**/*.ts", "src/**/*.ts"],
      exclude: ["**/*.test.ts", "shared/types.ts", "worker/gameRoom.ts", "worker/test/**", "src/test/**", "src/lib/pushBrowser.ts"],
      thresholds: {
        lines: 100,
        branches: 100,
        functions: 100,
        statements: 100,
      },
    },
  },
});
