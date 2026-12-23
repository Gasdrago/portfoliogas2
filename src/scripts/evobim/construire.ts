/** Le dessin devient maquette : le soleil s'arrête, s'ouvre, et l'on tourne autour. */
import { reducedMotion } from '../motion';
import { lerp, smooth } from '../recit/outils';
import { montrer, scene } from '../recit/scene';
import { JOUR, NUIT, alentours, batiment, disque, estPortrait, os, rayon, type Case } from './dessin';
import { lirePlan, suivre } from './etat';
import type { Maquette, Module, Pose } from './maquette';
import { HAUTE, LARGE, USAGES, type Usage } from './plan';
import { ciel, terre, toile, type Cadre } from './scenes';

const FIN = 6.1;
const T = [0, 1.55, 2.45, 3.4, 4.4, 5.3];

const suivant = (u: Usage): Usage => USAGES[(USAGES.indexOf(u) + 2) % USAGES.length];
/** Trois modules bien visibles depuis la gauche, un par niveau. */
const ECHANGES = { large: [6, 13, 8], haute: [4, 9, 14] };

export const initConstruire = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-ev-maquette]');
  if (!piste || reducedMotion()) return;
  const etapes = Array.from(piste.querySelectorAll<HTMLElement>('[data-etape]'));
  const dessus = piste.querySelector<HTMLCanvasElement>('[data-ev-trait]')!;
  const dessous = piste.querySelector<HTMLCanvasElement>('[data-ev-volume]')!;
  let u = 0;
  let maquette: Maquette | null = null;
  let modules: Module[] = [];
  let entrants: Module[] = [];
  let demande = '';
  let cadre: Cadre | null = null;
  let vieux = '';

  const volume = (c: Cadre, m = maquette) => {
    if (!m || m.trame !== c.trame) return;
    const portrait = c.trame === HAUTE;
    const plan = lirePlan();
    const echanges = portrait ? ECHANGES.haute : ECHANGES.large;
    const tourne = smooth(u, 1.5, 2.5);
    const retour = smooth(u, 4.2, 5.7);
    plan.forEach((usage, i) => {
      const j = echanges.indexOf(i);
      // La façade descend le long des poteaux, colonne après colonne.
      const col = i % c.trame.nx;
      const niv = Math.floor(i / c.trame.nx);
      const d = 4.25 + (col / c.trame.nx) * 0.45 + (niv / c.trame.nz) * 0.25;
      const ferme = smooth(u, d, d + 0.42);
      m.fermer(j < 0 ? modules[i] : entrants[j], ferme);
      if (j < 0) {
        m.placer(modules[i], usage, i, 0, 0);
        return;
      }
      m.fermer(modules[i], 0);
      const a = 2.45 + j * 0.13;
      const sort = smooth(u, a, a + 0.4);
      const part = smooth(u, a + 0.34, a + 0.85);
      m.placer(modules[i], usage, i, sort * 330, 0, part ** 1.5 * 1500);
      modules[i].groupe.visible = part < 1;
      const b = 3.4 + j * 0.13;
      const vient = smooth(u, b - 0.3, b + 0.25);
      const entre = smooth(u, b + 0.2, b + 0.62);
      m.placer(entrants[j], suivant(usage), i, (1 - entre) * 330, 1 - smooth(u, 5.0, 5.3), (1 - vient) ** 1.5 * 1500);
      entrants[j].groupe.visible = vient > 0;
    });
    const p: Pose = {
      tour: lerp(0, portrait ? -31 : -27, tourne) + retour * (portrait ? 9 : 8),
      haut: lerp(0, 13, tourne) - retour * 6.5,
      ouverture: lerp(0.7, 17, tourne),
      zoom: lerp(1, portrait ? 0.76 : 0.84, tourne),
      dx: lerp(0, portrait ? 0.03 : 0.035, tourne),
      dy: lerp(0, portrait ? -0.01 : -0.015, tourne),
    };
    const o = os(c.trame);
    const leve = smooth(u, 4.9, 5.9);
    m.astre.visible = leve > 0;
    const r = portrait ? 330 : 300;
    // Il se lève derrière les pièces, puis dépasse du toit.
    m.astre.scale.setScalar(Math.max(0.01, r * Math.min(1, leve * 2.2)));
    m.astre.position.set(lerp(o.w * 0.4, portrait ? 60 : 90, leve), lerp(o.h * 0.42, o.h * (portrait ? 0.86 : 0.98), leve), -760);
    m.astre.rotation.y = (p.tour * Math.PI) / 180;
    m.cadrer(c, p);
    m.rendre();
  };

  const redessiner = toile(dessus, (c) => {
    cadre = c;
    // Téléphone tourné : l'autre trame.
    if (maquette && maquette.trame !== c.trame) construire();
    const { g, w, h, sol, dpr, vue, trame } = c;
    const pret = !!maquette && maquette.trame === trame;
    const ouvre = pret ? smooth(u, 0.98, 1.5) : 0;
    dessus.style.visibility = ouvre >= 1 ? 'hidden' : 'visible';
    if (ouvre < 1) {
      const o = os(trame);
      const cases: Case[] = lirePlan().map((usage) => ({ usage }));
      ciel(c, JOUR.papier);
      batiment(g, vue, dpr, trame, cases, JOUR);
      alentours(g, vue, dpr, trame, JOUR);
      terre(c);
      const r0 = rayon(trame) * vue.k;
      const cx = vue.x + (o.w / 2) * vue.k;
      const q = smooth(u, 0.05, 0.75);
      const d = { x: lerp(-r0 * 1.1, cx, q), y: sol - (o.h / 2) * vue.k, r: lerp(r0, Math.hypot(w, h) * 1.02, ouvre) };
      // La nuit s'éclaire : dans le disque, le trait laisse place au volume.
      const jour = pret ? smooth(u, 0.74, 1.0) : 0;
      g.save();
      disque(g, d, dpr);
      g.clip();
      if (jour > 0) g.clearRect(0, 0, w, h);
      if (jour < 1) {
        g.globalAlpha = 1 - jour;
        g.fillStyle = NUIT.papier;
        g.fillRect(0, 0, w, h);
        if (jour === 0) {
          batiment(g, vue, dpr, trame, cases, NUIT);
          alentours(g, vue, dpr, trame, NUIT);
          terre(c);
        }
      }
      g.restore();
    }
    if (u > 0.7) volume(c);
    piste.dataset.etat = ouvre >= 1 ? 'volume' : u > 0.74 && pret ? 'passage' : 'trait';
  });

  /** Sans 3D, la section redevient une image fixe. */
  const construire = () =>
    charger().catch(() => {
      piste.dataset.sans3d = '';
      piste.classList.remove('est-anime');
      etapes[0].removeAttribute('style');
    });

  const charger = async () => {
    const trame = estPortrait() ? HAUTE : LARGE;
    const cle = `${trame.nx}`;
    if (demande === cle) return;
    demande = cle;
    maquette?.detruire();
    maquette = null;
    const { creerMaquette } = await import('./maquette');
    const m = await creerMaquette(dessous, trame);
    if (demande !== cle) return;
    modules = Array.from({ length: 15 }, () => m.creerModule());
    entrants = Array.from({ length: 3 }, () => m.creerModule(true));
    await m.chauffer();
    if (demande !== cle) return;
    // Un premier rendu hors de vue : tout est en place avant le passage au volume.
    const avant = u;
    u = 0.9;
    if (cadre) volume(cadre, m);
    u = avant;
    maquette = m;
    piste.dataset.prete = '';
    redessiner();
  };
  new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) construire();
    },
    { rootMargin: '250% 0px' },
  ).observe(piste);
  suivre(() => {
    const p = lirePlan().join();
    if (p !== vieux) redessiner();
    vieux = p;
  });

  scene('[data-ev-maquette]', () => (p) => {
    if (piste.dataset.sans3d !== undefined) return;
    u = p * FIN;
    redessiner();
    etapes.forEach((el, i) => {
      const a = i ? smooth(u, T[i], T[i] + 0.14) : 1;
      const b = i < T.length - 1 ? smooth(u, T[i + 1] - 0.14, T[i + 1] - 0.02) : 0;
      montrer(el, a * (1 - b), (1 - a) * 16 - b * 16);
    });
  });
};
