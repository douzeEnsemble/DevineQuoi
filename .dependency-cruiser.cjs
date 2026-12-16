/** @type {import('dependency-cruiser').IConfiguration} */
// Règles d'architecture exécutables (ARCH-01…03), lancées par `npm run lint`.
// Prérequis : @swc/core en devDependency (sans lui, TypeScript 7 n'est pas lu : 0 module analysé).
// Le dossier src/ (client) s'ajoute ici avec ses règles à l'étape 7 du plan.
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
      // Exceptions : worker/index.ts est le point d'entrée du Worker (wrangler.json), importé par personne ; worker/test/ contient le shim de « cloudflare:workers », importé seulement par l'alias de vitest.config.ts.
      from: { orphan: true, pathNot: ["\\.d\\.ts$", "(^|/)\\.[^/]+\\.(js|cjs|mjs|ts)$", "\\.config\\.(js|cjs|mjs|ts)$", "^worker/index\\.ts$", "^worker/test/"] },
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
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
  },
};
