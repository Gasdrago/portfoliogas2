# La vie du monde englouti : flore, faune, particules

Lire d'abord `CONTRAT.md` (idée, règles de Gaspard, repère, installation), puis `src/scripts/abysse/` en entier :
`plan.ts` (sites, `hauteur(x, z)` du fond), `matieres.ts` et `glsl.ts` (lumière, voile de l'eau), `monde.ts`.

**À livrer : `src/scripts/abysse/vie/`**, dont l'entrée est `peupler(monde, autour?)` (voir `vie/index.ts`). Seul ce
dossier est à toucher, plus des scripts Blender `scripts/blender/abysse/vie_*.py` et leurs `public/abysse/vie-*.glb`
si une forme le mérite (raie, tortue, coraux). Contrôle visuel : `VIE=1 node scripts/abysse/capture.cjs stonehenge …`,
et `window.atelier.libre([x,y,z],[x,y,z],champ)` pour se placer où l'on veut.

## Ce qu'on veut voir
- **Varech géant** : colonnes de 12 à 22 m qui montent vers la lumière, lames ondulantes, bords dorés à contre-jour,
  flotteurs. En forêts denses entre les merveilles, en silhouettes sombres au premier plan. C'est lui qui donne l'échelle
  et la profondeur. La courbe d'une tige doit être fluide, jamais une rangée de rectangles.
- **Herbiers** et algues basses en nappes, gorgones en éventail, coraux branchus et cerveaux, éponges en tonneau,
  par petites colonies colorées (magenta, ocre, corail, violet) sur la roche et près des merveilles.
- **Bancs de poissons** (plusieurs centaines par banc) qui tournent, se resserrent, s'écartent de la caméra, avec
  l'éclat argenté du flanc au soleil. **Deux ou trois raies manta** au vol lent. Une **tortue**. Quelques **méduses**
  translucides en profondeur. Une **baleine** au loin, rare, presque une ombre.
- **Neige marine** (particules en suspension qui accrochent la lumière) et **colonnes de bulles**.
- Rien ne pousse dans l'`emprise` des merveilles (sauf herbes éparses et coraux au pied), ni dans l'axe œil → monument
  sur 9 m de large : les affiches doivent se recomposer sans feuille devant.

## Contraintes
- Fluide avant tout. Tout est instancié, animé dans le shader de sommets, **aucune allocation par image**. Découper par
  cellules (≈ 48 m) avec sphère englobante : au-delà de 95 m, plus rien ; entre 60 et 95 m, moins dense, fondu par la taille.
- `monde.qualite.vie` (1, .55, .28) règle les quantités. Budgets visibles à l'écran : haute 450 000 triangles, basse
  110 000 ; 40 appels de dessin au plus. Génération au chargement : moins de 300 ms sur un ordinateur courant.
- Matières : `ShaderMaterial` GLSL3 qui réutilise `EAU` (caustiques, `soleilA`, `ambiante`, `voile`), avec translucidité des
  lames et des nageoires. Mêmes `monde.eau` (uniformes partagés). Transparence évitée : découpe franche ou géométrie.
- Tirages pseudo-aléatoires à graine fixe : le monde est le même à chaque visite.
- `npx astro check` : 0 erreur. Regarder chaque capture, comparer à de vraies photos sous-marines, reprendre ce qui est faible.
