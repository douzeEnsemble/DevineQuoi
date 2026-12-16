import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

// Chromium préinstallé hors du cache de Playwright (bac à sable) ; la CI installe le sien.
const localChromium = "/opt/pw-browsers/chromium";
const executablePath = existsSync(localChromium) ? localChromium : undefined;
const launchOptions = executablePath ? { launchOptions: { executablePath } } : {};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["html", { open: "never" }]] : "list",
  use: { baseURL: "http://127.0.0.1:5173", trace: "on-first-retry" },
  webServer: [
    {
      // Le Worker tourne à part, sur un autre port que le client : comme en
      // production (Pages + workers.dev), les appels sont inter-origines, donc
      // le vrai pré-vol CORS est exercé (voir CD-05). Limiteurs relevés
      // (wrangler.e2e.json) : toute la suite partage la même IP locale.
      command: "npx wrangler dev -c wrangler.e2e.json --port 8787 --ip 127.0.0.1",
      // Le Worker n'a pas de route 200 : on attend l'ouverture du port.
      port: 8787,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      // --host 127.0.0.1 est indispensable : sur les runners, `localhost` se résout en IPv6 seul.
      command: "npx vite --port 5173 --strictPort --host 127.0.0.1",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      // Build de production : le service worker n'existe pas sous `vite dev`,
      // le test hors ligne ne peut se faire que là.
      command: "npm run build && npm run preview -- --port 4173 --strictPort --host 127.0.0.1",
      url: "http://127.0.0.1:4173",
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
  projects: [
    { name: "chromium", testIgnore: "offline.spec.ts", use: { ...devices["Desktop Chrome"], ...launchOptions } },
    { name: "offline", testMatch: "offline.spec.ts", use: { ...devices["Desktop Chrome"], baseURL: "http://127.0.0.1:4173", ...launchOptions } },
  ],
});
