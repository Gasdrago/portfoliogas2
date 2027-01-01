/**
 * Calques de la galerie de l'accueil : le bâtiment d'EvoBIM sans son soleil,
 * dessiné par le code de la page du projet.
 *   node scripts/accueil/galerie.mjs
 */
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import sharp from 'sharp';

const { chromium } = createRequire('/')('playwright');
const racine = new URL('../../', import.meta.url).pathname;
const { outputFiles } = await build({
  stdin: { contents: "export * from './dessin.ts'; export * from './plan.ts'", resolveDir: `${racine}src/scripts/evobim` },
  bundle: true, write: false, format: 'iife', globalName: 'E',
});
const nav = await chromium.launch();
const page = await nav.newPage();
await page.setContent('<canvas></canvas>');
await page.addScriptTag({ content: outputFiles[0].text });
for (const [nom, l, h, vue] of [
  ['evobim-large', 1500, 830, { k: 1.06, x: 130, y: 830, haute: false }],
  ['evobim-haut', 860, 1120, { k: 0.97, x: 190, y: 1120, haute: true }],
]) {
  const url = await page.evaluate(([l, h, vue]) => {
    const D = 2, c = Object.assign(document.createElement('canvas'), { width: l * D, height: h * D });
    const g = c.getContext('2d'), T = vue.haute ? E.HAUTE : E.LARGE;
    const avant = E.VIES[3].plan;
    E.batiment(g, vue, D, T, E.VIES[4].plan.map((usage, i) => ({ usage, neuf: avant[i] !== usage ? 1 : 0 })), E.JOUR, {});
    if (!vue.haute) E.alentours(g, vue, D, T, E.JOUR);
    return c.toDataURL('image/png');
  }, [l, h, vue]);
  const f = `${racine}src/assets/galerie/${nom}.webp`;
  await sharp(Buffer.from(url.split(',')[1], 'base64')).webp({ lossless: true, effort: 6 }).toFile(f);
  console.log(nom, (await sharp(f).metadata()).width);
}
await nav.close();
