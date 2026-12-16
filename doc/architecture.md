# Architecture

La description des couches (rôle de chaque dossier, flux, ce qui est pur et ce qui est coque) est dans `CLAUDE.md`, section *Architecture*. Ce fichier garde ce qui s'**exécute** : les règles vérifiées à chaque `npm run lint` (`.dependency-cruiser.cjs`, dossiers `src/`, `worker/`, `shared/`).

| Règle | Raison |
|---|---|
| `no-circular` | Un cycle empêche de raisonner sur un module isolé et fausse la mutation ciblée (MUT-04). |
| `no-orphans` | Un fichier que rien n'importe est du code mort (COV-05). Exceptions écrites à côté de la règle : points d'entrée (`worker/index.ts`, `src/main.ts`), shims et aides de test. |
| `shared-is-leaf` | `shared/` est importé par le worker et le client : il ne dépend d'aucun des deux. |
| `worker-not-client` | Le worker (types Cloudflare) et le client (DOM) ont deux `tsc` distincts (LINT-02). |
| `client-not-worker` | Le client ne dépend que de `shared/` ; il parle au worker par le réseau. |
| `lib-is-pure` | `src/lib/` est la logique pure : elle n'importe ni composants ni vues. |

Une exception se documente à côté de la règle, jamais par un assouplissement global.

## Pièges

- `dependency-cruiser` ne lit pas TypeScript 7 : sans `@swc/core` en devDependency, il analyse 0 module et ne signale rien. Après une montée, vérifier que la sortie annonce un nombre de modules non nul (93 aujourd'hui).
- Un mutant « timeout » compte comme tué : si tous les mutants le sont, c'est que le runner relance trop de tests (voir `CLAUDE.md`, Mutation).
