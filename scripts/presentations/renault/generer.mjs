/**
 * Présentation Renault, Main levée : planches du site (jpg) et PDF.
 *   npm run build && npm run preview
 *   node scripts/presentations/renault/generer.mjs
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import sharp from 'sharp';
import { composer } from '../composer.mjs';
import { planches } from './planches.mjs';

const { chromium } = createRequire('/')('playwright');
const ici = new URL('.', import.meta.url).pathname;
const racine = new URL('../../../', import.meta.url).pathname;
const images = `${ici}rendu/images/`;
const ren = `${racine}src/assets/renault/`;
const POLICE = '@fontsource-variable/red-hat-display/files/red-hat-display-latin-wght-normal.woff2';
mkdirSync(images, { recursive: true });

const js = async (contents, format) => (await build({ stdin: { contents, resolveDir: `${racine}src/scripts/renault` }, bundle: true, write: false, format, globalName: 'F' })).outputFiles[0].text;
const { SIGNES, chemin } = await import(`data:text/javascript;base64,${Buffer.from(await js("export * from './traits.ts'", 'esm')).toString('base64')}`);
const PLUS = { plus: 'M-.8 0H.8M0-.8V.8', moins: 'M-.8 0H.8' };
const signe = (nom, l, style) =>
  `<svg class="signe" style="width:${l}px;height:${l}px;${style}" viewBox="-1 -1 2 2" stroke-width="${PLUS[nom] ? 0.24 : SIGNES[nom].e}"><path d="${PLUS[nom] ?? SIGNES[nom].traits.map(chemin).join('')}"/></svg>`;

// Les écrans du losange, dessinés par le code de la page.
const FACES = {
  veille: ['veille', {}], ecoute: ['ecoute', { t: 1.1 }], direction: ['direction', {}], direction50: ['direction', { mot: '50 m' }],
  detour: ['detour', { part: 1 }], detourseul: ['detour', {}], appel: ['appel', {}], arrivee: ['arrivee', { mot: '18:42' }], recharge: ['recharge', {}],
  musique: ['musique', { t: 2.1 }], volume: ['musique', { t: 2.1, mot: '12', niveau: 0.8, part: 0.6 }], pluie: ['pluie', { t: 0.62 }], oui: ['oui', {}], non: ['non', {}],
};
const nav = await chromium.launch();
const ecrans = async () => {
  const page = await nav.newPage();
  const police = readFileSync(`${racine}node_modules/${POLICE}`).toString('base64');
  await page.setContent(`<style>@font-face{font-family:"Red Hat Display Variable";src:url(data:font/woff2;base64,${police}) format("woff2");font-weight:300 900}</style>`);
  await page.addScriptTag({ content: await js("export { peindre, verre } from './faces.ts'", 'iife') });
  await page.evaluate(() => document.fonts.load('500 40px "Red Hat Display Variable"'));
  for (const [nom, f] of Object.entries(FACES)) {
    const url = await page.evaluate(([face, vue]) => {
      const c = Object.assign(document.createElement('canvas'), { width: 820, height: 1040 });
      const g = c.getContext('2d');
      g.setTransform(9.9, 0, 0, 9.9, 410, 520);
      F.verre(g);
      F.peindre(g, face, vue);
      return c.toDataURL('image/png');
    }, f);
    writeFileSync(`${images}f-${nom}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
};
/** Le saut, photographié sur la page, sans ses textes. */
const saut = async () => {
  const page = await nav.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(process.env.URL ?? 'http://localhost:4321/projets/renault-center-view/', { waitUntil: 'load' });
  await page.addStyleTag({ content: '[data-header], .progress, .fosbury__textes { visibility: hidden !important; } .fosbury__textes * { visibility: hidden !important; }' });
  await page.evaluate(() => {
    const e = document.querySelector('[data-fosbury]');
    window.scrollTo({ top: e.getBoundingClientRect().top + scrollY + 3.1 * innerHeight, behavior: 'instant' });
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${images}saut.jpg`, type: 'jpeg', quality: 92 });
};
const jpg = (nom, vers = nom, l = 1920) => sharp(`${ren}${nom}`).flatten({ background: '#000' }).resize({ width: l, withoutEnlargement: true }).jpeg({ quality: 88, mozjpeg: true }).toFile(`${images}${vers.replace(/\.\w+$/, '')}.jpg`);
await Promise.all([
  ecrans(),
  saut(),
  jpg('tableau-detour.webp', 'tableau'),
  jpg('siege.webp'),
  jpg('macro.webp'),
  jpg('eclate-entier.webp', 'eclate'),
  jpg('touches.webp'),
  jpg('toucher.webp', 'toucher', 1300),
  jpg('regarder.webp', 'regarder', 1300),
  ...['couche', 'leve', 'debout'].map((n) => jpg(`geste-${n}.webp`, `geste-${n}`, 1000)),
  sharp(`${ren}volant.webp`).resize({ width: 1400 }).png().toFile(`${images}volant.png`),
]);
await nav.close();

await composer({
  ici,
  suite: planches(signe),
  titre: 'Main levée — Renault — Gaspard Bayle',
  dossier: 'src/assets/projects/renault/planches/',
  fichier: 'public/presentations/renault-main-levee.pdf',
  police: { fichier: POLICE, css: "font-family:'Red Hat Display Variable';font-weight:300 900" },
});
