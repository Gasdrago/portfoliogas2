# Les merveilles englouties : cahier des charges commun

Un monde sous-marin où l'on nage librement, dans le Lab du portfolio de Gaspard Bayle. Il réunit ses 13 affiches
typographiques (`src/assets/lab/typographie/01.png` à `13.png`), où un lettrage dessiné se glisse dans un monument.
Chaque merveille est là, engloutie. Ses lettres flottent autour d'elle comme de grandes stèles ; elles paraissent
dispersées, mais **depuis un seul point, l'œil, elles s'alignent et l'affiche se recompose**, avec les mêmes passages
devant et derrière le monument. Personne ne l'explique au visiteur : il le découvre.

`stonehenge` est la référence terminée : lire d'abord ses quatre fichiers.

## Règles de Gaspard (à respecter partout)
- Tout en français, noms de code compris. Phrases courtes. Ne rien inventer (chiffres, dates, faits).
- **Aucune image générée par IA, aucun modèle 3D ni texture téléchargés.** Tout est modelé par script Blender ou par code.
- Rien de cheap ni de grossier. Des formes justes, des proportions justes, de la matière, une belle lumière.
- Pas de flou décoratif, pas de voile. Pas de texte superflu.
- Pas de PR, ne jamais pousser sur `main` ni sur la branche d'une autre session.
- Aucun nom de modèle d'IA dans le code, les commits ou les fichiers.

## Repère
- Site (three.js) : mètres, y vers le haut, origine au sol au centre du monument, façade vers **+z**.
- Blender : z vers le haut, façade vers **-y**. L'export fait la conversion.
- Le sol est du sable ondulé à y ≈ 0 (± 0,8 m) : enfoncer les pieds de 1 à 2 m.
- Le soleil vient de l'avant, de biais, à 53° de hauteur.
- La surface de l'eau est au-dessus : hauteur maximale par monument (m) : pyramides 19, chichen 21, machu 22,
  muraille 22, taj 25, colisee 27, petra 27, angkor 26, babylone 31, mausolee 33, zeus 33, rhodes 36.
- Largeur du monument 25 à 60 m. L'œil est entre 30 et 64 m devant, à 2 m du sol au moins.
- **Le lettrage ne dépasse pas 46° d'ouverture vu de l'œil** (un téléphone tenu droit doit le voir en entier) :
  si l'affiche a des lettres sur toute sa largeur, `champ` ≤ 50.
- Aucune lettre à moins de 14 m de l'œil. Varier les distances (rapport de 1 à 2 au moins entre la plus proche et la plus
  lointaine) pour que l'ensemble soit bien dispersé vu de côté, en respectant ce qui passe devant ou derrière sur l'affiche.

## Fichiers d'une merveille (les seuls à toucher)
1. `scripts/abysse/lettres/<id>.py` : retrace le lettrage. `scripts/abysse/lettrage.py <n°>` liste les aplats, puis
   `lettrage.py <n°> <couleur>` sort les morceaux et une image de contrôle. **Compléter les parties cachées** (jumelle, symétrie,
   logique du dessin) : de côté, on voit les lettres entières. Respecter exactement le dessin de Gaspard. Regarder le résultat.
   Écrit `src/scripts/abysse/traces/<id>.json`. Un accent ou un point appartient au même tracé que sa lettre.
2. `scripts/blender/abysse/<id>.py` : le monument, avec `commun.py`. Écrit `public/abysse/<id>.glb`.
3. `src/scripts/abysse/merveilles/<id>.ts` : œil, regard, champ, distances des lettres, ambiance, matières.

`<id>` : pyramides (affiche 01), chichen (02), machu (03), babylone (04), muraille (05), taj (06), colisee (07), petra (08),
zeus (09), rhodes (10), mausolee (11), angkor (12), stonehenge (13).

Si le code commun (`monde.ts`, `matieres.ts`, `commun.py`…) a un défaut qui bloque, ne pas le modifier : le signaler dans
le message de fin. Une fonction Blender de plus se met dans son propre script.

## Le monument
- Reconnaissable au premier regard à 50 m dans l'eau, et beau à 5 m. La silhouette et le cadrage suivent l'affiche ; le
  reste (arrière, côtés) existe aussi, on en fait le tour à la nage.
- Une ruine engloutie : quelques manques, des blocs tombés, le pied ensablé. Mais l'affiche doit se recomposer.
- Algues, croûtes, sable et caustiques sont ajoutés par la matière du site : ne pas les modeler.
- Matières reconnues : `pierre`, `appareil` (joints dessinés d'après `assises()`), `marbre`, `roche`, `bronze`, `or`.
  Teintes par objet, en linéaire, assez claires (l'eau mange le rouge) : pierre ≈ (.5,.48,.43).
- L'occlusion est calculée par sommet : `mailler()` les grandes faces (0,4 à 1,2 m) pour qu'elle se voie, sans gaspiller.
- Budget : **60 000 triangles** (90 000 pour une statue), **350 Ko**, 6 matières au plus. Une statue se sculpte en
  volumes fondus (métaballes ou champ de distance), remaillage puis allègement ; anatomie et drapé crédibles.
- Répétitions (colonnes, arcades) : varier un peu l'usure, casser quelques éléments.

## Installation
```bash
python3.13 -m venv ~/bl || python3 -m venv ~/bl
~/bl/bin/pip install bpy numpy opencv-python-headless potracer scipy scikit-image
npm ci
npm run dev -- --port 4399   # en arrière-plan
cd scripts/blender/abysse && PYTHONHASHSEED=0 ~/bl/bin/python <id>.py
node scripts/abysse/capture.cjs <id> captures affiche,calque,gauche,droite,dos,pres 960
```
(bpy 5.x demande la version de Python indiquée sur PyPI ; adapter si besoin. Ne pas committer `captures/`.)
`calque` superpose l'affiche à la vue de l'œil : le monument et les lettres doivent tomber juste.

## Fini quand
- `calque` : lettres au pixel près, masses du monument à leur place, mêmes devant/derrière que l'affiche.
- Les captures `affiche`, `gauche`, `droite`, `dos`, `pres`, `haut` ont été **regardées** et sont belles : pas de trou,
  de face retournée, d'objet qui flotte, de triangle étiré. Comparer honnêtement à l'affiche, reprendre ce qui est faible.
- L'ambiance s'inspire des couleurs de l'affiche tout en restant de l'eau : `teinte` et `soleil` varient, `sigma` reste
  proche de la référence (vert et bleu entre .010 et .019).
- `npx astro check` : 0 erreur. Budget respecté. Commit et push sur sa propre branche.
