/**
 * Écrans et champs de la présentation, photographiés sur la page elle-même.
 * `npm run build && npm run preview`, puis `node scripts/presentations/inrae/captures.mjs`.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const { chromium } = createRequire('/')('playwright');
const url = process.env.URL ?? 'http://localhost:4321/projets/inrae/';
const sortie = new URL('./rendu/captures/', import.meta.url).pathname;
mkdirSync(sortie, { recursive: true });

const ACCUEIL = 0.4, ACTIVITE = 1.4, SURFACE = 2.4, PROPOSITION = 3.4, SANS = 4.2, AVEC = 4.8, DECIDER = 5.7;
/** `tel` : l'écran seul ; `scene` : le champ derrière, à sa place ; `champ` : le champ sans rien devant. */
const vues = [
  { nom: 'accueil', etape: ACCUEIL, tel: true },
  { nom: 'activite', etape: ACTIVITE, tel: true },
  { nom: 'surface', etape: SURFACE, tel: true },
  { nom: 'proposition', etape: PROPOSITION, tel: true, scene: true, attente: 4600 },
  { nom: 'desherbeur-avec', etape: AVEC, avec: 'avec', tel: true },
  { nom: 'decider', etape: DECIDER, tel: true, scene: true },
  { nom: 'tracteur-sans', activite: 'Céréales', ha: 58, etape: SANS, avec: 'sans', tel: true },
  { nom: 'tracteur-avec', activite: 'Céréales', ha: 58, etape: AVEC, avec: 'avec', tel: true },
  { nom: 'ble', activite: 'Céréales', ha: 40, etape: ACTIVITE, champ: true },
  { nom: 'salade', activite: 'Maraîchage', ha: 36, etape: ACTIVITE, champ: true },
  { nom: 'herbe', activite: 'Élevage', ha: 40, etape: ACTIVITE, champ: true },
  { nom: 'vigne', activite: 'Viticulture', ha: 40, etape: ACTIVITE, champ: true },
  { nom: 'ha-petit', ha: 36, etape: SURFACE, champ: true },
  { nom: 'ha-grand', ha: 100, etape: SURFACE, champ: true },
];

const navigateur = await chromium.launch();
const prendre = async (v) => {
  const page = await navigateur.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: v.tel ? 2.5 : 1 });
  await page.goto(url, { waitUntil: 'load' });
  await page.addStyleTag({
    content: `
      [data-header], .progress { display: none !important; }
      .par__texte { opacity: 0 !important; }
      .js .tel { height: 50rem !important; }
      ${v.champ ? '.par__cadre { position: absolute !important; left: -999rem; } .par__scene::before { display: none !important; }' : ''}`,
  });
  const aller = (etape) =>
    page.evaluate((etape) => {
      window.dispatchEvent(new Event('resize'));
      const r = document.querySelector('[data-par-piste]').getBoundingClientRect();
      scrollTo({ top: r.top + scrollY + ((r.height - innerHeight) * etape) / 6, behavior: 'instant' });
    }, etape);
  const cocher = (valeur) => page.evaluate((valeur) => document.querySelector(`input[value="${valeur}"]`).click(), valeur);
  await aller(ACTIVITE);
  await page.waitForTimeout(700);
  if (v.activite) await cocher(v.activite);
  if (v.ha)
    await page.evaluate((ha) => {
      const c = document.querySelector('[data-par-surface]');
      c.value = ha;
      c.dispatchEvent(new Event('input', { bubbles: true }));
    }, v.ha);
  if (v.etape > PROPOSITION) {
    await aller(PROPOSITION);
    await page.waitForTimeout(700);
  }
  await aller(v.etape);
  await page.waitForTimeout(700);
  if (v.avec) await cocher(v.avec);
  await page.waitForTimeout(v.attente ?? 3600);
  const tel = page.locator('.tel');
  if (v.tel) {
    await tel.screenshot({ path: `${sortie}tel-${v.nom}.jpg`, type: 'jpeg', quality: 88 });
    const m = await tel.evaluate((n) => ({ ...n.getBoundingClientRect().toJSON(), rayon: getComputedStyle(n).borderRadius }));
    console.log(v.nom, Math.round(m.x), Math.round(m.y), Math.round(m.width), Math.round(m.height), m.rayon);
  }
  if (v.scene || v.champ) {
    if (v.scene) await tel.evaluate((n) => (n.style.opacity = '0'));
    await page.screenshot({ path: `${sortie}champ-${v.nom}.jpg`, type: 'jpeg', quality: 84, scale: 'css' });
  }
  await page.close();
};
// Trois pages à la fois : le champ animé occupe le processeur.
const choix = process.argv.slice(2);
const file = vues.filter((v) => !choix.length || choix.includes(v.nom));
await Promise.all([0, 1, 2].map(async () => { while (file.length) await prendre(file.shift()); }));
await navigateur.close();
