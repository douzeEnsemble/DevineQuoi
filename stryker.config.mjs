// Chaque module est associé aux seuls fichiers de test capables de tuer ses
// mutants : la CI lance un job par module (variable MUTATE, voir
// .github/scripts/mutation-matrix.mjs) et le runner « command » ne relance que
// ces tests-là pour chaque mutant, au lieu de toute la suite.
//
// Exclus, comme de la couverture (vitest.config.ts) : shared/types.ts (types
// seuls), worker/gameRoom.ts (coque Durable Object, couverte par l'e2e) et
// src/lib/pushBrowser.ts (colle sur les API du navigateur).
export const targets = {
  'src/components/confirmButton.ts': ['src/components/confirmButton.test.ts'],
  'src/components/linkActions.ts': ['src/components/linkActions.test.ts'],
  'src/components/linkDialog.ts': ['src/components/linkDialog.test.ts'],
  'src/components/notifyPanel.ts': ['src/components/notifyPanel.test.ts'],
  'src/components/playerSwitcher.ts': ['src/components/playerSwitcher.test.ts'],
  'src/components/prefs.ts': ['src/components/prefs.test.ts'],
  'src/components/profileForm.ts': ['src/components/profileForm.test.ts'],
  'src/components/pwaBanner.ts': ['src/components/pwaBanner.test.ts'],
  'src/components/qrBlock.ts': ['src/components/qrBlock.test.ts'],
  'src/components/questionEditor.ts': ['src/components/questionEditor.test.ts'],
  'src/components/results.ts': ['src/components/results.test.ts'],
  'src/components/saveQrButton.ts': ['src/components/saveQrButton.test.ts'],
  'src/components/unconfirmedAlerts.ts': ['src/components/unconfirmedAlerts.test.ts'],
  'src/lib/accessibilityPreference.ts': ['src/lib/accessibilityPreference.test.ts'],
  'src/lib/api.ts': ['src/lib/api.test.ts'],
  'src/lib/appVersion.ts': ['src/lib/appVersion.test.ts'],
  'src/lib/connection.ts': ['src/lib/connection.test.ts'],
  'src/lib/expectation.ts': ['src/lib/expectation.test.ts'],
  'src/lib/dom.ts': ['src/lib/dom.test.ts'],
  'src/lib/errors.ts': ['src/lib/errors.test.ts'],
  'src/lib/games.ts': ['src/lib/games.test.ts'],
  'src/lib/id.ts': ['src/lib/id.test.ts'],
  'src/lib/markdown.ts': ['src/lib/markdown.test.ts'],
  'src/lib/memo.ts': ['src/lib/memo.test.ts'],
  'src/lib/order.ts': ['src/lib/order.test.ts'],
  'src/lib/percent.ts': ['src/lib/percent.test.ts'],
  'src/lib/playerSession.ts': ['src/lib/playerSession.test.ts'],
  'src/lib/profiles.ts': ['src/lib/profiles.test.ts'],
  'src/lib/push.ts': ['src/lib/push.test.ts'],
  'src/lib/rank.ts': ['src/lib/rank.test.ts'],
  'src/lib/qr.ts': ['src/lib/qr.test.ts'],
  'src/lib/route.ts': ['src/lib/route.test.ts'],
  'src/lib/storage.ts': ['src/lib/storage.test.ts'],
  'src/lib/syncWorker.ts': ['src/lib/syncWorker.test.ts'],
  'src/lib/theme.ts': ['src/lib/theme.test.ts'],
  'src/lib/typo.ts': ['src/lib/typo.test.ts'],
  'src/lib/updatePrompt.ts': ['src/lib/updatePrompt.test.ts'],
  'src/main.ts': ['src/main.test.ts'],
  'src/views/admin.ts': ['src/views/admin.test.ts'],
  'src/views/game.ts': ['src/views/game.test.ts'],
  'src/views/home.ts': ['src/views/home.test.ts'],
  'src/views/playerPage.ts': ['src/views/playerPage.test.ts'],
  'src/views/print.ts': ['src/views/print.test.ts'],
  'src/views/question.ts': ['src/views/question.test.ts'],
  'worker/ids.ts': ['worker/ids.test.ts'],
  'worker/index.ts': ['worker/index.test.ts'],
  'worker/push.ts': ['worker/push.test.ts'],
  'worker/reducer.ts': ['worker/reducer.test.ts'],
  'worker/session.ts': ['worker/session.test.ts'],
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
