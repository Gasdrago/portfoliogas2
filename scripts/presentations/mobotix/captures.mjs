/**
 * Écrans de l'application et scènes du défi, photographiés sur la page elle-même.
 * `npm run build && npm run preview`, puis `node scripts/presentations/mobotix/captures.mjs`.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const { chromium } = createRequire('/')('playwright');
const url = process.env.URL ?? 'http://localhost:4321/projets/mobotix-sun-scan/';
const sortie = new URL('./rendu/captures/', import.meta.url).pathname;
mkdirSync(sortie, { recursive: true });

const navigateur = await chromium.launch();
const ouvrir = async (deviceScaleFactor) => {
  const page = await navigateur.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor });
  await page.goto(url, { waitUntil: 'load' });
  await page.addStyleTag({ content: '[data-header], .progress { display: none !important; } .tel { height: 47rem !important; }' });
  return page;
};

const ecrans = async () => {
  const page = await ouvrir(2.5);
  const tel = page.locator('.appli .tel');
  const prendre = async (nom) => {
    await tel.evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(1500);
    await tel.screenshot({ path: `${sortie}tel-${nom}.jpg`, type: 'jpeg', quality: 90 });
  };
  await prendre('demarrage');
  for (const e of ['accueil', 'chiffres', 'alerte']) {
    await page.click(`[role="tab"][data-appli-vers="${e}"]`);
    await prendre(e);
  }
  await page.click('[data-appli-geste="localiser"]');
  await page.mouse.move(5, 5);
  await prendre('localiser');
  await page.click('.appli__cote [data-appli-lieu]');
  await prendre('neige');
  const m = await tel.evaluate((n) => ({ l: n.offsetWidth, h: n.offsetHeight, r: getComputedStyle(n).borderRadius }));
  console.log('écran', m.l, m.h, m.r);
  await page.close();
};

const defi = async () => {
  const page = await ouvrir(1);
  await page.addStyleTag({ content: '.garde__voile, .garde__texte, .garde__mention, .garde__barre, .alerte { display: none !important; } .garde .nageur { opacity: 1 !important; }' });
  const garde = page.locator('.garde');
  await garde.evaluate((n) => scrollTo({ top: n.getBoundingClientRect().top + scrollY, behavior: 'instant' }));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${sortie}garde-sans.jpg`, type: 'jpeg', quality: 90 });
  await garde.evaluate((n) => (n.dataset.etat = 'scan'));
  await page.waitForTimeout(1600);
  await garde.evaluate((n) => (n.dataset.etat = 'alerte'));
  await page.waitForTimeout(3600);
  await page.screenshot({ path: `${sortie}garde-avec.jpg`, type: 'jpeg', quality: 90 });
  const m = await garde.evaluate((n) => { const r = n.querySelector('.mer--l [data-nageur="aide"]').getBoundingClientRect(); return [r.left, r.top, r.width].map(Math.round); });
  console.log('personne en difficulté', m.join(' '));
  await page.close();
};

await Promise.all([ecrans(), defi()]);
await navigateur.close();
