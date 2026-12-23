/**
 * Présentation EvoBIM : planches du site (jpg), PDF, couverture et vignette.
 *   npm run build && npm run preview
 *   node scripts/presentations/evobim/generer.mjs
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import sharp from 'sharp';
import { composer } from '../composer.mjs';
import { planches } from './planches.mjs';

const { chromium } = createRequire('/')('playwright');
const ici = new URL('.', import.meta.url).pathname;
const racine = new URL('../../../', import.meta.url).pathname;
const images = `${ici}rendu/images/`;
const POLICE = '@fontsource-variable/funnel-display/files/funnel-display-latin-wght-normal.woff2';
mkdirSync(images, { recursive: true });

const js = async (contents, format) =>
  (await build({ stdin: { contents, resolveDir: `${racine}src/scripts/evobim` }, bundle: true, write: false, format, globalName: 'E' })).outputFiles[0].text;
const plan = await import(`data:text/javascript;base64,${Buffer.from(await js("export * from './plan.ts'; export * from './filiere.ts'", 'esm')).toString('base64')}`);

const nav = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

/** Les dessins, par le code de la page. Sol à `sol`, tout en pixels d'une planche. */
const dessins = async () => {
  const page = await nav.newPage();
  await page.setContent('<canvas></canvas>');
  await page.addScriptTag({ content: await js("export * from './dessin.ts'; export * from './plan.ts'; export { PRECEDENTS } from './precedents.ts'; export { REGARDS } from './interactif.ts'", 'iife') });
  const sortir = async (nom, l, h, f, arg) => {
    const url = await page.evaluate(([l, h, code, arg]) => {
      const c = Object.assign(document.createElement('canvas'), { width: l * 1.5, height: h * 1.5 });
      const g = c.getContext('2d');
      new Function('g', 'E', 'l', 'h', 'arg', `return (${code})(g, E, l, h, arg)`)(g, window.E ?? E, l, h, arg);
      return c.toDataURL('image/png');
    }, [l, h, f.toString(), arg]);
    writeFileSync(`${images}${nom}.png`, Buffer.from(url.split(',')[1], 'base64'));
  };
  const scene = (g, E, l, h, { sol, k, x, vie, avant, soleil, lentille, acc = {}, vide, nu, haute, fond }) => {
    const D = 1.5;
    const vue = { k, x, y: sol };
    const T = haute ? E.HAUTE : E.LARGE;
    if (fond) { g.fillStyle = '#fff'; g.fillRect(0, 0, l * D, h * D); g.fillStyle = '#0b0b0b'; g.fillRect(0, sol * D, l * D, h * D); }
    const peindre = (c, p, neuf) => {
      E.batiment(g, vue, D, T, p.map((usage, i) => ({ usage, neuf: neuf && avant != null && E.VIES[avant].plan[i] !== usage ? 1 : 0 })).filter(() => !vide), c, acc);
      if (!nu) E.alentours(g, vue, D, T, c);
    };
    if (soleil) { E.disque(g, soleil, D); g.fillStyle = '#0b0b0b'; g.fill(); }
    if (!lentille) return peindre(E.JOUR, E.VIES[vie].plan, true);
    const d = lentille;
    for (const [a, b, p, n] of [[d.x, l, E.VIES[avant].plan, false], [0, d.x, E.VIES[vie].plan, true]]) {
      g.save(); g.setTransform(D, 0, 0, D, 0, 0); g.beginPath(); g.rect(a, 0, b - a, sol); g.clip();
      peindre(E.JOUR, p, n); g.restore();
    }
    g.save(); E.disque(g, d, D); g.clip(); g.fillStyle = '#0b0b0b'; g.fill(); peindre(E.NUIT, E.VIES[vie].plan, true); g.restore();
  };
  const facade = (g, E, l, h, { i, k, x, sol, d }) => {
    const D = 1.5, b = E.PRECEDENTS[i], vue = { k, x, y: sol };
    const peindre = (c, m) => { E.poser(g, vue, D); g.lineJoin = 'round'; g.fillStyle = c.papier; g.fill(new Path2D(b.masse)); E.traits(g, b[m], k, c); E.traits(g, b.facade, k, c); };
    for (const [a, z, m] of [[d.x, l, 'avant'], [0, d.x, 'apres']]) { g.save(); g.setTransform(D, 0, 0, D, 0, 0); g.beginPath(); g.rect(a, 0, z - a, sol); g.clip(); peindre(E.JOUR, m); g.restore(); }
    g.save(); E.disque(g, d, D); g.clip(); g.fillStyle = '#0b0b0b'; g.fill(); peindre(E.NUIT, 'apres'); g.restore();
  };
  const bat = { sol: 770, k: 1.12, x: 250 };
  await sortir('ouverture', 1920, 770, scene, { ...bat, vie: 4, soleil: { x: 330, y: 330, r: 262 } });
  await sortir('couverture', 1600, 1000, scene, { sol: 850, k: 1.05, x: 214, vie: 4, soleil: { x: 282, y: 390, r: 236 }, fond: true });
  await sortir('vignette', 960, 1200, scene, { sol: 1700, k: 1.72, x: 318, vie: 4, avant: 3, soleil: { x: 300, y: 560, r: 262 }, fond: true, haute: true, nu: true });
  await Promise.all(['couverture', 'vignette'].map((n) => sharp(`${images}${n}.png`).flatten({ background: '#fff' }).jpeg({ quality: 90, mozjpeg: true }).toFile(`${racine}src/assets/evobim/${n}.jpg`)));
  await sortir('vies', 1920, 770, scene, { ...bat, avant: 0, vie: 1, lentille: { x: 760, y: 500, r: 372 } });
  await sortir('gare', 1920, 770, facade, { i: 0, k: 1.42, x: 62, sol: 770, d: { x: 1010, y: 430, r: 330 } });
  await sortir('prison', 1920, 770, facade, { i: 1, k: 1.32, x: 234, sol: 770, d: { x: 1060, y: 420, r: 330 } });
  for (const [n, acc] of [['poteaux', { poteaux: 1 }], ['hauteur', { hauteur: 1 }], ['escalier', { escalier: 1 }]]) await sortir(`os-${n}`, 560, 330, scene, { sol: 322, k: 0.43, x: 32, vie: 0, vide: true, nu: true, acc });
  for (const v of [0, 1, 2, 3, 4]) await sortir(`vie-${v}`, 560, 330, scene, { sol: 322, k: 0.43, x: 32, vie: v, avant: v ? v - 1 : null, nu: true });
  for (const r of ['usagers', 'pouvoirs', 'investisseurs', 'concepteurs', 'constructeurs', 'fournisseurs'])
    await sortir(`regard-${r}`, 560, 330, (g, E, l, h, r) => {
      const cases = E.VIES[4].plan.map((usage) => ({ usage })); const acc = {};
      E.REGARDS[r](cases, acc, 1180);
      E.batiment(g, { k: 0.43, x: 32, y: 322 }, 1.5, E.LARGE, cases, E.NUIT, acc);
    }, r);
};

/** La maquette, photographiée sur la page sans ses textes. */
const maquette = async (nom, u, w = 1920, h = 1080, ech = 1) => {
  const page = await nav.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: ech });
  await page.goto(process.env.URL ?? 'http://localhost:4321/projets/earth-to-earth/', { waitUntil: 'load' });
  await page.addStyleTag({ content: '[data-header], .progress, .ev-dit { visibility: hidden !important; }' });
  const aller = () => page.evaluate((u) => { const e = document.querySelector('[data-ev-maquette]'); scrollTo({ top: e.getBoundingClientRect().top + scrollY + u * innerHeight, behavior: 'instant' }); }, u);
  await aller();
  await page.waitForFunction(() => document.querySelector('[data-ev-maquette]').dataset.prete === '', null, { timeout: 60000 });
  await aller();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${images}${nom}.jpg`, type: 'jpeg', quality: 93 });
  await page.close();
};

if (!process.env.SANS_IMAGES) await dessins();
// Première fois : SANS_MAQUETTE=1, car la page a besoin de la couverture pour se construire.
if (!process.env.SANS_MAQUETTE) await Promise.all([maquette('ouverte', 2.36), maquette('sort', 2.92), maquette('finale', 6.1), maquette('haute', 6.1, 414, 896, 2)]);
await nav.close();

// Pour qui a coupé les animations ou n'a pas la 3D.
const copier = (de, vers) => sharp(`${images}${de}.jpg`).jpeg({ quality: 92, mozjpeg: true }).toFile(`${racine}src/assets/evobim/${vers}.jpg`);
if (!process.env.SANS_MAQUETTE) await Promise.all([copier('finale', 'maquette'), copier('haute', 'maquette-haute')]);

await composer({
  ici,
  suite: planches(plan),
  titre: 'EvoBIM — Earth to Earth — Gaspard Bayle',
  dossier: 'src/assets/projects/earth-to-earth/planches/',
  fichier: 'public/presentations/evobim.pdf',
  police: { fichier: POLICE, css: "font-family:'Funnel Display Variable';font-weight:300 800" },
});
