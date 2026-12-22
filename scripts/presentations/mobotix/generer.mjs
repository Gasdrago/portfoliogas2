/**
 * Présentation Mobotix, Sun Scan : planches du site (jpg) et PDF.
 *   node scripts/presentations/mobotix/captures.mjs   (écrans et défi, depuis la page)
 *   node scripts/presentations/mobotix/generer.mjs    (planches + PDF)
 */
import { mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';
import { composer } from '../composer.mjs';
import { planches } from './planches.mjs';

const ici = new URL('.', import.meta.url).pathname;
const racine = new URL('../../../', import.meta.url).pathname;
const images = `${ici}rendu/images/`;
const mob = `${racine}src/assets/mobotix/`;
const film = `${racine}public/media/mobotix/`;
mkdirSync(images, { recursive: true });

const jpg = (entree, nom, q = 84, gris = false) => {
  const im = sharp(entree).resize({ width: 1920, withoutEnlargement: true });
  return (gris ? im.grayscale().linear(1.1, -10) : im).jpeg({ quality: q, mozjpeg: true }).toFile(`${images}${nom}.jpg`);
};
const suite = planches();
const travaux = [];
for (const f of readdirSync(`${mob}vues`)) travaux.push(jpg(`${mob}vues/${f}`, f.replace('.jpg', '')));
for (const f of readdirSync(`${ici}rendu/captures`)) travaux.push(jpg(`${ici}rendu/captures/${f}`, f.replace('.jpg', ''), 86));
travaux.push(jpg(`${mob}piscine.jpg`, 'piscine', 90));
for (const n of ['036', '060', '076', '089']) travaux.push(jpg(`${film}l/${n}.webp`, `film-${n}`));
travaux.push(jpg(`${film}l/000.webp`, 'film-gris', 84, true));
// Objets détourés, posés sur la couleur de leur case : obj-<source>-<fond>.jpg
const poses = new Set(suite.flatMap((p) => [...p.html.matchAll(/images\/obj-(\w+)-(\w{6})\.jpg/g)].map((m) => m.slice(1).join())));
for (const v of poses) {
  const [nom, fond] = v.split(',');
  const source = /^\d+$/.test(nom) ? `${film}objet/${nom}.webp` : `${mob}pistes/${nom}.webp`;
  travaux.push(sharp(source).trim().resize(1000, 1000, { fit: 'contain', background: `#${fond}` }).flatten({ background: `#${fond}` }).jpeg({ quality: 90, chromaSubsampling: '4:4:4' }).toFile(`${images}obj-${nom}-${fond}.jpg`));
}
await Promise.all(travaux);

await composer({
  ici,
  suite,
  titre: 'Sun Scan — Mobotix — Gaspard Bayle',
  dossier: 'src/assets/projects/mobotix/planches/',
  fichier: 'public/presentations/mobotix-sun-scan.pdf',
});
