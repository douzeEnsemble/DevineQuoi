# Conception de DevineQuoi

> Spec puis plan, datés (DOC-05).

## Contexte et objectif

Quiz de soirée ou de rallye (~10 joueurs) sur des objets réels. L'organisateur prépare les questions ; chaque question a un lien et un QR à poser sur l'objet. Les joueurs scannent, répondent, et voient seulement « x % ont répondu comme toi ». L'organisateur dévoile ensuite, question par question.

## Décisions

1. **Quiz ou sondage, par question.** `kind: "quiz" | "poll"`. Un quiz a un `correct` (index de réponse) ; un sondage n'en a pas. Le score ne compte que les quiz. Raison : l'usage principal est le quiz, le sondage ne coûte presque rien en plus.
2. **Un QR par question, ordre libre.** adresse `#/q/<codePartie>/<codeQuestion>` (routage par fragment : GitHub Pages n'a pas de repli SPA). Codes courts non devinables. Raison : on identifie des objets réels, on ne les parcourt pas dans l'ordre.
3. **Parcours enchaîné.** `#/p/<codePartie>` liste les questions et propose la suivante non répondue ; la page d'une question aussi (« Question suivante »).
4. **Dévoilement par question.** `revealed: boolean` par question, plus « tout dévoiler ». Une question dévoilée n'accepte plus de réponse. L'organisateur peut aussi clore les réponses sans dévoiler (`closed`).
5. **Une réponse par joueur et par question, modifiable tant que la question est ouverte.** Une nouvelle réponse remplace la précédente ; à la fermeture ou au dévoilement, elle devient définitive. Le pourcentage compte donc une réponse par joueur.
6. **« x % comme toi ».** Calculé par le serveur sur les réponses déjà reçues, affiché avec le décompte (« 3 sur 8 ») : à 10 joueurs, le pourcentage seul trompe. Pas de pourcentage tant que moins de 2 réponses.
7. **Résultat dévoilé :** bonne réponse, répartition, ta réponse. Classement affiché quand l'organisateur l'ouvre (`leaderboardOpen`), pas avant.
8. **Identité sur l'appareil.** `localStorage` : liste de profils `{playerId, name}` et profil courant. S'il y en a un, on ne redemande rien. « Changer de joueur » ouvre le choix : autre profil connu ou nouveau pseudo. Le serveur lie `playerId → name` par partie ; pseudo unique par partie (« Léa » pris → « Léa 2 »). `playerId` aléatoire (UUID), jamais affiché.
9. **Organisateur sans compte.** À la création : `adminToken` aléatoire renvoyé une fois, stocké côté client, haché côté serveur, placé dans l'URL `#/admin/<codePartie>/<jeton>` (un fragment ne part jamais au serveur ni aux journaux). Perdre le lien = perdre la main : le dire à la création.
10. **Notifications.** Deux voies, sans dépendance lourde :
    - WebSocket pour les pages ouvertes ;
    - push web **sans charge utile** (seul le JWT VAPID est nécessaire, pas de chiffrement) : le service worker reçoit le signal, va chercher l'état et affiche « Un résultat est disponible ». Abonnement stocké par partie, supprimé à l'expiration (410/404).
    La permission se demande après la première réponse, avec la mention « uniquement pour ce jeu ». Sur iPhone, le push exige la PWA installée : repli = page « Mes résultats » à la même adresse.
11. **Architecture = OnMangeQuoi.** `shared/types.ts`, `worker/reducer.ts` (toute la logique, pure, 100 % mutation), `worker/gameRoom.ts` (Durable Object, un par partie, coque fine), `worker/index.ts` (routes, limiteurs, assets). Pas d'optimisme côté client : l'UI reflète l'état serveur. Pas de R2 (texte seul). Cloudflare comme les autres apps ; la sortie est un autre chantier (voir `sortie-cloudflare`), le reducer reste portable.
12. **Limites.** Question : 200 caractères ; réponse : 80 ; pseudo : 24 ; au plus 50 questions, 8 réponses, 60 joueurs par partie. Limiteurs de débit : création de partie, lecture, réponse, abonnement push.
13. **Rétention.** Alarme du Durable Object : partie supprimée 30 jours après la dernière activité. L'organisateur peut aussi la supprimer. Les pseudos sont des données personnelles : à dire dans l'interface.
14. **Tricherie acceptée.** Vider le stockage permet de rejouer sous un autre nom : c'est la contrepartie de « sans compte ». L'organisateur peut exclure un joueur.
15. **Deux origines, comme les autres apps.** La PWA est sur GitHub Pages (`devinequoi.douzeensemble.app`, domaine déclaré dans Settings → Pages : le déploiement par Actions ignore un fichier `CNAME`, CD-08 ; `pages.yml`). Le Worker (API + WebSocket + Durable Object) est sur `*.workers.dev`, son URL dans la variable `DEPLOY_URL`, lue au build (`VITE_SYNC_WORKER_URL`). Conséquences : CORS sur toutes les routes (méthodes comprises), un test de pré-vol réel hors `vite dev`, et le service worker du push est servi par Pages tandis que l'envoi part du Worker. Le Worker ne sert pas d'assets. Le DNS du domaine n'a donc pas à changer : seul un enregistrement vers GitHub Pages est nécessaire.
16. **Classement masqué jusqu'à son ouverture** par l'organisateur (validé).
17. **Questions et réponses figées au démarrage.** Tant que la partie est en brouillon, tout se modifie ; au démarrage, on ne peut plus qu'ajouter du temps (clore, dévoiler, exclure). Le reducer n'a pas de message « modifier une question » après le démarrage.

## Plan

Selon la recette (§ 4 du guide), seuils posés avant le premier vrai code.

- [x] 1. Squelette : `package.json`, scripts, Node 24, `tsconfig.{client,worker}.json` — SCR, LINT
- [x] 2. oxlint + dependency-cruiser (`.dependency-cruiser.cjs`, règles du modèle)
- [x] 3. `shared/types.ts` : `Game`, `Question`, `Player`, `ClientMessage`, `ServerMessage`, limites
- [x] 4. `worker/reducer.ts` + tests : créer, répondre, clore, dévoiler, exclure, calcul des % et du score
- [x] 5. Vitest 100 %, Stryker 100 %, matrice de mutation
- [x] 6. `worker/gameRoom.ts`, `worker/index.ts`, limiteurs, alarme de rétention
- [x] 7. Client : accueil, création, admin, page question, résultat, profils appareil, thème et accessibilité
- [x] 8. Push web : VAPID, service worker, abonnement, envoi au dévoilement (logique testée ; **aucun vrai push essayé** : voir `doc/improvement.md` n° 7)
- [x] 9. Page d'impression des QR ; parcours enchaîné `/p/<code>`
- [x] 10. Playwright + axe ; hors ligne sur build de production
- [x] 11. CI, CodeQL, audit, Dependabot, release, ruleset de `main` : fichiers écrits ; le ruleset s'applique après le premier push de `main`
- [ ] 12. Déploiement : `deploy.yml` et `pages.yml` écrits, **rien déployé** ; reste le domaine dans Settings → Pages, les secrets Cloudflare et VAPID, la variable `DEPLOY_URL`. CORS vérifié en pré-vol réel par l'e2e
- [ ] 13. Identité visuelle : reprise dans `src/style.css` (accent ocre) ; reste `DESIGN.md` de l'app et la fiche sur douzeensemble.fr
- [x] 14. `CLAUDE.md`, `doc/architecture.md`, `doc/codage.md`

## Vérification

`npm run lint && npm run typecheck && npm run test:coverage && npm run test:mutation && npm run test:e2e`, puis `scripts/check-conformity.sh` du guide. Essai réel : deux téléphones, une question dévoilée, notification reçue sur la page ouverte et sur la PWA installée.
