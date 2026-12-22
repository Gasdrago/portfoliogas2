/**
 * Couvertures INRAE, photographiées depuis la page elle-même.
 * `npm run build && npm run preview`, puis `node scripts/inrae-couverture.mjs`
 * (Playwright requis). Produit src/assets/projects/inrae/visuels/*.jpg.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const { chromium } = createRequire('/')('playwright');
const url = process.env.URL ?? 'http://localhost:4321/projets/inrae/';
const dossier = 'src/assets/projects/inrae/visuels';
mkdirSync(dossier, { recursive: true });

const vues = [
  // Paysage : le questionnaire au milieu des salades.
  { nom: 'couverture', w: 1200, h: 750, echelle: 1.6, etape: 1.4 },
  // Portrait : la proposition, le robot dans son rang.
  { nom: 'vignette', w: 900, h: 1125, echelle: 1.6, etape: 3.4 },
];

const navigateur = await chromium.launch();
for (const v of vues) {
  const page = await navigateur.newPage({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: v.echelle });
  await page.goto(url, { waitUntil: 'load' });
  await page.addStyleTag({
    content: `
      .par__scene::before { display: none !important; }
      .par__texte { position: absolute !important; left: -999rem; }
      .js .par__cadre { grid-template-columns: auto !important; justify-content: center; }
      .js .tel { height: min(46rem, calc(100svh - 7rem)) !important; }
      [data-header], .progress { display: none !important; }`,
  });
  await page.waitForTimeout(500);
  await page.evaluate((etape) => {
    window.dispatchEvent(new Event('resize'));
    const r = document.querySelector('[data-par-piste]').getBoundingClientRect();
    window.scrollTo({ top: r.top + scrollY + ((r.height - innerHeight) * etape) / 6, behavior: 'instant' });
  }, v.etape);
  await page.waitForTimeout(v.etape > 3 ? 4600 : 2500);
  await page.screenshot({ path: `${dossier}/${v.nom}.jpg`, type: 'jpeg', quality: 90 });
  await page.close();
  console.log('✓', v.nom);
}
await navigateur.close();
