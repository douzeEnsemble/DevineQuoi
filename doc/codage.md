# Conventions de code

## À faire

- Toute la logique de la partie dans `worker/reducer.ts` (pure) ; la coque Durable Object ne décide de rien.
- Une vue pour chaque rôle, calculée côté serveur (`worker/view.ts`) : ajouter un champ à l'état n'en expose aucun tant qu'on ne l'ajoute pas à une vue.
- Construire le DOM avec `h()` (`src/lib/dom.ts`) : le texte passe par des nœuds texte.
- Un message d'organisateur = un type reconnu par `isAdminMessage` ; tout nouveau type de message de joueur y est exclu *par défaut*… et vice versa : vérifier dans `worker/reducer.ts` que le nouveau cas est rangé du bon côté, et le tester dans `session.test.ts`.
- Une action destructive ou irréversible passe par `confirmButton`.
- Un message de statut passe par `announce()` (région `role="status"` déjà dans `index.html`).
- Tout texte visible est en français, au tutoiement.
- Chaque route d'écriture du Worker a un limiteur de débit et son test (429, pas de limite sans IP).
- Tout message qui modifie une donnée a son attente dans `src/lib/expectation.ts` (ce qu'on doit retrouver dans la vue suivante) : `GameConnection` prévient au bout de 3 s et propose « Renvoyer » (DATA-03). Un nouveau type de message d'écriture : ajouter son cas, ou le déclarer sans attente avec la raison.

## À éviter

- Mettre un secret (jeton, `playerId`) dans une vue renvoyée à un autre client.
- `innerHTML` avec une saisie d'utilisateur.
- Un état côté client qui anticipe la réponse du serveur.
- Lancer Stryker sans `MUTATE` (voir `CLAUDE.md`).
- Une couleur seule pour porter une information : « ✓ Bonne réponse » et « Ta réponse » sont écrits.
