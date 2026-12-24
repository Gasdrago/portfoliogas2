/**
 * Essais de la visite dans un vrai navigateur : node scripts/abysse/essais.cjs (serveur de dev sur 4399).
 * Le dessin est neutralisé : seuls la nage, les collisions, les alignements et l'interface sont vérifiés.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const SRC = `${__dirname}/../../src/scripts/abysse`;
const URL = process.env.SITE || 'http://localhost:4399/lab/merveilles/';
let ratés = 0;
const dit = (ok, quoi, detail = '') => { if (!ok) ratés++; console.log(`${ok ? 'ok ' : 'RATÉ'} ${quoi}${detail ? ' : ' + detail : ''}`); };

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const err = [];
  p.on('pageerror', (e) => err.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) err.push(m.text()); });
  await p.goto(`${URL}?q=basse`);
  await p.waitForSelector('[data-etat=pret]', { timeout: 60000 });
  await p.evaluate(() => {
    visite.arreter();
    visite.monde.rendre = function (dt) { this.temps += dt; this.camera.updateMatrixWorld(); this.lettres(dt); };
    window.pas = (s) => { for (let t = 0; t < s; t += 1 / 60) visite.image(1 / 60); };
    window.ici = () => ({ s: visite.nage.s, v: visite.nage.v, mode: visite.nage.mode, al: visite.alignee, p: visite.monde.camera.position.toArray() });
  });
  await p.click('[data-plonger]');
  const pas = (s) => p.evaluate((q) => { pas(q); return ici(); }, s);
  const c = await p.evaluate(() => ({ o: visite.parcours.oeils, L: visite.parcours.longueur, nb: visite.nb }));

  // Sans rien faire, le courant amène au premier alignement et s'y tient.
  let e = await pas(50);
  dit(Math.abs(e.s - c.o[0]) < 0.05, 'le courant s’arrête au premier œil', `${e.s.toFixed(2)} / ${c.o[0].toFixed(2)}`);
  e = await pas(20);
  dit(Math.abs(e.s - c.o[0]) < 0.05, 'et il y reste');

  // À la molette, toutes les merveilles s'alignent l'une après l'autre.
  await p.mouse.move(640, 360);
  for (let i = 0; i < c.nb; i++) {
    let crans = 0;
    while ((e = await p.evaluate(() => ici())).s < c.o[i] - 6 && crans < 120) { await p.mouse.wheel(0, 120); await pas(0.25); crans++; }
    e = await pas(9);
    const prete = await p.evaluate((k) => new Promise((r) => { const t = Date.now(); const f = () => { const m = visite.donnees(k); const q = m && visite.monde.poses.get(m.id); if (!m || q || Date.now() - t > 8000) r(m ? !!q : null); else setTimeout(f, 60); }; f(); }), i);
    if (prete === null) { console.log(`--  merveille ${i} absente`); await p.mouse.wheel(0, 240); await pas(0.3); await p.mouse.wheel(0, 240); await pas(0.3); await p.mouse.wheel(0, 240); await pas(0.3); continue; }
    e = await pas(6);
    dit(e.al === i, `alignement ${i}`, `${crans} crans, s ${e.s.toFixed(1)}`);
    const nom = await p.evaluate(() => document.querySelector('.carte.la .carte__nom')?.textContent);
    dit(!!nom, `  carte : ${nom}`);
    // Dégagement du parcours : la caméra ne passe pas dans la pierre.
    // Les collisions se calculent par tranches : on attend qu'elles soient là.
    await p.waitForFunction((i) => visite['obstacles'].grilles.has(visite.donnees(i).id), i, { timeout: 60000 });
    const choc = await p.evaluate(([a, z]) => { const V = visite.monde.camera.position.constructor; let n = 0, pire = 0; for (let s = a; s < z; s += 0.5) { const q = new V(), d = new V(); visite.parcours.lire(s, q, d); const r = q.clone(); visite['obstacles'].pousser(r, 0.6); const x = r.distanceTo(q); if (x > 0.05) { n++; pire = Math.max(pire, x); } } return [n, +pire.toFixed(2)]; }, [i ? (c.o[i - 1] + c.o[i]) / 2 : 0, i < c.nb - 1 ? (c.o[i] + c.o[i + 1]) / 2 : c.L]);
    dit(!choc[0], '  parcours dégagé', choc[0] ? `${choc[0]} points, jusqu’à ${choc[1]} m dans l’obstacle` : '');
    for (let k = 0; k < 4; k++) { await p.mouse.wheel(0, 240); await pas(0.25); }
  }

  // Nage libre : la pierre arrête, puis la molette ramène au courant.
  await p.evaluate(() => visite.sauter(5));
  await pas(0.2);
  await p.keyboard.down('KeyW');
  e = await pas(14);
  await p.keyboard.up('KeyW');
  dit(e.mode === 'libre', 'le clavier libère la nage');
  const libre = await p.evaluate(() => { const V = visite.monde.camera.position; const r = V.clone(); return visite['obstacles'].pousser(r, 0.6) ? r.distanceTo(V) : 0; });
  dit(libre < 0.12, 'on ne traverse rien', `${libre.toFixed(2)} m`);
  await p.mouse.wheel(0, 120);
  e = await pas(7);
  dit(e.mode === 'courant', 'la molette ramène au courant');

  // Souris : appui maintenu pour nager, glisser pour regarder.
  await p.mouse.move(640, 360); await p.mouse.down(); await p.waitForTimeout(350);
  const av = await p.evaluate(() => ici()); e = await pas(2); await p.mouse.up();
  dit(Math.hypot(...e.p.map((x, i) => x - av.p[i])) > 6, 'l’appui maintenu fait nager');

  // Fin du parcours : les treize affiches.
  await p.evaluate(() => { visite.nage.aller(visite.parcours.longueur - 8); });
  for (let k = 0; k < 6; k++) { await p.mouse.wheel(0, 240); await pas(0.5); }
  await p.waitForTimeout(100);
  dit(await p.evaluate(() => document.querySelector('.treize').open), 'la fin ouvre les treize affiches');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(120);
  dit(await p.evaluate(() => !document.querySelector('.treize').open && !visite.nage.fige), 'Échap referme et rend la nage');
  dit(!err.length, 'aucune erreur', err.slice(0, 3).join(' | '));

  // Direct3D (Windows) refuse textureLod sur la carte d'ombre à l'étage des sommets : la page y reste blanche.
  const fautes = fs.readdirSync(SRC, { recursive: true }).filter((f) => f.endsWith('.ts') && /textureLod\(tOmbre/.test(fs.readFileSync(`${SRC}/${f}`, 'utf8')));
  dit(!fautes.length, 'ombres lisibles sous Windows', fautes.join(', '));

  // Carte graphique perdue en route : la galerie des affiches prend le relais.
  await p.evaluate(() => { visite.monde.rendu.getContext().getExtension('WEBGL_lose_context').loseContext(); });
  await p.waitForTimeout(400);
  dit(await p.evaluate(() => document.body.dataset.etat === 'repli' && document.querySelector('.treize').open && document.querySelector('.treize img').getBoundingClientRect().width > 200), 'carte graphique perdue : les treize affiches');
  if (process.env.IMAGE) await p.screenshot({ path: process.env.IMAGE });
  await b.close();
  console.log(ratés ? `${ratés} essai(s) raté(s)` : 'tout passe');
  process.exit(ratés ? 1 : 0);
})();
