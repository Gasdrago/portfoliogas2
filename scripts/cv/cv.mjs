/**
 * Génère public/cv/gaspard-bayle-cv.pdf à partir de cv.html.
 * Le numéro de téléphone n'est pas écrit dans le dépôt : TEL="06 00 00 00 00" node scripts/cv/cv.mjs [sortie.pdf]
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
const { chromium } = createRequire('/')('playwright');
const tel = process.env.TEL?.trim();
if (!tel) throw new Error('Indiquer le numéro : TEL="…" node scripts/cv/cv.mjs');
const ici = new URL('./', import.meta.url).pathname;
const sortie = process.argv[2] ?? new URL('../../public/cv/gaspard-bayle-cv.pdf', import.meta.url).pathname;
const annees = [2021, 2022, 2023, 2024, 2025, 2026, 2027]
  .map((a, i) => `<p class="f" style="left:${75.2 + i * 88.8}px;top:371.5px;translate:-50%;font-size:11.73px;font-family:Display;font-weight:700">${a}</p>`)
  .join('');
const html = readFileSync(`${ici}cv.html`, 'utf8')
  .replace('{{tel}}', tel)
  .replace('{{lien-tel}}', tel.replace(/\D/g, '').replace(/^0/, '+33'))
  .replace('{{annees}}', annees);
const essai = `${ici}.cv-rendu.html`;
writeFileSync(essai, html);
const nav = await chromium.launch();
try {
  const page = await nav.newPage({ viewport: { width: 794, height: 1122 } });
  await page.goto(`file://${essai}`);
  await page.evaluate(() => document.fonts.ready);
  const place = await page.evaluate(() => ['.gauche', '.droite', '.bas'].map((s) => [s, Math.round(document.querySelector(s).getBoundingClientRect().bottom)]));
  console.log('bas des blocs (page : 1122)', place.join(' · '));
  await page.pdf({ path: sortie, preferCSSPageSize: true, printBackground: true, tagged: true });
} finally {
  await nav.close();
  rmSync(essai);
}
