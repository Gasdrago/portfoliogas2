/**
 * Couverture et vignette du projet : la bouée-caméra devant le soleil, sur la mer.
 * `node scripts/presentations/mobotix/couverture.mjs`
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const { chromium } = createRequire('/')('playwright');
const dossier = new URL('../../../src/assets/mobotix/', import.meta.url).pathname;
const bouee = `data:image/webp;base64,${readFileSync(`${dossier}bouee.webp`).toString('base64')}`;
const navigateur = await chromium.launch();
for (const [nom, l, h, d, x] of [['couverture', 2100, 1400, 1080, 0.5], ['vignette', 1050, 1400, 920, 0.5]]) {
  const page = await navigateur.newPage({ viewport: { width: l, height: h } });
  const horizon = h * 0.74;
  const b = h * 0.93;
  await page.setContent(`<style>body{margin:0;background:#a9d3f5;overflow:hidden}body>*{position:absolute}</style>
    <div style="left:${l * x - d / 2}px;top:${horizon - d * 0.72}px;width:${d}px;height:${d}px;border-radius:50%;background:#ffc21a"></div>
    <img src="${bouee}" style="height:${b}px;left:${l * x}px;top:${h * 0.075}px;transform:translateX(-50%)">
    <div style="left:0;right:0;top:${horizon}px;height:${h}px;background:#3d5ce6"></div>`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dossier}vues/${nom}.jpg`, type: 'jpeg', quality: 92 });
}
await navigateur.close();
