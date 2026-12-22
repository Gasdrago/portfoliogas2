/**
 * Présentation Mobotix, Sun Scan : planches du site (jpg) et PDF.
 *   node scripts/presentations/mobotix/captures.mjs   (écrans et défi, depuis la page)
 *   node scripts/presentations/mobotix/generer.mjs    (planches + PDF)
 */
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import sharp from 'sharp';
import { composer } from '../composer.mjs';
import { ECLATE, planches } from './planches.mjs';

const ici = new URL('.', import.meta.url).pathname;
const racine = new URL('../../../', import.meta.url).pathname;
const images = `${ici}rendu/images/`;
const mob = `${racine}src/assets/mobotix/`;
const film = `${racine}public/media/mobotix/`;
mkdirSync(images, { recursive: true });

const jpg = (entree, nom, q = 86) => sharp(entree).resize({ width: 1920, withoutEnlargement: true }).jpeg({ quality: q, mozjpeg: true }).toFile(`${images}${nom}.jpg`);
const suite = planches();
const travaux = [];
for (const f of readdirSync(`${mob}vues`)) travaux.push(jpg(`${mob}vues/${f}`, f.replace('.jpg', '')));
for (const f of readdirSync(`${ici}rendu/captures`)) travaux.push(jpg(`${ici}rendu/captures/${f}`, f.replace('.jpg', ''), 86));
travaux.push(jpg(`${mob}piscine.jpg`, 'piscine', 90));
travaux.push(jpg(`${mob}poste.jpg`, 'poste', 92));
// La bouée et l'éclaté, détourés
const png = (entree, nom, rogner = true) => (rogner ? sharp(entree).trim() : sharp(entree)).png().toFile(`${images}${nom}.png`);
travaux.push(png(`${mob}bouee.webp`, 'bouee'), png(`${mob}bras.webp`, 'bras'), png(`${film}eclate/l/000.webp`, 'bouee-3q'), png(`${film}eclate/l/${String(ECLATE).padStart(3, '0')}.webp`, 'eclate', false));
for (const f of readdirSync(`${mob}illustrations`)) {
  if (f.endsWith('.svg')) cpSync(`${mob}illustrations/${f}`, images + f);
  else travaux.push(sharp(`${mob}illustrations/${f}`).png().toFile(images + f.replace('.webp', '.png')));
}
await Promise.all(travaux);

await composer({
  ici,
  suite,
  titre: 'Sun Scan — Mobotix — Gaspard Bayle',
  dossier: 'src/assets/projects/mobotix/planches/',
  fichier: 'public/presentations/mobotix-sun-scan.pdf',
});
