---
name: DevineQuoi
description: Un quiz d'objets réels, un intercalaire ocre dans le classeur douzeEnsemble.
colors:
  ocre: "#c58a00"
  ocre-brule: "#8a5d00"
  ocre-brule-nuit: "#d9a441"
  encre: "#05131d"
  encre-nuit: "#e8eaed"
  encre-douce: "#3d4650"
  encre-douce-nuit: "#b4bac2"
  encre-pale: "#6b7480"
  papier: "#ffffff"
  papier-nuit: "#0f1419"
  fond: "#e8ecef"
  surface-nuit: "#182029"
  bordure: "#d5d8dc"
  bordure-nuit: "#3a424c"
  filet: "#eef0f2"
  filet-nuit: "#2a323b"
  erreur: "#b3261e"
  erreur-nuit: "#f2928b"
  focus: "#1d5fbf"
  focus-nuit: "#8fb4f2"
  tuile: "#14110f"
  tuile-encre: "#fffdf9"
  orange-marque: "#fe8a18"
typography:
  display:
    fontFamily: "Bricolage Grotesque, sans-serif"
    fontSize: "3.1rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Bricolage Grotesque, sans-serif"
    fontSize: "1.35rem"
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: "Bricolage Grotesque, sans-serif"
    fontSize: "1.1rem"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  lead:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1.1rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "system-ui, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 700
    lineHeight: 1.6
    letterSpacing: "0.05em"
rounded:
  sm: "0.5rem"
  md: "0.75rem"
  pill: "2rem"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1rem"
  xl: "1.25rem"
components:
  button:
    backgroundColor: "{colors.papier}"
    textColor: "{colors.encre}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "0.45em 1.1em"
    height: "2.75rem"
  button-primary:
    backgroundColor: "{colors.ocre-brule}"
    textColor: "{colors.papier}"
    rounded: "{rounded.pill}"
    padding: "0.6em 1.1em"
    height: "2.75rem"
  card:
    backgroundColor: "{colors.papier}"
    textColor: "{colors.encre}"
    rounded: "{rounded.md}"
    padding: "1.25rem"
  choice:
    backgroundColor: "{colors.papier}"
    textColor: "{colors.encre}"
    rounded: "{rounded.md}"
    padding: "0.6rem 0.9rem"
    height: "3.25rem"
  input:
    backgroundColor: "{colors.papier}"
    textColor: "{colors.encre}"
    rounded: "{rounded.sm}"
    padding: "0.55rem 0.7rem"
    height: "2.75rem"
  badge:
    backgroundColor: "{colors.filet}"
    textColor: "{colors.encre}"
    rounded: "{rounded.pill}"
    padding: "0.15em 0.6em"
  monogram-tile:
    backgroundColor: "{colors.tuile}"
    textColor: "{colors.tuile-encre}"
    rounded: "{rounded.sm}"
    size: "2.5rem"
---

# Design System: DevineQuoi

## Overview

**Creative North Star: "Le classeur à onglets, version ticket de rallye"**

DevineQuoi est l'intercalaire ocre du classeur douzeEnsemble : la page reste neutre, claire ou sombre, et la couleur ne vit que dans l'onglet (barre d'ocre sous le titre, barre de résultat, choix retenu). Par-dessus ce cadre de famille, une signature propre au jeu : le billet de tombola. Les cartes sont des intercalaires à filet d'ocre, comme dans toute la famille ; les cartes de QR sont des billets en pointillés qu'on imprime et qu'on pose près des objets ; les résultats se lisent comme un décompte de suspense, sans effet.

L'interface se tient dans la main, devant un objet, souvent à la lumière d'une soirée. Grandes cibles tactiles (3,25 rem pour une réponse), texte lisible d'un coup d'œil, un seul geste par écran. Les surfaces sont plates au repos : bordures, pointillés et encoches font toute la structure.

DevineQuoi ne ressemble pas à un gabarit SaaS, ni à une appli de quiz télévisuel criarde, ni à un outil d'administration. (Rejets hérités de la famille ; pas d'autres rejets confirmés pour cette app.)

**Key Characteristics:**
- Un seul accent, l'ocre, jamais en grande surface.
- Titres en Bricolage Grotesque très gras, texte en police système.
- Plat : aucune ombre, bordures de 2px ; les cartes ont le filet de tête de la famille, le billet est réservé aux QR et au ticket.
- Boutons pilule ; l'action principale est pleine.
- Thème Auto / Clair / Sombre et trois réglages d'accessibilité indépendants (texte plus grand à 125 %, contraste élevé, animations réduites), réunis dans un dialogue en haut à droite.

## Colors

Un classeur neutre où l'ocre marque l'onglet ; l'orange de marque reste au monogramme.

### Primary
- **Ocre** (#c58a00) : barre sous le titre, barre de répartition. Décoratif seulement, jamais pour du texte.
- **Ocre brûlé** (#8a5d00 en clair, #d9a441 en sombre) : tout ce qui doit se lire ou se toucher : bouton principal, liens, bordures actives, cases cochées. Passe à #6b4800 (clair) ou #e6c27a (sombre) en affichage adapté.

### Neutral
- **Encre** (#05131d / #e8eaed) : texte. **Encre douce** (#3d4650 / #b4bac2) : texte secondaire. **Encre pâle** (#6b7480) : indications, remplacée par l'encre douce en affichage adapté.
- **Fond** (#e8ecef / #0f1419) : la page ; gris froid, pas crème, pour que les billets se détachent. **Papier** (#ffffff / #0f1419) et **surface** (#ffffff / #182029) : cartes, champs, billets.
- **Bordure** (#d5d8dc / #3a424c) et **filet** (#eef0f2 / #2a323b) : séparations et fonds de pastille.
- **Erreur** (#b3261e / #f2928b), **focus** (#1d5fbf / #8fb4f2).
- **Tuile** (#14110f, encre #fffdf9) : tuile du monogramme, identique dans les deux thèmes ; le « E » est en orange de marque (#fe8a18).

### Named Rules
**The Onglet Rule.** L'ocre est la seule couleur de la page ; on l'emploie en barres, tampons et remplissages, et le texte qui doit se lire passe en ocre brûlé.

**The Two Inks Rule.** Tout choix de couleur a deux valeurs, jour et nuit ; aucune couleur n'est écrite en dur hors tuile du monogramme et fond blanc des QR.

## Typography

**Display / Headline Font:** Bricolage Grotesque (auto-hébergée, graisses 200 à 800, repli sans-serif). **Body Font:** police système.

Des titres qui ont du caractère, un texte qui s'efface.

### Hierarchy
- **Display** (800, 2 à 3,1 rem fluide, interligne 1.05, approche -0,03 em) : titre de page (h1), suivi d'une barre d'ocre de 3,5 rem par 0,4 rem (`h1::after`), la même pour un titre long comme une question.
- **Headline** (700, 1,35 rem) : titres de section (h2).
- **Title** (700, 1,1 rem) : sous-titres (h3).
- **Body** (400, 1 rem, 1.6) ; **Lead** (1,1 rem, encre douce) : introduction d'écran.
- **Label** (700, 0,8 rem, capitales, 0,05 em) : étiquettes courtes en capitales (le tampon « Réponse enregistrée »). Pas de surtitre au-dessus d'un titre : le contexte (« Question 2 sur 5 · titre de la partie ») se lit sous le titre.
- **Échelle réellement utilisée, en plus des rôles ci-dessus :** 1,5 rem (numéro de billet), 1,4 rem (code de partie), 1,15 rem (monogramme, verdict), 0,95 rem (légende de billet), 0,9 rem (aide), 0,85 rem (pied de page).

## Layout

Une colonne centrée de 44 rem au plus, marge de 1 rem ; l'en-tête et le pied de page suivent la même colonne. À partir de 60 rem, la préparation d'une partie passe à 64 rem en deux colonnes : liste des questions à gauche, éditeur à droite. Rythme par pas de 0,25, 0,5, 0,75, 1 et 1,25 rem. Les cartes se suivent à 1,25 rem, les éléments de liste à 0,5 ou 1 rem. La planche de QR est une grille `auto-fill` de colonnes de 12 rem au moins. Pas de point de rupture : tout est fluide.

## Elevation & Depth

Plat. La profondeur vient des bordures, du fond gris sous les billets blancs et des encoches, jamais d'ombres. Seule la tuile du monogramme porte un cerclage (`0 0 0 1px` bordure). Les éléments fixes (message de statut sous l'en-tête, bannière PWA) se distinguent par une bordure de 2px ocre brûlé. Les réglages d'affichage sont dans l'en-tête, en haut à droite.

### Named Rules
**The Flat Rule.** Aucune ombre portée : si un élément doit se détacher, il prend une bordure.

## Shapes

Trois rayons : 0,5 rem (champs, résultats, tuile), 0,75 rem (cartes, choix, bannières), pilule 2 rem (boutons, pastilles, barres), rond pour les boutons de réglage. Les QR sont posés sur un carré blanc arrondi, et les cartes de la planche ont une bordure en pointillés de 2px (le billet à découper).

## Components

### Buttons
Pilule, 2px de bordure, hauteur minimale 2,75 rem. Par défaut : surface, encre, bordure neutre ; au survol la bordure passe en ocre brûlé. **Principal** : fond et bordure ocre brûlé, texte `on-accent` (blanc en clair, #0f1419 en sombre) ; au survol, mélange à 85 % avec l'encre. Désactivé : opacité 0,6. Variante ronde (2,75 rem) pour les réglages.

### Cards
Bordure de 1px, filet supérieur de 4px à l'ocre, fond teinté d'ocre à 10 % sur la surface, rayon 0,75 rem, marge intérieure de 1,25 rem. Le titre h2 de la carte fait 1,3 rem, 800. Le billet à souche et encoches n'existe plus sur les cartes. Variante « lien d'organisateur » : bordure pleine de 2px en ocre brûlé et fond teinté d'ocre à 10 % (jamais un filet d'un seul côté), toujours repliée en `details` juste sous le code de la partie, avant comme après le démarrage.

### Inputs
Bordure de 2px, rayon 0,5 rem, hauteur 2,75 rem au moins, étiquette en gras au-dessus. Cases à cocher de 1,4 rem, `accent-color` ocre brûlé (les réponses du joueur ont leur propre composant, plus bas).

### Choice (réponse du joueur)
Grande cible de 3,5 rem (texte 1,1 rem, 600), bordure de 2px, rayon 0,75 rem, lettre A, B, C dans un rond de 2 rem (compteur CSS). Le radio natif reste dans le DOM, invisible et focalisable ; le focus entoure la ligne. Coché : la ligne se remplit d'ocre brûlé, texte `on-accent`, la lettre s'inverse.

### Results
Ligne bordée de 1px (2px pour la bonne réponse et la mienne, seules à prendre du poids), libellé et décompte tabulaire, piste pilule de 0,75 rem (couleur filet) et barre ocre dont la largeur suit la part (transition 0,3 s) : à 0 %, la piste reste visible. Bonne réponse : bordure ocre brûlé et pastille.

### Badge
Pastille sur fond teinté d'encre à 10 %, 0,85 rem en gras.

### Monogram (signature)
Tuile 2,5 rem presque noire, « d » clair et « E » orange de marque, lettres serrées (-0,06 em), à côté du nom en Bricolage Grotesque 800.

### QR card (signature)
Billet à bordure en pointillés, QR centré sur fond blanc, numéro en grand (Bricolage Grotesque 800, 2 rem), séparé du QR par une déchirure en pointillés, « Scanne pour répondre » dessous ; le texte de la question est facultatif (case « Imprimer aussi le texte des questions », décochée par défaut). Ne se coupe pas entre deux pages à l'impression. À l'impression, tout le décor disparaît et la bordure passe en noir.

### Ticket (signature)
« Réponse enregistrée » : billet à bordure en pointillés de 2px en ocre brûlé, fond teinté d'ocre à 10 %, tampon incliné de 3° (étiquette en capitales, bordure de 2px). Le verdict reprend ce tampon en grand (1,2 à 1,6 rem fluide, bordure de 3px, double cadre : `outline` de 2px à 4px du bord) avec deux formes : plein et ocre brûlé pour « Bonne réponse », barré, en pointillés et incliné à l'inverse pour « Raté » ; jamais deux mots seuls pour deux issues. Il remplace tout message système pendant l'attente du dévoilement.

### Suppression de la partie
Un panneau « Supprimer », à part des réglages (brouillon : sous « Dupliquer » ; partie démarrée : dernier de l'onglet Réglages). Une phrase dit ce qui disparaît (la partie, ses questions, les réponses de tous) et que les QR imprimés ne mènent plus nulle part ; le bouton « Supprimer la partie » passe par la confirmation en deux temps (« Confirmer : supprimer la partie »). Ensuite l'organisateur voit « Partie supprimée » ; les joueurs connectés voient « Partie introuvable », sans nouvelle tentative de connexion.

### Disclosure
Les blocs repliables (`details`) montrent un chevron dessiné en CSS (bordure de 2px en ocre brûlé), qui pivote à l'ouverture.

### Status, banner, preferences
Message de statut fixe en bas au centre (visible seulement s'il a du texte), bannière PWA en haut. Les réglages d'affichage sont un bouton rond de 2,75 rem en haut à droite, dans l'en-tête, qui ouvre un dialogue « Apparence et accessibilité » : trois segments Auto / Clair / Sombre et trois cases : « Texte plus grand », « Contraste élevé », « Réduire les animations ». Chaque choix s'applique tout de suite ; Échap, la croix et le fond ferment, le focus revient au bouton.

## Do's and Don'ts

### Do:
- **Do** passer le texte et les actions en ocre brûlé (#8a5d00 / #d9a441) ; garder l'ocre #c58a00 pour les filets, soulignements et barres.
- **Do** garder des cibles tactiles d'au moins 2,75 rem, 3,25 rem pour une réponse.
- **Do** fournir chaque couleur en jour et en nuit, et une valeur en contraste élevé.
- **Do** montrer un état de chargement quand une action attend le serveur (le serveur fait foi).
- **Do** demander une confirmation en deux temps, toujours au même gabarit « Confirmer : <action> », pour tout geste définitif (valider une réponse, dévoiler, exclure, supprimer) : 4 secondes côté organisateur (un double appui de moins de 0,4 s est ignoré côté joueur), 8 côté joueur, avec une annonce si le délai expire.
- **Do** isoler les actions irréversibles de l'organisateur sous « Fin de soirée », loin de ce qui sert pendant la soirée.
- **Do** faire dire à chaque bouton ce qu'il fait ; un réglage garde son nom et son état visibles.

### Don't:
- **Don't** ajouter d'ombre portée ni de dégradé.
- **Don't** utiliser l'ocre #c58a00 pour du texte sur fond clair (contraste insuffisant).
- **Don't** utiliser l'orange de marque (#fe8a18) ailleurs que dans le monogramme.
- **Don't** poser un surtitre au-dessus d'un titre.
- **Don't** insérer du texte saisi par `innerHTML` (voir CLAUDE.md) ni animer quand « Réduire les animations » est coché ou en mouvement réduit.

## Ajouts de la 5e passe
- Le bouton armé d'une confirmation montre son décompte : contour de 3px et barre de 4px qui se vide sur la durée du délai.
- Le classement ne compte que les joueurs qui ont répondu ; une égalité se dit « ex æquo », jamais départagée à l'alphabet.
- Le lien d'organisateur s'ouvre à la première arrivée tant qu'on ne l'a pas copié, partagé ou replié ; un bandeau (bordure de 2px, fond ocre à 10 %) signale les résultats dévoilés ailleurs jusqu'à ce qu'on les ait vus.
- Administration en soirée : la prochaine question à dévoiler a seule le bouton plein, deux colonnes (questions, salle) à partir de 60 rem, « Tout dévoiler » disparaît une fois tout dévoilé.
- Tailles ajoutées pour le tampon de verdict (clamp 1,2 à 1,6 rem) et le code de partie sous les QR (0,85 rem) : listées ici, signalées par le détecteur.

## Ajouts de la 6e passe
- Le « Raté » garde la forme en pointillés et l'inclinaison inverse, sans trait barré (un mot barré se lit « annulé ») ; les deux tampons ont la même largeur minimale. Le rang en fin de partie reprend le tampon plein (« Tu es 1er sur 2 »).
- Les pastilles de bilan reprennent le tampon en petit : pleine pour « Réussie », en pointillés pour « Ratée ».
- Le classement est une liste sans puces, avec le rang dit en toutes lettres (« 2e ex æquo ») ; jamais de numérotation qui contredit une égalité.
- L'unique bouton plein de l'administration en soirée est la barre du bas (« Question N : montrer le résultat »), collante ; les cartes n'ont que des boutons secondaires. En brouillon, « Ajouter la question » n'est plein que sans question.
- Le lien d'organisateur s'ouvre seulement sur une partie vide, tant qu'on ne l'a pas copié, partagé ou replié.
- Le bandeau « Résultat dévoilé » est lui-même le lien (une cible de 44 px) ; le message de statut du bas devient muet (lecteurs d'écran seuls) quand la page affiche déjà l'information.
- Après la confirmation d'une réponse, le bouton dit « Envoi de ta réponse… » ; sans nouvelle du serveur au bout de 8 s, il redevient actif et le dit.

## Ajouts de la 7e passe
- Le lien d'organisateur s'explique en une phrase (« Seule clé de la partie : perdue, tu perds la main »). « Démarrer la partie » et « Imprimer » sont sous la liste des questions, avant l'éditeur, avec leur message d'erreur.
- Une question peut dire où est l'objet (facultatif, 60 caractères, jamais montré aux joueurs) : visible dans l'admin et imprimé sur son billet. En brouillon, on peut aussi monter et descendre les questions.
- Après le démarrage, une question se corrige (« Corriger ») tant que personne n'a répondu et que son résultat n'est pas dévoilé. « Rouvrir ses réponses » efface les réponses d'un joueur aux questions encore cachées.
- Le bouton armé d'une confirmation n'est pas remis à zéro par l'arrivée d'une vue : la vue est gardée et affichée dès que l'armement tombe ; les blocs dépliés le restent.
- La barre du bas de l'organisateur est posée sur un fond (bordure de 1px) pour ne pas se mêler au texte qu'elle recouvre : « Dévoiler la question N », puis « Confirmer : question N ».
- Écran du pseudo : un coup d'œil de spectateur dit quelle partie on rejoint, ou signale qu'elle n'existe pas. L'accueil explique un code invalide sous le champ.
- Fin de partie : le tampon de rang ouvre la page (plein pour la 1re place, simple contour ensuite) ; les égalités se disent « à égalité ». La liste des questions reprend « Question N », comme le QR code ; une seule pastille par ligne.
- Le bandeau de dévoilement s'ouvre sur un petit tampon. « Passer le téléphone à un autre joueur » est sur le billet ; « Changer de joueur (tu es X) » nomme le joueur courant.
- Les trois réglages d'accessibilité sont des cases à cocher nommées : leur état se voit et se lit. Les barres de résultat sont en ocre brûlé (contraste ≥ 3:1). Plancher du tampon de verdict : 1,2 rem (clamp 1,2 à 1,6 rem).

## Ajouts de la 8e passe
- Barre du bas de l'organisateur : masquée pendant qu'un formulaire est ouvert et pendant qu'un autre bouton est armé. La prochaine question n'a plus de « Dévoiler » sur sa carte (badge « Prochaine à dévoiler »), la barre s'en charge.
- « Corriger » ramène le regard à la carte quand on enregistre ou qu'on annule. Après Monter / Descendre, le focus revient sur le même geste. Monter et Descendre forment un seul groupe ; Supprimer reste à part.
- Le formulaire d'ajout reste ouvert après un ajout, mais propose « Fermer » tant qu'il est vide. « Où est l'objet ? » est replié.
- Brouillon : une ligne d'étape (« Étape 1 sur 4 … ») remplace la liste ; on dit que l'ajout est impossible après le démarrage. La planche d'impression prévient que les numéros suivent l'ordre actuel.
- « Effacer ses réponses » remplace « Rouvrir ses réponses » ; le joueur en est prévenu à voix haute. Classement admin muet jusqu'au premier quiz dévoilé.
- Dévoilement côté joueur : le bandeau est collé en bas de l'écran, sous la page, et ne pousse plus rien. Le grand tampon est réservé à « Bonne réponse » et « Raté » ; un sondage ou une absence de réponse prend le tampon ordinaire. Le rang garde « 1er » en minuscule (suffixe en exposant).
- Typographie : espace insécable avant ? ! ; : dans les textes de question (`fr()`).
- Un titre long a son filet sous le bloc, pas un soulignement par ligne. Les liens seuls sur une page ont une cible de 44 px.
- Thème : trois boutons visibles (Auto, Clair, Sombre) au lieu d'un cycle ; réglages en deux colonnes.
- Un second appui trop rapide sur la validation relance le décompte ; l'armement d'un bouton est annoncé aux lecteurs d'écran. Le code invalide s'explique entre le champ et le bouton, et l'erreur s'efface à la correction.
- Répartition des résultats : le compte est sur la ligne du libellé.

## Ajouts de la 9e passe
- Admin démarrée : une question dévoilée tient en une ligne (« Bonne réponse : X ») ; sa répartition et son QR code restent derrière « Résultats et QR code », comme pour les autres. « Dévoiler » figure sur chaque carte non dévoilée ; la barre du bas n'est que le raccourci vers la prochaine. Plus d'« Effacer ses réponses » quand tout est dévoilé.
- Brouillon : « Imprimer » précède « Démarrer ». Chaque carte garde « Modifier » et le groupe Monter / Descendre ; « Copier » et « Supprimer » sont derrière « Autres actions ». « Où est l'objet ? » a son chevron. L'éditeur d'une correction nomme la question (« Modifier : … »).
- « Inviter des joueurs (lien et QR code) » remplace « Lien et QR code de la partie », pour ne pas le confondre avec le lien d'organisateur.
- Joueur : une seule pastille d'état (« À répondre »), la ligne de la liste est entièrement cliquable ; le score dit « sur N quiz » et l'en-tête compte les questions répondues. Un raté prend la couleur d'erreur (tampon et pastille en pointillés). L'avis « l'organisateur a rouvert ta réponse » reste en haut de page jusqu'à ce qu'on ait répondu de nouveau. Un pseudo vide s'explique sous le champ, en français.
- Réglages d'affichage : repliés derrière « Affichage : thème et texte adapté ». La barre du bas de l'organisateur touche le bas de l'écran (coins arrondis en haut seulement). Après une confirmation, l'invitation à confirmer est retirée de la zone d'état.
- Gardés tels quels : bandeau sticky (en bas seulement quand la page dépasse l'écran), « Passer le téléphone » et « Changer de joueur » (un seul contrôle, deux entrées), « Organiser » avant « Rejoindre » (les joueurs arrivent par QR), pourcentage avant dévoilement (déjà soumis à un seuil de 2 réponses).

## Ajouts de la 10e passe
- Admin démarrée : aucune action affichée sur la carte ; « Corriger », « Fermer les réponses » et, pour une question hors ordre, « Dévoiler » sont derrière « Autres actions ». La barre du bas dit combien de joueurs ont répondu à la prochaine question. Plus de « aucun joueur » répété sur chaque carte.
- Les gestes par joueur (« Effacer ses réponses », « Exclure ») nomment le joueur : `aria-label` au repos, libellé armé (« Confirmer : exclure Max »).
- Brouillon : une ligne d'étapes numérotées (1 Questions · 2 Imprimer · 3 Démarrer · 4 Dévoiler) avec l'étape en cours soulignée d'ocre.
- Joueur : « Question suivante » est un bouton secondaire ; « Passer le téléphone » est un lien-texte. Le formulaire de réponse a son message (« Choisis une réponse. »), pas la bulle du navigateur. Le bandeau de dévoilement : tampon, puis la question sur sa ligne, sans « : ».
- Fin de partie : le tampon de rang dit « Tu es 1er sur 4 » ; l'égalité est dite à côté, avec les noms. Ma ligne du classement a la forme d'un billet en pointillés. Dans la répartition, seule la barre de la bonne réponse est pleine.
- Thème : « Auto », « Clair », « Sombre » ; ce que l'appareil impose en Auto est dit en infobulle. Un champ en erreur prend la couleur d'erreur (`aria-invalid`). L'accueil n'est plus défilé à l'arrivée (`focus` sans défilement).
- Gardé tel quel : formulaire d'ajout ouvert après un ajout (on enchaîne les objets), donc « Démarrer » descend avec la liste.

## Ajouts de la 11e passe
- Étapes du brouillon : pastilles numérotées (fait : contour ocre brûlé, en cours : pastille ocre pleine, à venir : contour discret), plus des liens soulignés.
- Admin démarrée : la question à dévoiler en premier a un cadre ocre (`is-next`). Le repli de chaque carte dit ce qu'il contient (« Corriger, fermer », « Fermer, dévoiler »…) et n'existe que s'il contient un geste ; en brouillon : « Copier, supprimer ».
- Barre du bas : elle dit la conséquence (« Dévoiler montre le résultat aux joueurs et ferme les réponses. ») ; la page garde de quoi défiler sous elle.
- Joueur : « Toutes les questions » est le bouton, « Question suivante » un simple lien (l'ordre est libre, chaque question tient à un objet). La consigne « appuie de nouveau » est effacée dès que la réponse part.
- Lieu de l'objet : le champ dit qu'il est imprimé sur la carte du QR code, jamais montré dans les questions. Accueil : l'amorce explique le parcours (scanner, répondre, découvrir au dévoilement). « Démarrer » dit qu'il fige la liste.
- Répartition : le gras va à la bonne réponse, pas à la mienne.
- Écartés : pourcentage dès 2 réponses (décision de la 9e passe), bandeau de dévoilement sous la page, saisie en lot et type de question en boutons (nouvelles fonctions), tailles de police hors rampe (cosmétique), toast sur le classement.

## Ajouts de la 12e passe
- Étapes : une seule étape en cours à la fois (sans question : « Questions » ; avec : « Imprimer ») ; l'étape faite est pleine ocre brûlé. Deux par ligne sous 400 px.
- Cartes de l'admin démarrée : la bonne réponse se lit sans rien ouvrir. Un seul repli, « Plus d'actions », qui n'existe que s'il contient un geste. L'état (ouvert, fermé, dévoilé) a sa propre pastille : contour, pointillés, pleine.
- La section irréversible s'appelle « Terminer la partie » (plus « Fin de soirée », qui s'affichait avant le début).
- Défilement : `scroll-padding-bottom` laisse la place de la barre du bas au focus clavier.
- Éditeur : après un ajout, le formulaire revient sur « Quiz ».
- Un lien de l'application tronqué ou abîmé (`#/q/ZZZZZZ/abc`) le dit au-dessus de l'accueil, au lieu d'arriver sur l'accueil sans un mot.
- Accueil du joueur : une ligne de déroulé sous le champ du pseudo. Planche d'impression : « Titre de la partie · CODE » sur chaque carte.
- Dévoilement côté joueur : le bandeau garde sa place sous la page (il ne pousse rien), plus présent et il arrive en tampon, sans animation si le mouvement est réduit.
- Un champ en erreur le reste au focus ; la bordure des lignes de résultat est réservée partout, le texte ne bouge plus.
- Écartés : un écran de dévoilement dédié ou pris au focus (il volerait la saisie en cours), pourcentage dès 2 réponses, bandeau « Voir la liste » (c'est l'alerte), gestes par joueur repliés, « Partager mon score », nom effectif des doublons (« Léa 2 »), page « Partie introuvable » avec champ code.

## Ajouts de la 13e passe
Écrite après coup d'après `src/style.css` et `src/views/admin.ts` : l'administration d'une partie démarrée tient en trois onglets.
- **Trois onglets** « Questions », « Joueurs », « Réglages », dans une barre `nav.tabs` fixée en bas de l'écran (3,5 rem, trois colonnes). L'onglet courant (`aria-current="true"`) passe en ocre brûlé avec un filet d'ocre de 3px en haut. Les panneaux inactifs sont `hidden` ; l'onglet choisi est retenu d'un rendu à l'autre. Au-dessus des onglets : titre, code de la partie et progression (« Dévoilées : N sur M », une `progress` de 0,6 rem, ocre brûlé).
- **Fond teinté.** Quand la page contient un panneau, le fond se teinte d'ocre à 5 % (`body:has(.panel)`) et les aides reprennent l'encre douce pour garder 4,5:1. La 14e passe a rendu ce fond gris froid sur toute l'app ; la teinte reste en plus sur cet écran.
- **Panneau** (`.panel`) : surface, bordure de 1,5px, rayon de 1rem (0,75 rem depuis la 14e passe), marge intérieure 1 × 1,1 rem, titre h2 de 1,1 rem. Dans un panneau, les éléments d'une liste sont séparés par un filet de 1px, sans bordure autour. Un éditeur placé dans un panneau n'ajoute ni filet ni marge.
- **Barre « Dévoiler »** : fixée juste au-dessus des onglets (`bottom: 3,5rem`), pleine largeur, sans arrondi ni bordure latérale. En brouillon, la barre « Démarrer » reste visible même quand un formulaire est ouvert, pour enchaîner les questions sans la perdre.
- **Défilement.** La page garde 9 rem de marge sous le contenu, et `scroll-padding-bottom` vaut 12 rem : le focus clavier ne passe jamais sous les onglets ni sous la barre. Le pied de page et les réglages d'affichage gardent 3,5 rem de marge pour la même raison.
- **Cartes de question** dans un onglet : marge intérieure réduite (1 rem), titre h3 de 1,05 rem, repli de détails sans marge haute.

## Ajouts de la 14e passe
Refonte visuelle en CSS seul (`src/style.css`) : le DOM et les tests de structure ne changent pas. Les passages d'ensemble ci-dessus (principes, couleurs, typographie, cartes, réponses, QR) ont été réécrits pour la refléter ; les passes 5 à 12 gardent leur texte d'origine, où « filet » et « soulignement » parlent de l'ancien décor. La 13e passe (écran de la partie en trois onglets) est dans `style.css` mais n'a pas de section ici.
- **Le billet de tombola (remplacé sur les cartes par le filet de tête, voir « Ajouts de l'alignement famille »).** Une carte qui s'ouvre sur un titre h2 est un billet : une souche de 3,5 rem pour le titre, une ligne de déchirure en pointillés de 2px, deux encoches perforées (disques de 0,6 rem découpés par `mask` aux deux bords, à la hauteur de la déchirure). Les cartes qui s'ouvrent sur un h3 (questions de l'administration) n'ont plus de filet d'ocre : bordure de 1px, rayon de 0,75 rem, rien d'autre. Les encoches coupent la bordure à cet endroit, c'est voulu.
- **Fond de page.** `--bg` passe à #e8ecef en clair (gris froid, volontairement pas crème) pour que les billets blancs se détachent ; le thème sombre est inchangé. Le pied de page prend l'encre douce (l'encre pâle n'atteint pas 4,5:1 sur ce fond).
- **Titres.** h1 de 2 à 3,1 rem (fluide), 800, interligne 1.05, approche -0,03 em. Le soulignement et le filet sous le bloc cèdent la place à une barre d'ocre de 3,5 rem par 0,4 rem sous le titre (`h1::after`), aussi pour une question. Les h2 de billet font 1,3 rem en 800.
- **Réponses lettrées.** Chaque choix porte sa lettre (A, B, C…) dans un rond de 2 rem, compteur CSS sur `fieldset.choices` ; le radio natif reste dans le DOM, invisible mais focalisable, et le focus entoure la ligne. Le choix retenu se remplit en ocre brûlé (texte `on-accent`), la lettre s'inverse : le geste est un coup de tampon. Hauteur minimale 3,5 rem, texte 1,1 rem.
- **Tampon de verdict** : double cadre (`outline` de 2px à 4px du bord, de la couleur du tampon ; ocre brûlé pour « Bonne réponse », qui est plein).
- **Résultats** : piste de 0,75 rem, libellé à 1,05 rem. **Billets de QR** : une déchirure en pointillés sépare le QR de la légende, numéro à 2 rem. À l'impression, fond blanc.
- **Boutons** en 700 ; le bouton plein à 1,05 rem. Monogramme à 1,2 rem. Chapô de l'accueil à 1,2 rem, 34 rem au plus.
- **Vérifié** : 564 tests unitaires et 25 tests e2e, dont axe-core en clair, en sombre et en affichage adapté. Captures regardées à 390 px : accueil (clair et sombre), question, administration (brouillon et partie démarrée), page du joueur après réponse. Pas regardés : administration en sombre, onglet Joueurs, planche de QR, impression.
- Écartés : un en-tête noir pleine largeur (gabarit courant, et il casse la règle « la page reste neutre »), des ombres sous les billets (The Flat Rule), des encoches sur toutes les cartes (sans souche, elles ne disent rien).

## Ajouts de l'alignement famille
- Les cartes reprennent le filet de tête de 4px et la teinte à 10 % de l'ocre ; le billet à souche et encoches est retiré des cartes, il reste aux QR et au ticket de réponse.
- Les réglages passent en haut à droite, dans un dialogue unique (thème et affichage adapté).
- L'ancien « Affichage adapté » est découpé en trois réglages indépendants, comme dans les autres applications : `data-large-text` (125 %), `data-high-contrast`, `data-reduce-motion`. Ils sont enregistrés ensemble en JSON sous `dq:a11y` ; l'ancienne valeur « true » est lue comme les trois réglages activés.
