/**
 * Rendus Blender de l'étude de cas INRAE → images prêtes pour le site.
 * `node scripts/inrae-rendus.mjs <dossier des rendus>` : voir scripts/blender/.
 * Film : `film.py film-l 1280 720 8 250` et `film.py film-p 600 1040 8 190`.
 */
import { existsSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs';
import sharp from 'sharp';

const source = process.argv[2];
const dossier = (d) => (mkdirSync(d, { recursive: true }), d);
const lister = (d) => (existsSync(`${source}/${d}`) ? readdirSync(`${source}/${d}`).sort() : []);
const nomDe = (f) => f.replace(/\.\w+$/, '');

// Film : une image par cran de défilement.
// Les dernières images, déjà dans la lentille, ne sont pas jouées (voir film.ts).
for (const [de, vers, qualite, n] of [['film-l', 'l', 46, 244], ['film-p', 'p', 46, 187]]) {
  const cible = dossier(`public/media/inrae/${vers}`);
  await Promise.all(
    lister(de).slice(0, n).map((f) => sharp(`${source}/${de}/${f}`).webp({ quality: qualite, effort: 5 }).toFile(`${cible}/${nomDe(f)}.webp`)),
  );
}

// Vues du ciel : bord adouci, pour qu'aucune ombre ne soit coupée net.
const ciel = dossier('src/assets/inrae/ciel');
for (const f of lister('ciel')) {
  const { data, info } = await sharp(`${source}/ciel/${f}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const b = Math.min(x, y, w - 1 - x, h - 1 - y) / (w * 0.07);
      if (b < 1) data[(y * w + x) * 4 + 3] *= b * b * (3 - 2 * b);
    }
  // La laitue rouge perd de sa couleur en petit : on la ravive.
  const vif = f.startsWith('salade-7') ? { saturation: 1.15, brightness: 0.96, hue: -34 } : { saturation: 1 };
  await sharp(data, { raw: info }).modulate(vif).webp({ quality: 82, alphaQuality: 80, effort: 6 }).toFile(`${ciel}/${nomDe(f)}.webp`);
}

const scenes = dossier('src/assets/inrae/scenes');
for (const f of lister('scenes'))
  if (f.endsWith('.json')) copyFileSync(`${source}/scenes/${f}`, `${scenes}/${f}`);
  else await sharp(`${source}/scenes/${f}`).webp({ quality: 80, effort: 6 }).toFile(`${scenes}/${nomDe(f)}.webp`);
