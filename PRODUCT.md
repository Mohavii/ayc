# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: students in Tunisian collèges, lycées and universities who want to find the YOUTH CLUB in their school, or start one where none exists (confirmed by the owner, 2026-12-13). They arrive mostly on phones, often from a school friend or social post, and decide quickly whether this is for them.

Secondary: partners and funders (public, private, associative) deciding whether to support the network, and school staff curious about a club in their establishment.

## Product Purpose

The Association YOUTH CLUBs (AYCs) is a Tunisian non-profit, recognised by the State, that coordinates a network of YOUTH CLUBs set up inside educational establishments. The public site explains what a club is, shows the network, and sends students to join or open a club (rejoindre page, "Ouvrir un club dans mon école" form). Success: a student finds their club or files the opening form; a partner gets in touch.

## Positioning

Student-run clubs (confirmed by the owner): each YOUTH CLUB is founded and run by students inside their own school, and the association coordinates and regulates them nationally on principles of transparency and democracy. The origin is a student initiative: a TEDx conference organised by Lycée Sadiki students in 2013.

## Operating Context

Static HTML/CSS/JS site with no build step, served from `public/`. Shared `css/site.css` and `js/site.js` on every page; the homepage adds `css/accueil.css` and `js/accueil.js`. A Three.js Tunisia map (`js/tunisia-3d.js`, `js/three.min.js`) is used on the homepage story and on the rejoindre page. A chat widget (`chat-widget.js`) sits bottom-right on every page. Links are extensionless (`rejoindre`, `a-propos`), resolved by the production host. Language: French.

## Capabilities and Constraints

- Five strategic axes: La Scolarité, L’Éducation Formelle, La Santé, La Citoyenneté, La Vie Active.
- Five values, the "5H" (Honneur first; full list on valeurs.html).
- History chapters: 2013 TEDx and Sadiki YOUTH CLUB; 2014–2016 spread (Lycée Pilote Menzah 8, then about fifteen clubs between Tunis and Sfax); 2017–2019 the association is founded; today the Statut and Règlement make it operational nationally.
- Join flow lives on rejoindre.html (club finder, 3D map, opening form at `#ouvrir`).
- Homepage hero (CARE-style photo hero with rotating axis word) is fixed and out of scope for redesigns unless the owner says otherwise.
- Light theme only on every page (owner decision, 2026-12-13).
- Motion must stay smooth on modest phones; the homepage 3D map was judged too laggy (2026-12-13).

## Brand Commitments

Name "Association YOUTH CLUBs" / "AYCs" / "YOUTH CLUB" (capitalised as written). Logo files in `public/assets/logos/`. Navy brand blue (#0B2252 / #245DAB), the arch shape from the logo, the five axis colours, and the orange primary button already in the hero. Students are addressed with "tu", partners with "vous".

## Evidence on Hand

- Club list on rejoindre.html: Lycée Ibn Abi Dhiaf and Lycée Pilote Mannouba (Mannouba); Lycée Belgesm, Lycée Elhay, Lycée Pilote Sekiet Ezzit (Sfax); Lycée Hrairia 2, Lycée Menzah 9, Lycée Pilote Bourguiba (Tunis). One junk test card ("sdqsd") is in that list.
- Homepage figures: 2013 (TEDx at Sadiki), 15+ clubs, 5 axes, 5H values.
- Photos: `public/assets/img/` (600–640 px wide, soft when full-bleed). Larger photos not provided.
- Not provided: an official one-line mission sentence, testimonials, member counts, partner names or logos. Do not invent them.

## Product Principles

1. Students first: every section should help a student see themselves in a club and act.
2. Show the clubs, not the institution: the network of student-run clubs is the proof.
3. Only real facts: no invented numbers, quotes or partners.
4. Fast on a phone before impressive on a desktop.

## Accessibility & Inclusion

Respect prefers-reduced-motion everywhere; anything that moves on its own can be paused; keyboard access to all controls; French-language content with correct typography.
