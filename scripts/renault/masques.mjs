/**
 * Les écrans de la page (src/scripts/renault/faces.ts) en masques pour Blender :
 *   node scripts/renault/masques.mjs <dossier>   → <dossier>/face-<nom>.png, 104 × 104 mm, blanc sur noir.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const { chromium } = createRequire('/')('playwright');
const racine = new URL('../../', import.meta.url).pathname;
const sortie = process.argv[2];
mkdirSync(sortie, { recursive: true });
const FACES = {
  veille: ['veille', {}],
  ecoute: ['ecoute', { t: 1.1 }],
  direction: ['direction', { part: 0.72 }],
  detour: ['detour', { part: 1 }],
  appel: ['appel', {}],
  arrivee: ['arrivee', {}],
  recharge: ['recharge', { niveau: 0.8 }],
  musique: ['musique', { t: 2.1 }],
  oui: ['oui', {}],
  non: ['non', {}],
};
const js = await build({ stdin: { contents: "export { peindre } from './faces.ts'", resolveDir: `${racine}src/scripts/renault` }, bundle: true, write: false, format: 'iife', globalName: 'F' });
const police = readFileSync(`${racine}node_modules/@fontsource-variable/red-hat-display/files/red-hat-display-latin-wght-normal.woff2`).toString('base64');
const nav = await chromium.launch();
const page = await nav.newPage();
await page.setContent(`<style>@font-face{font-family:"Red Hat Display Variable";src:url(data:font/woff2;base64,${police}) format("woff2");font-weight:300 900}</style>`);
await page.addScriptTag({ content: js.outputFiles[0].text });
await page.evaluate(() => document.fonts.load('500 40px "Red Hat Display Variable"'));
for (const [nom, [face, vue]] of Object.entries(FACES)) {
  const url = await page.evaluate(
    ([face, vue]) => {
      const c = document.createElement('canvas');
      c.width = c.height = 2600;
      const g = c.getContext('2d');
      g.fillRect(0, 0, 2600, 2600);
      g.setTransform(25, 0, 0, 25, 1300, 1300);
      F.peindre(g, face, vue);
      return c.toDataURL('image/png');
    },
    [face, vue],
  );
  writeFileSync(`${sortie}/face-${nom}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
await nav.close();
