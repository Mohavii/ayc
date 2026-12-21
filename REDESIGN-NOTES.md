# Refonte du site public (externe) : notes

Portée : les pages publiques + la page 404. **Le portail n'a pas été touché** (`public/portal/*`, `api/*`, `middleware.js`, `portal.css`).

## Ce qui a changé
- `/` (index) redevient le site de l'association, entièrement redessiné. La page **Youth Impact** est conservée en archive sur `/youth-impact` (noindex) ; `scripts/build.js` pointe désormais vers ce fichier pour le compteur et les billets.
- Pages : index, a-propos, valeurs, strategie, evenements, partenaires, rejoindre, contact, 404. Textes, adresses e-mail, titres et métadonnées d'origine conservés.
- Les anciennes URL `legacy-*.html` restent valides : ce sont maintenant de simples redirections vers les nouvelles pages (le portail et les pages de clubs y renvoient encore). Les anciennes pages sont archivées dans `archive/legacy-site-before-redesign/` (hors déploiement).
- `build.js` remplit maintenant la liste des clubs dans `rejoindre.html` (avant : `legacy-rejoindre.html`). Les marqueurs `CLUB_CARDS_START / END` sont conservés.

## Système visuel
- Polices (auto-hébergées, `public/assets/fonts/site/`) : **Red Hat Display** (titres), **Hanken Grotesk** (texte). Licence OFL.
- Couleurs : bleu de marque + neutres froids, **un seul accent**, aucun jaune. Thème clair et sombre (suit le système ; bouton dans l'en-tête).
- Forme signature : l'arche (la porte du logo). Photos existantes du projet (bichromie bleue).
- Mouvement : arches qui montent, titres révélés mot à mot, texte qui se précise au défilement, compteurs, icônes d'axes qui se dessinent, pile collante sur la page Stratégie, chronologie qui se trace, menu plein écran, transitions entre pages. Tout est coupé si le visiteur a activé « réduire les animations ». Aucun écouteur `scroll`.
- Fichiers : `public/css/site.css`, `public/js/site.js`. `theme.css` / `home.css` sont inchangés (toujours utilisés par les pages de clubs et le portail).

## Page d'accueil (refonte complète, v2)
Idées testées, chacune avec un repli propre :
- **Titre vivant** : les lettres réagissent au curseur (transform + couleur seulement). Au tactile : titre statique.
- **Récit sur la carte 3D** : en défilant, la caméra suit 4 chapitres (2013 Tunis, 2014-2016 la côte, 2017-2019 les liaisons, aujourd'hui). Textes repris de la page À propos. Les positions des clubs sont **indicatives** (annoncé sous la carte). Sans WebGL : les chapitres s'affichent à la suite.
- **Sélecteur des cinq axes** (onglets accessibles au clavier), **valeurs dont la graisse varie au défilement** (navigateurs récents ; sinon statique), **registre du Bureau**, **grandes lignes-liens** qui révèlent une photo au survol (toujours lisibles au tactile).
- Aucune arche ni porte sur cette page.

## Hero (version statique)
Panneau bleu + collage de trois photos, sans animation d'ouverture (l'ancienne intro avec le logo animé a été retirée). Titre, accroche et deux boutons à gauche ; une grande photo et deux photos empilées à droite. Apparition douce au chargement seulement.
**Photos = images entières, recadrées par le code** : `public/assets/img/hero/hero-1.jpg`, `hero-2.jpg`, `hero-3.jpg`. Pour changer une photo, remplacer le fichier en gardant le même nom (n'importe quel format, pas de découpe à faire). Le cadrage se règle avec `--pos:X% Y%` sur chaque `<figure class="h-photo">` dans `index.html` (voir `LISEZ-MOI.txt` dans le dossier).
Le logo vectorisé et l'ancienne intro ne sont plus utilisés.

## Défilement (temporaire)
Les arrêts forcés de défilement (récit 2013, axes, valeurs) sont **désactivés** (`STOPS_ON = false` dans `js/site.js`) : ils empêchaient de remonter vers le haut. Les trois scènes restent épinglées mais le défilement est libre dans les deux sens. Leur refonte vient dans un second temps.

## Audit (règles vercel-web-design-guidelines + design-taste-frontend + redesign-existing-projects)
Corrigés : anneau de focus invisible sur le hero (blocant), animation infinie qui forçait ~40-60 recalculs de style/s à l'arrêt, saut de mise en page du titre au chargement des polices (CLS 0,046 → 0,0003, polices de secours calées sur les métriques), saut de mise en page de la page Rejoindre sur mobile (CLS 0,35 → 0,009), contraste du bouton contour et du texte d'accroche, zone tactile du logo d'en-tête (40 → 44 px), bloc vide au milieu du hero.
À décider : le bouton principal du hero mène à la stratégie ; l'action la plus utile aux élèves est probablement « Trouver mon club » (page Rejoindre).

## Carte 3D de la page Rejoindre
- Vraie carte des gouvernorats en 3D (three.js r147, `js/vendor/three.min.js`, licence MIT) : glisser pour tourner, survol = la région se soulève, clic = la caméra s'approche du gouvernorat (menu « Aller à un gouvernorat » et bouton « Vue d'ensemble » aussi). Code : `js/tunisia-3d.js`.
- Un repère rond par ville comptant des clubs, relié à la recherche et aux filtres. Villes lues depuis `data/clubs/` : un nouveau club dans une ville connue apparaît tout seul (liste des villes : `<script data-tmap-pos>` dans `rejoindre.html`).
- Sans WebGL, une carte 2D prend automatiquement le relais. Données : Natural Earth (domaine public).
- La page Stratégie garde la pile de cartes (une version « portes » a été testée puis retirée).

## Retrait « gouvernance / équipe »
Supprimés : la page Notre Équipe (`/gouvernance` et `/legacy-gouvernance` redirigent vers l'accueil), l'entrée de menu et de pied de page, la section « Bureau Exécutif National » de l'accueil, les boutons « Voir la Gouvernance », la section « Bureau Exécutif Local » des pages de clubs (`scripts/render-club.js`) et les mentions dans les textes (contact, partenaires, formulaire, page Rejoindre). Les données (`data/clubs/*`, portail) ne sont pas touchées : rien n'est perdu, la section peut être remise en place. Les anciennes pages sont dans `archive/`.

## À décider / à vérifier
1. **Page Projets** : l'ancien site affichait 3 événements en faux texte (Lorem ipsum). Ils sont remplacés par un état vide. Un modèle de carte événement est prêt en commentaire dans `evenements.html`.
2. **Formulaire « Ouvrir un club »** : aucun service d'envoi n'est branché (comportement d'origine). La confirmation s'affiche mais rien n'est transmis.
3. (supprimé : l'adresse personnelle ne figurait que sur la page Équipe, retirée.)
4. **Club de test** « sdqsd / qsdqsd » dans `data/clubs/` : il apparaît sur la page Rejoindre. À passer en brouillon ou supprimer.
5. **Photos** : réutilisation des photos du projet Youth Impact. Vérifier l'accord des personnes photographiées pour un usage sur le site permanent.
6. Pages de clubs (`/clubs/...`, générées par `render-club.js`) : non refondues, elles gardent l'ancien style.
7. Carte : Natural Earth fusionne l'Ariana avec Tunis (23 régions au lieu de 24). Une ville non reconnue (ex. le club de test) n'apparaît pas sur la carte.
