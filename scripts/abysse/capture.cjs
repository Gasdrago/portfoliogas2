/**
 * Images de contrôle d'une merveille. Serveur de développement lancé (npm run dev -- --port 4399) :
 *   node scripts/abysse/capture.cjs stonehenge dossier [affiche,calque,face,gauche,droite,dos,pres,nue] [largeur]
 * VIE=1 ajoute plantes et poissons ; QUALITE=basse montre la version téléphone.
 * « calque » superpose l'affiche d'origine à la vue de l'œil.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const [, , id, dossier = 'captures', liste = 'affiche,gauche,droite,pres', largeur = '960'] = process.argv;
const VUES = {
  affiche: { vue: 'affiche' }, nue: { vue: 'affiche', nue: true },
  face: { az: 0, d: 70, h: 8 }, gauche: { az: -42, d: 58, h: 9 }, droite: { az: 48, d: 55, h: 6 }, dos: { az: 165, d: 60, h: 14 },
  haut: { az: 25, d: 60, h: 24, cy: 4 }, pres: { az: 20, d: 26, h: 4, cy: 7 }, large: { az: -25, d: 100, h: 14 },
};
(async () => {
  fs.mkdirSync(dossier, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const L = Number(largeur), H = Math.round((L * 9) / 16);
  const p = await b.newPage({ viewport: { width: L, height: H } });
  p.on('console', (m) => { if (m.type() !== 'debug' && !/GPU stall|\[vite\]/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 900)); });
  p.on('pageerror', (e) => console.log('[erreur]', e.message));
  await p.goto(`${process.env.ATELIER || 'http://localhost:4399'}/prototypes/abysse/?pret&m=${id}&q=${process.env.QUALITE || 'haute'}${process.env.VIE ? '&vie' : ''}`);
  await p.waitForFunction('window.pret', null, { timeout: 90000 });
  for (const v of (liste.includes(';') || liste.includes('{') ? liste.split(';') : liste.split(','))) {
    const t = Date.now();
    const o = VUES[v === 'calque' ? 'affiche' : v] || JSON.parse(v);
    const i = await p.evaluate((x) => { window.atelier.voir(x); return window.atelier.image(); }, o);
    const f = path.join(dossier, `${id}-${v.replace(/\W+/g, '_')}.png`);
    if (v === 'calque') {
      const n = fs.readFileSync(`src/scripts/abysse/merveilles/${id}.ts`, 'utf8').match(/affiche: '(\d+)'/)[1];
      const img = `data:image/png;base64,${fs.readFileSync(`src/assets/lab/typographie/${n}.png`).toString('base64')}`;
      await p.evaluate(async (s) => { const e = new Image(); e.id = 'calque'; e.src = s; e.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;opacity:.5'; await e.decode(); document.body.append(e); }, img);
    }
    await p.screenshot({ path: f });
    await p.evaluate(() => document.getElementById('calque')?.remove());
    console.log(v, `${Date.now() - t} ms`, JSON.stringify(i), f);
  }
  await b.close();
})();
