/** @type {import('dependency-cruiser').IConfiguration} */
// Règles d'architecture exécutables (ARCH-01…03), lancées par `npm run lint`.
// Prérequis : @swc/core en devDependency (sans lui, TypeScript 7 n'est pas lu : 0 module analysé).
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      comment: "Un cycle empêche de raisonner sur un module isolé et fausse la mutation ciblée (MUT-04).",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-orphans",
      comment: "Un fichier que rien n'importe est du code mort : le supprimer (COV-05).",
      severity: "error",
      // Exceptions : worker/index.ts est le point d'entrée du Worker (wrangler.json), importé par personne ; worker/test/ contient le shim de « cloudflare:workers », importé seulement par l'alias de vitest.config.ts ; src/main.ts est le point d'entrée du client (index.html) ; src/test/ contient le shim de « virtual:pwa-register » et les aides de test.
      from: { orphan: true, pathNot: ["\\.d\\.ts$", "(^|/)\\.[^/]+\\.(js|cjs|mjs|ts)$", "\\.config\\.(js|cjs|mjs|ts)$", "^worker/index\\.ts$", "^worker/test/", "^src/main\\.ts$", "^src/test/"] },
      to: {},
    },
    {
      name: "shared-is-leaf",
      comment: "shared/ est importé par le worker et le client : il ne dépend d'aucun des deux.",
      severity: "error",
      from: { path: "^shared/" },
      to: { path: "^(worker|src)/" },
    },
    {
      name: "worker-not-client",
      comment: "Le worker (types Cloudflare) et le client (DOM) ont deux tsc distincts (LINT-02).",
      severity: "error",
      from: { path: "^worker/" },
      to: { path: "^src/" },
    },
    {
      name: "client-not-worker",
      comment: "Le client ne dépend que de shared/ ; il parle au worker par le réseau.",
      severity: "error",
      from: { path: "^src/" },
      to: { path: "^worker/" },
    },
    {
      name: "lib-is-pure",
      comment: "src/lib/ est la logique pure : elle n'importe pas l'interface (composants, vues).",
      severity: "error",
      from: { path: "^src/lib/" },
      to: { path: "^src/(components|views)/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
  },
};
