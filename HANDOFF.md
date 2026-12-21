# Handoff — Portfolio de Gaspard Bayle

_État au 21 décembre 2026 · `main` = `837cd62` (PR #14 mergée)_

## En bref

- **Site** : https://gasdrago.github.io/portfoliogas2/
- **Dépôt** : `Gasdrago/portfoliogas2`
- **Stack** : site statique en Astro 7, plus Three.js pour une seule section (la Démarche). Node ≥ 22.12.
- **Langue** : tout le site est en français.
- **Déploiement** : automatique sur GitHub Pages à chaque push sur `main`, par `.github/workflows/deploy.yml` avec `BASE_PATH=/portfoliogas2`.
- **Commandes** : `npm run dev` (port 4321), `npm run build` (lance `astro check` puis le build ; doit finir avec 0 erreur), `npm run preview`.
- **Graphify** : le dépôt y est indexé (`Gasdrago/portfoliogas2`) pour explorer le code. Vérifier que le `commitSha` renvoyé correspond bien au HEAD.

## Façon de travailler

- Le propriétaire s'appelle Gaspard. Il écrit en français, souvent brièvement : il faut répondre en français.
- Pour chaque demande : travailler sur une branche `claude/…`, vérifier visuellement avec Playwright (Chromium préinstallé), puis créer la PR et la merger sur `main` **quand il le demande**. Il l'a demandé à chaque fois jusqu'ici, mais il faut que ce soit explicite.
- Les PR se gèrent par `gh api` en REST. GraphQL est refusé, donc `gh pr …` ne marche pas.
- Règle de contenu (écrite en tête de `src/data/*.ts`) : **ne rien inventer**. Chiffres, résultats, rôles et dates viennent du CV ou des dossiers de projet, sinon on ne les écrit pas.
- **Visuels** : Gaspard ne veut plus d'images générées par ChatGPT. Il veut des rendus Blender (ou ses propres visuels).

## Architecture

```
src/
  data/site.ts        identité, email, CV, formation, disponibilité (source : CV)
  data/projects.ts    6 projets (Project[]) + getProject / getNextProject ; otherProjects = []
  data/lab.ts         séries du Lab (typographie, 3D, illustration)
  pages/              index, projets/ (index + 6 études), a-propos, lab, 404, prototypes/
  components/         partagés : Figure, ProjectCard, SiteHeader/Footer, Demarche, DoubleDiamond…
  components/case/    blocs d'étude de cas : CaseSection, Quotes, BarChart, Stats, Annotated, Cards…
  layouts/            Base (SEO, header, footer), CaseStudy
  scripts/            révélations, header, curseur, lightbox, preview au survol
  scripts/demarche/   scène Three.js : stage.ts (Stage, Sculpture.setProgress), threads.ts, blocks.ts
  styles/tokens.css   design tokens ; base.css : reset et primitives
public/cv/gaspard-bayle-cv.pdf   le CV téléchargeable
sources/video/        vidéos sources non publiées (dont main-levee.mp4, le film Blender Renault)
scripts/crops.mjs     régénère les recadrages de src/assets/crops
```

**Design system**
- Couleurs : papier `#f1efea`, encre `#111110`, un seul accent orange `#ff4f1a`. Un thème par projet via `[data-theme]`.
- Polices : Instrument Sans (structure), Instrument Serif italique (la voix du designer), JetBrains Mono (métadonnées).
- Toutes les animations sont coupées sous `prefers-reduced-motion`.

## Contenu actuel

**Accueil**, dans l'ordre :
1. Hero.
2. **(01) Démarche** : une sculpture de fils en 3D qui change d'état au défilement. Les quatre temps renvoient chacun à un projet : Observer → INRAE, Définir → Renault, Explorer → Mobotix, Éprouver → Comp-AI-gnons.
3. **(02) Projets** : deux colonnes, « Conseil & innovation » et « Produit & prototype ».
4. **(03) Lab**.

**Études de cas** (`slug` · client · titre · année) :

| slug | client | titre | année |
| --- | --- | --- | --- |
| `renault-center-view` | Renault | Main levée (copilote IA) | 2024 |
| `la-poste` | La Poste | Post-it (assistant IA) | 2025 |
| `earth-to-earth` | Earth to Earth | EvoBIM | 2025 |
| `mobotix-sun-scan` | Mobotix | Sun Scan | 2023 |
| `manuels-scolaires-numeriques` | Région Île-de-France | Manuels scolaires numériques (Comp-AI-gnons) | 2025 |
| `inrae` | INRAE | Technologies à portée de main | 2025 |

**À propos** : alignée sur le CV de décembre 2026. Elle contient :
- le double diplôme CY Tech × CY École de Design (2021–2027) ;
- le semestre à Monash University Malaysia (2026) ;
- le stage de développement à CY École de Design (avril–juillet 2024) ;
- l'emploi étudiant à La Poste ;
- quatre projets d'ingénierie (robots, alarme, A* et réseau de neurones, suiveur de lumière) ;
- les compétences.

Il cherche un **stage de fin d'études de 6 mois dès mai 2027** (`site.availability`). Son email de contact est `gaspard.bayle.pro@gmail.com`.

## Changements récents (décembre 2026)

- **PR #13**
  - Démarche : la sculpture 3D et la barre des quatre temps débordaient sur la section Projets. Le calque `.dm__stage` est maintenant en position absolue sur toute la zone des étapes, avec un enfant `.dm__sticky` collant.
  - Renault : les 4 images ChatGPT ont été retirées. Elles sont remplacées par des images extraites du film Blender (`habitacle.jpg`, `ecoute.jpg` pour la couverture, `integration.jpg`) et par `crops/renault-boule.jpg` pour la vignette.
- **PR #14** : nouveau CV (le PDF, `site.ts` et `a-propos.astro`).

## Reste à faire ou à vérifier

- **Visuels Renault en haute définition** : les images de remplacement sont des images du film (1920×1080, légende retirée par recadrage). Les vrais rendus Blender se trouvent sur l'ordinateur de Gaspard, dans le dossier « main levée blender » de Documents. Ils ne sont pas dans le dépôt : il faut qu'il les envoie ou qu'il connecte son ordinateur.
- **Section Personnalisation (Renault)** : `theme-bague.jpg` (1332 px) est affichée en pleine largeur, donc un peu agrandie. À remplacer par un rendu plus grand si possible.
- **README, « Contenus à compléter »** :
  - le rôle et l'équipe de chaque projet ne sont pas renseignés ;
  - les résultats du POC Mobotix manquent ;
  - l'année INRAE est à confirmer ;
  - la ligne sur le projet IDF est obsolète, car `otherProjects` est vide.
- **Navigation** : `nav` dans `site.ts` ne contient que Projets, À propos et Lab. Vérifier dans `SiteHeader.astro` si un lien vers la Démarche est voulu.
- **Avertissements de `astro check` (non bloquants)** : un `Image` importé mais inutilisé dans `src/pages/index.astro`, et `PCFSoftShadowMap` déprécié dans `src/scripts/demarche/stage.ts`.
- **Branches distantes** : `backup/avant-ma-demarche` est une sauvegarde à garder. `claude/portfolio-complete-redesign-56zwy7` et `claude/zen-curie-tnjpsx` sont déjà mergées.
