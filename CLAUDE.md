# CLAUDE.md

Guide pour Claude Code (claude.ai/code) dans ce dépôt. Les règles de qualité viennent de `~/Projets/dev-good-practices` (`GUIDE-QUALITE.md`, identifiants CI-01, MUT-02…).

## Commandes

```bash
npm run dev             # wrangler dev (Worker, :8787) + vite (client, :5173), deux origines comme en production
npm run build           # typecheck puis vite build (client seul : le Worker se déploie avec wrangler)
npm run lint            # oxlint --deny-warnings + dependency-cruiser
npm run typecheck       # deux tsc : tsconfig.worker.json (worker/ + shared/), tsconfig.client.json (src/ + shared/)
npm run test            # vitest run
npm run test:coverage   # idem avec le seuil de 100 %
npm run test:mutation   # stryker ; en pratique MUTATE=<module> (voir « Mutation »)
npm run test:e2e        # playwright (démarre wrangler dev, vite dev, et un build de production pour le hors ligne)
npm run deploy          # wrangler deploy (manuel ; la CI s'en charge)
```

Un seul test : `npx vitest run worker/reducer.test.ts`, `npx vitest run -t "nom"`, `npx playwright test e2e/golden-path.spec.ts`.

Avant de pousser : lint, typecheck, test:coverage, test:mutation (au moins les modules touchés), test:e2e. Après un changement de dépendance : `npx --yes npm@11 install` puis `npx --yes npm@11 ci`.

## Architecture

Quiz d'objets réels : l'organisateur prépare des questions (quiz ou sondage), chacune a un lien et un QR code ; les joueurs scannent, répondent, voient « x % ont répondu comme toi », et le résultat n'arrive qu'au dévoilement, question par question. Sans compte. Spec : `docs/2026-12-16-conception-devinequoi.md`, produit : `PRODUCT.md`.

- `shared/types.ts` : états, messages, vues, limites (côté serveur et client).
- `worker/reducer.ts` : fonction pure `applyMessage(state, msg)`. **Toute la logique de la partie.** Pas d'entrée-sortie.
- `worker/view.ts` : `playerView` / `adminView`. L'état complet (secrets des joueurs, réponses de tous) **ne sort jamais** du serveur ; chaque client reçoit sa vue. C'est là que se joue la confidentialité : un test vérifie que la vue d'un joueur ne contient ni la bonne réponse d'une question non dévoilée ni les identifiants des autres.
- `worker/session.ts` : qui parle (`hello` : jeton d'organisateur comparé à son empreinte, ou `playerId`), `authorize` (messages d'organisateur réservés ; le `playerId` d'un message est **écrasé** par celui de la connexion).
- `worker/push.ts` : push web **sans charge utile** (VAPID seul, pas de chiffrement). L'adresse d'abonnement vient du client : liste blanche d'hôtes (anti-SSRF).
- `worker/gameRoom.ts` : Durable Object, un par partie, coque fine (stockage, WebSocket en hibernation, alarme de rétention de 30 jours, envoi du push). Exclu de la couverture, exercé par l'e2e.
- `worker/index.ts` : routes `/api/games`, `/api/games/:code(/ws|/push)`, `/api/vapid-key`, limiteurs de débit, CORS. Ne sert **pas** l'application.
- `src/lib/` pur (connexion WebSocket, profils de l'appareil, routage par fragment…), `src/components/`, `src/views/`. `src/lib/pushBrowser.ts` colle sur les API du navigateur (exclu de la couverture).

### Pas d'optimisme côté client

L'écran ne change que lorsque le serveur renvoie la vue. Conséquence : une vue qui arrive pendant la saisie ne doit pas effacer la saisie. `mountPlayerPage` ne reconstruit la page que si `key(view)` change (la sélection d'une réponse survit à la réponse d'un autre joueur) ; l'éditeur de questions garde son propre état hors du rendu de la vue.

### Deux origines

PWA sur GitHub Pages (`devinequoi.douzeensemble.app`), Worker sur `*.workers.dev`. `VITE_SYNC_WORKER_URL` (variable `DEPLOY_URL`) donne l'URL du Worker au build ; absente, on vise `http://127.0.0.1:8787`. Donc : CORS sur **chaque** méthode utilisée (`worker/index.ts`), jamais sur la route WebSocket. L'e2e fait tourner client et Worker sur deux ports : le vrai pré-vol est exercé (CD-05).

Routage par **fragment** (`#/q/CODE/ID`, `#/p/CODE`, `#/admin/CODE/JETON`, `#/print/CODE/JETON`) : GitHub Pages n'a pas de repli SPA, et le fragment garde le jeton d'organisateur hors des journaux. Le domaine personnalisé se déclare dans Settings → Pages (le déploiement par Actions ignore un fichier `CNAME`, CD-08).

## Modèle de sécurité (SEC-07 : ne pas promettre plus)

- Organisateur : jeton aléatoire (256 bits) renvoyé une fois à la création, seule son empreinte SHA-256 est stockée. Perdre le lien, c'est perdre la main : l'interface le dit.
- Joueur : `playerId` aléatoire stocké sur l'appareil, secret, jamais envoyé aux autres. Vider le stockage permet de rejouer sous un autre nom : c'est la contrepartie de « sans compte » ; l'organisateur peut exclure.
- Saisies : texte toujours inséré par `textContent` (`src/lib/dom.ts`, jamais d'`innerHTML` pour du texte saisi) et revalidé côté serveur (SEC-05). Le SVG des QR vient de la bibliothèque, à partir d'adresses de l'app.
- Toute route qui écrit a un limiteur de débit par IP (SEC-06).
- Rétention : une partie disparaît 30 jours après sa dernière activité.

## Tests

Tout `shared/`, `worker/`, `src/` est testé à 100 % (lignes, branches, fonctions, instructions). Exclusions écrites dans `vitest.config.ts` : `shared/types.ts`, `worker/gameRoom.ts`, `src/lib/pushBrowser.ts`, shims et aides de test. Les tests de vues passent par `src/test/fakeConnection.ts` et `src/test/factories.ts` et vérifient la **structure exacte** (MUT-07).

### Mutation

Seuils à 100. **Toujours avec `MUTATE=<module>`** : sans cela, chaque mutant relance la suite entière et tout finit en « timeout » (compté comme tué : un faux 100 %). La CI lance un job par module (`.github/scripts/mutation-matrix.mjs`). Un mutant équivalent se traite en simplifiant le code, jamais en baissant le seuil. Piège vu ici : un contrôle `typeof` redondant avec un autre (`Object(value) === value` plutôt que `typeof … && !== null`).

`testRunner: "command"` et `tsconfigFile` inexistant : contournements de Vitest 5 et TypeScript 7 (voir le guide, MUT-01 et MUT-03).

## Notifications push

Clés VAPID : `node scripts/generate-vapid.mjs`, puis `wrangler secret put VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_JWK`. Sans elles, `/api/vapid-key` répond 404 et l'interface dit que les notifications ne sont pas disponibles. Le service worker (`public/push-sw.js`, importé par workbox) affiche un message générique : il ne connaît ni la partie ni la question. Sur iPhone, le push exige la PWA installée sur l'écran d'accueil ; sinon, la page « Toutes les questions » (`#/p/CODE`) sert de repli.

## Documentation et versions

`doc/` : vérité stable (`architecture.md`, `codage.md`, `improvement.md`). `docs/` : un spec et un plan datés par chantier. Commits conventionnels (`type(portée): sujet`), hook : `git config core.hooksPath .githooks`. La version vient des tags (semantic-release, VER-09) : ne jamais l'écrire à la main.
