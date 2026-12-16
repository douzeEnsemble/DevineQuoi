# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Priorité : Renaud et ses proches, une dizaine de joueurs en soirée ou en rallye. Ensuite, toute personne qui arrive en scannant un QR code. L'application doit se comprendre sans explication.

Deux rôles : l'organisateur, qui prépare et dévoile ; le joueur, qui scanne et répond. Les enfants sans smartphone jouent sur le téléphone d'un adulte.

## Product Purpose

Un quiz d'objets réels : un QR code par objet, une question par QR. Chacun répond avec son téléphone, les résultats sont dévoilés plus tard, objet par objet, par l'organisateur.

## Positioning

Un quiz de rallye sans compte, sans application à installer, avec un suspense : on répond maintenant, on sait après.

## Operating Context

Soirée ou rallye dans une maison ou un jardin. Téléphone à la main, devant l'objet, parfois sans bon réseau. L'ordre des questions est libre.

## Capabilities and Constraints

- Une partie : N questions, M réponses par question. Chaque question est un quiz (une bonne réponse) ou un sondage (pas de bonne réponse).
- Après sa réponse, le joueur voit « x % ont répondu comme toi ». Le résultat attend le dévoilement.
- Dévoilement question par question. Une notification arrive sur les appareils ouverts (WebSocket) et sur ceux qui l'ont acceptée pour ce jeu (push web).
- Un pseudo par joueur, retenu sur l'appareil ; « Changer de joueur » pour rejouer avec un autre nom.
- Texte seul. PWA sur GitHub Pages ; Worker Cloudflare + Durable Objects ; TypeScript sans framework.
- Ni compte ni mot de passe : l'organisateur est identifié par un lien secret.

## Brand Commitments

- Nom : DevineQuoi. Domaine : devinequoi.douzeensemble.app.
- Fait partie d'une seule famille douzeEnsemble, reconnaissable d'un produit à l'autre (monogramme, orange de marque, Bricolage Grotesque auto-hébergée, voir le dépôt `Website`).
- Interface en français, ton familier.

## Evidence on Hand

Aucune : pas d'usage, de chiffre ni de retour. Ne rien inventer.

## Product Principles

1. Un objet, un QR, une question.
2. Répondre vite, savoir plus tard.
3. Jouer sans compte, avec un pseudo.
4. Le serveur fait foi : montrer quand une action est en cours.

## Accessibility & Inclusion

Cible : WCAG 2.2 AA. axe-core dans les tests e2e. Thème Auto / Clair / Sombre et réglages d'accessibilité, comme les autres apps.
