/**
 * Présentation INRAE : planches du site (jpg) et PDF.
 *   node scripts/presentations/inrae/captures.mjs   (écrans, depuis la page)
 *   node scripts/presentations/inrae/generer.mjs    (planches + PDF)
 * Les images passent en JPEG : le PDF les reprend telles quelles.
 */
import { createRequire } from 'node:module';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { planches } from './planches.mjs';

const { chromium } = createRequire('/')('playwright');
const ici = new URL('.', import.meta.url).pathname;
const racine = new URL('../../../', import.meta.url).pathname;
const rendu = `${ici}rendu/`;
const images = `${rendu}images/`;
mkdirSync(images, { recursive: true });

const jpg = (entree, nom, { l, h, q = 82, pos = 'centre' } = {}) =>
  sharp(entree).flatten({ background: '#ffffff' }).resize({ width: l, height: h, fit: h ? 'cover' : 'inside', position: pos, withoutEnlargement: true }).jpeg({ quality: q, mozjpeg: true }).toFile(`${images}${nom}.jpg`);

// 1. Images
const crops = `${racine}src/assets/crops/`;
const scenes = `${racine}src/assets/inrae/scenes/`;
const ciel = `${racine}src/assets/inrae/ciel/`;
const travaux = [];
for (const f of readdirSync(`${ici}images`)) travaux.push(jpg(`${ici}images/${f}`, f.replace('.jpg', ''), { l: 1920, q: 80 }));
for (const f of readdirSync(`${rendu}captures`)) travaux.push(jpg(`${rendu}captures/${f}`, f.replace('.jpg', ''), { l: 1920, q: f.startsWith('champ') ? 72 : 82 }));
for (const f of readdirSync(crops)) if (/^inrae-(chaud|must|sand)/.test(f)) travaux.push(jpg(crops + f, f.replace('inrae-', 'photo-').replace('.jpg', ''), { q: 88 }));
for (const f of readdirSync(scenes)) if (f.endsWith('.webp') && !f.startsWith('sol')) travaux.push(jpg(scenes + f, (f.startsWith('oeil') ? '' : 'scene-') + f.replace('.webp', '')));
// Storyboard : l'encre posée sur le jaune de la planche.
for (let i = 1; i <= 8; i++)
  travaux.push((async () => {
    const encre = await sharp(`${crops}inrae-story-${i}.jpg`).trim({ threshold: 30 }).resize(920, 700, { fit: 'contain', background: '#fff' }).grayscale().linear(1.5, -90).toBuffer();
    await sharp({ create: { width: 920, height: 700, channels: 3, background: '#ffc629' } }).composite([{ input: encre, blend: 'multiply' }]).jpeg({ quality: 86 }).toFile(`${images}story-${i}.jpg`);
  })());
// Rang de salades en bas des planches de terrain : le tracteur avance d'une planche à l'autre.
for (let n = 1; n <= 4; n++)
  travaux.push((async () => {
    const pose = (nom, taille, x, tour = 0) => sharp(`${ciel}${nom}.webp`).rotate(tour, { background: '#0000' }).resize(taille, taille).toBuffer().then((input) => ({ input, left: Math.round(x), top: Math.round(160 - taille / 2) }));
    const poses = [];
    for (let i = 0; i < 18; i++) poses.push(await pose(`salade-${[3, 9, 14].includes(i) ? 7 : i % 7}`, 150, i * 110 - 50));
    poses.push(await pose('tracteur', 300, 60 + (n - 1) * 470, 90));
    await sharp({ create: { width: 1920, height: 320, channels: 3, background: '#2f2219' } }).composite(poses).png().toBuffer()
      .then((b) => sharp(b).extract({ left: 0, top: 80, width: 1920, height: 160 }).jpeg({ quality: 88 }).toFile(`${images}rang-${n}.jpg`));
  })());
await Promise.all(travaux);

// 2. Page des planches
const icones = Object.fromEntries([...readFileSync(`${racine}src/components/inrae/Icone.astro`, 'utf8').matchAll(/^ {2}(\w+): '(.*)',$/gm)].map((m) => [m[1], m[2]]));
const reperes = Object.fromEntries(['tracteur', 'desherbeur', 'enjambeur'].map((id) => [id, JSON.parse(readFileSync(`${scenes}oeil-${id}.json`, 'utf8'))]));
const suite = planches({ icones, reperes });
cpSync(`${racine}node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-standard-normal.woff2`, `${rendu}sans.woff2`);
// Pictogrammes : une image par couleur de fond réellement utilisée.
const poses = new Set(suite.flatMap((p) => [...p.html.matchAll(/images\/(pic-(\w+)-(\w{6}))\.jpg/g)].map((m) => m.slice(1).join())));
await Promise.all([...poses].map((v) => { const [f, nom, fond] = v.split(','); return sharp(`${ici}pictos/${nom}.webp`).trim().resize(820, 820, { fit: 'contain', background: `#${fond}` }).flatten({ background: `#${fond}` }).jpeg({ quality: 90, chromaSubsampling: '4:4:4' }).toFile(`${images}${f}.jpg`); }));
const police = "@font-face{font-family:'Instrument Sans Variable';src:url(sans.woff2) format('woff2-variations');font-weight:400 700;font-stretch:75% 100%}";
writeFileSync(
  `${rendu}index.html`,
  `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Technologies à portée de main — INRAE — Gaspard Bayle</title><style>${police}${readFileSync(`${ici}style.css`, 'utf8')}</style><body>${suite.map((p) => p.html).join('\n')}</body></html>`,
);

// 3. Planches et PDF
const navigateur = await chromium.launch();
const page = await navigateur.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`file://${rendu}index.html`, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
// Rien ne doit sortir de sa planche ni passer sous un écran.
const soucis = await page.evaluate(() =>
  [...document.querySelectorAll('section')].flatMap((s, i) => {
    const c = s.getBoundingClientRect();
    const textes = [...s.querySelectorAll('h1,h2,h3,p,blockquote,figcaption,li')].map((n) => { const r = document.createRange(); r.selectNodeContents(n); return [n, r.getBoundingClientRect()]; });
    const tels = [...s.querySelectorAll('.tel')].map((n) => n.getBoundingClientRect());
    const touche = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const out = [];
    textes.forEach(([n, r], k) => {
      const nom = `${i + 1} « ${n.textContent.slice(0, 40)} »`;
      if (r.left < c.left + 20 || r.right > c.right - 20 || r.top < c.top + 20 || r.bottom > c.bottom - 20) out.push(`déborde : ${nom}`);
      if (tels.some((t) => touche(r, t))) out.push(`sous un écran : ${nom}`);
      textes.slice(k + 1).forEach(([m, q]) => { if (!n.contains(m) && !m.contains(n) && touche(r, q)) out.push(`se touchent : ${nom} / « ${m.textContent.slice(0, 30)} »`); });
      if (parseFloat(getComputedStyle(n).fontSize) < 24) out.push(`trop petit : ${nom}`);
    });
    return out;
  }),
);
console.log(soucis.length ? soucis.join('\n') : 'Mise en page : rien à signaler');

const dossier = `${racine}src/assets/projects/inrae/planches/`;
mkdirSync(dossier, { recursive: true });
for (const f of readdirSync(dossier)) unlinkSync(dossier + f);
const cadres = await page.$$('section');
for (const [i, c] of cadres.entries()) await c.screenshot({ path: `${dossier}${String(i + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 88 });
writeFileSync(`${dossier}alts.json`, JSON.stringify(suite.map((p) => p.alt), null, 2) + '\n');

const pdf = `${racine}public/presentations/inrae-technologies-a-portee-de-main.pdf`;
if (!existsSync(`${racine}public/presentations`)) mkdirSync(`${racine}public/presentations`);
await page.pdf({ path: pdf, width: '1920px', height: '1080px', printBackground: true, tagged: true });
await navigateur.close();
console.log(suite.length, 'planches, PDF', (statSync(pdf).size / 1e6).toFixed(1), 'Mo');
