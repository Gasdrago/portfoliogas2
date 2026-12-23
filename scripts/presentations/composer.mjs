/** Commun aux présentations : page HTML des planches, contrôle de mise en page, images du site et PDF. */
import { createRequire } from 'node:module';
import { cpSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';

const { chromium } = createRequire('/')('playwright');
const racine = new URL('../../', import.meta.url).pathname;

const INSTRUMENT = {
  fichier: '@fontsource-variable/instrument-sans/files/instrument-sans-latin-standard-normal.woff2',
  css: "font-family:'Instrument Sans Variable';font-weight:400 700;font-stretch:75% 100%",
};

/** `ici` : dossier de la présentation, avec style.css et rendu/images. */
export const composer = async ({ ici, suite, titre, dossier, fichier, police = INSTRUMENT }) => {
  const rendu = `${ici}rendu/`;
  cpSync(`${racine}node_modules/${police.fichier}`, `${rendu}sans.woff2`);
  const fonte = `@font-face{src:url(sans.woff2) format('woff2-variations');${police.css}}`;
  writeFileSync(
    `${rendu}index.html`,
    `<!doctype html><html lang="fr"><meta charset="utf-8"><title>${titre}</title><style>${fonte}${readFileSync(`${ici}style.css`, 'utf8')}</style><body>${suite.map((p) => p.html).join('\n')}</body></html>`,
  );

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

  const sortie = racine + dossier;
  mkdirSync(sortie, { recursive: true });
  for (const f of readdirSync(sortie)) unlinkSync(sortie + f);
  const cadres = await page.$$('section');
  for (const [i, c] of cadres.entries()) await c.screenshot({ path: `${sortie}${String(i + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 88 });
  writeFileSync(`${sortie}alts.json`, JSON.stringify(suite.map((p) => p.alt), null, 2) + '\n');

  const pdf = racine + fichier;
  mkdirSync(`${racine}public/presentations`, { recursive: true });
  await page.pdf({ path: pdf, width: '1920px', height: '1080px', printBackground: true, tagged: true });
  await navigateur.close();
  console.log(suite.length, 'planches, PDF', (statSync(pdf).size / 1e6).toFixed(1), 'Mo');
};
