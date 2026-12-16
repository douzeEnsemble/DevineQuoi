// Chaque module est associé aux seuls fichiers de test capables de tuer ses
// mutants : la CI lance un job par module (variable MUTATE, voir
// .github/scripts/mutation-matrix.mjs) et le runner « command » ne relance que
// ces tests-là pour chaque mutant, au lieu de toute la suite.
//
// Exclus, comme de la couverture (vitest.config.ts) : shared/types.ts (types
// seuls) et worker/gameRoom.ts (coque Durable Object, couverte par l'e2e).
export const targets = {
  'worker/ids.ts': ['worker/ids.test.ts'],
  'worker/index.ts': ['worker/index.test.ts'],
  'worker/push.ts': ['worker/push.test.ts'],
  'worker/session.ts': ['worker/session.test.ts'],
  'worker/reducer.ts': ['worker/reducer.test.ts'],
  'worker/view.ts': ['worker/view.test.ts'],
};

const selected = process.env.MUTATE ? process.env.MUTATE.split(",") : Object.keys(targets);
for (const file of selected) {
  if (!targets[file]) throw new Error(`MUTATE : module inconnu ${file}`);
}
const tests = [...new Set(selected.flatMap((file) => targets[file]))];

// @ts-check
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  packageManager: "npm",
  // Le plugin officiel @stryker-mutator/vitest-runner (pilote vitest via son
  // API programmatique) ne rejoue en pratique aucun test contre le code muté
  // avec vitest 5 (testsCompleted: 0 dans le rapport JSON pour tout mutant
  // non "statique", quel que soit coverageAnalysis) : chaque mutant survit
  // par défaut, faute de test réellement exécuté contre lui — un score
  // proche de 0 % qui ne reflète en rien la qualité réelle des tests. Le
  // testRunner "command" (relance `vitest run` en sous-processus par mutant,
  // sans dépendre d'aucune API interne de vitest) fonctionne correctement.
  testRunner: "command",
  commandRunner: { command: `npx vitest run ${tests.join(" ")}` },
  reporters: ["progress", "clear-text", "html"],
  // Le testRunner "command" ne peut pas faire d'analyse de couverture fine
  // (il ne fait que lancer une commande et lire son code de sortie).
  coverageAnalysis: "off",
  mutate: selected,
  // Par défaut, Stryker réécrit tsconfig.json (extends/references) pour le
  // bac à sable, via `ts.parseConfigFileTextToJson` — une fonction retirée
  // dans TypeScript 7, ce qui fait planter Stryker avant même de lancer un
  // test : pointer vers un fichier volontairement inexistant fait sauter
  // cette réécriture (aucune vérification de type par Stryker ici).
  tsconfigFile: "tsconfig.stryker-unused.json",
  thresholds: {
    high: 100,
    low: 100,
    break: 100,
  },
};
