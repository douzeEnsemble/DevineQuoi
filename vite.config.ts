import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { appVersion } from "./.github/scripts/app-version.mjs";

// Servi à la racine de devinequoi.douzeensemble.app (GitHub Pages, domaine
// personnalisé) : base "/". Le Worker est ailleurs (VITE_SYNC_WORKER_URL).
export default defineConfig({
  // Dernier tag v* (VER-09) : le checkout de CI doit avoir l'historique (fetch-depth: 0).
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  plugins: [
    VitePWA({
      registerType: "prompt",
      manifest: {
        name: "DevineQuoi",
        short_name: "DevineQuoi",
        description: "Un quiz d'objets : un QR code par objet, les résultats sont dévoilés plus tard.",
        lang: "fr",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#8a5d00",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      // Gestion des notifications push (voir public/push-sw.js).
      workbox: { importScripts: ["push-sw.js"] },
    }),
  ],
});
