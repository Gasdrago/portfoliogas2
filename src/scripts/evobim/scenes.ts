/** Les scènes dessinées : ouverture, précédents, vies successives. */
import { reducedMotion } from '../motion';
import { clamp, lerp, smooth } from '../recit/outils';
import { montrer, scene } from '../recit/scene';
import {
  JOUR, NUIT, alentours, batiment, cadrer, disque, estPortrait, lentille, os, poser, rayon, traits,
  type Accents, type Case, type Disque, type Encre, type Vue,
} from './dessin';
import { HAUTE, L, LARGE, VIES, gardes, type Trame } from './plan';
import { PRECEDENTS } from './precedents';

export const POLICE = '"Funnel Display Variable", "Helvetica Neue", Arial, sans-serif';

export interface Cadre {
  g: CanvasRenderingContext2D;
  w: number;
  h: number;
  dpr: number;
  /** Hauteur du sol, en pixels depuis le haut. */
  sol: number;
  trame: Trame;
  vue: Vue;
}

/** Part du cadre au-dessus du sol. */
const partCiel = (w: number, h: number): number => (h < 500 ? 0.68 : w < h ? 0.68 : 0.71);

/** Toile à la taille de son cadre ; `peindre` reçoit la mise en page du moment. */
export const toile = (canvas: HTMLCanvasElement, peindre: (c: Cadre) => void, part = partCiel) => {
  const g = canvas.getContext('2d')!;
  let c: Cadre;
  const mesurer = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const trame = estPortrait() ? HAUTE : LARGE;
    const sol = Math.round(h * part(w, h));
    c = { g, w, h, dpr, sol, trame, vue: cadrer(w, sol, trame) };
  };
  const redessiner = () => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    peindre(c);
  };
  mesurer();
  new ResizeObserver(() => {
    mesurer();
    redessiner();
  }).observe(canvas);
  document.fonts.load(`500 40px ${POLICE}`).then(redessiner);
  return redessiner;
};

export const ciel = ({ g, w, h, dpr }: Cadre, couleur: string) => {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = couleur;
  g.fillRect(0, 0, w, h);
};
export const terre = ({ g, w, h, dpr, sol }: Cadre) => {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = JOUR.encre;
  g.fillRect(0, sol, w, h - sol + 1);
};

/** Le mot change pendant que le soleil passe : l'ancien monte, le nouveau arrive. */
const motSuivant = (c: Cadre, q: number, alpha: number, avant: [string, string], apres: [string, string]) => {
  const { g } = c;
  const [a, b] = [smooth(q, 0.24, 0.36), smooth(q, 0.36, 0.5)];
  for (const [mots, vu, dy] of [[avant, 1 - a, -a * 14], [apres, b, (1 - b) * 14]] as const) {
    if (vu * alpha <= 0) continue;
    g.globalAlpha = vu * alpha;
    legende(c, mots, dy);
  }
  g.globalAlpha = 1;
};
const marge = (w: number) => clamp(w * 0.04, 20, 72);

/** Mot de l'usage et ligne de compte, dans le sol. */
const legende = (c: Cadre, [mot, ligne]: readonly [string, string], dy = 0) => {
  const { g, w, h, sol, dpr } = c;
  g.setTransform(dpr, 0, 0, dpr, 0, dy * dpr);
  const bas = h - sol;
  const m = marge(w);
  const etroit = w < 700;
  let taille = etroit ? Math.min(w * 0.13, bas * 0.27) : Math.min(bas * 0.44, w * 0.085);
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.fillStyle = '#fff';
  g.letterSpacing = `${-0.045 * taille}px`;
  g.font = `500 ${taille}px ${POLICE}`;
  const large = g.measureText(mot).width;
  const place = etroit ? w - 2 * m : w * 0.66;
  if (large > place) {
    taille *= place / large;
    g.letterSpacing = `${-0.045 * taille}px`;
    g.font = `500 ${taille}px ${POLICE}`;
  }
  const y = etroit ? sol + bas * 0.42 : sol + bas * 0.62;
  g.fillText(mot, m - taille * 0.05, y);
  const t2 = etroit ? 18 : clamp(w * 0.0165, 17, 26);
  g.letterSpacing = `${-0.015 * t2}px`;
  g.font = `400 ${t2}px ${POLICE}`;
  g.fillStyle = '#d6d6d6';
  g.textAlign = etroit ? 'left' : 'right';
  g.fillText(ligne, etroit ? m : w - m, etroit ? y + 34 : y);
};

export const initOuverture = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-ev-ouverture]');
  if (!piste) return;
  let p = 0;
  let entree = reducedMotion() ? 1 : 0;
  const redessiner = toile(piste.querySelector('canvas')!, (c) => {
    const { g, w, sol, dpr, vue, trame } = c;
    const o = os(trame);
    ciel(c, JOUR.papier);
    // Le soleil se lève derrière le toit, puis suit sa course et se couche.
    const lever = 1 - (1 - smooth(entree, 0, 0.75)) ** 2;
    const r = (trame.nx < trame.nz ? 200 : 232) * vue.k;
    const x0 = vue.x + (trame.nx < trame.nz ? 60 : 78) * vue.k;
    const x = lerp(x0, Math.min(w - r * 0.7, vue.x + (o.w + 190) * vue.k), smooth(p, 0, 0.95));
    const haut = sol - (o.h - 40) * vue.k;
    const y = lerp(sol + r * 1.1, haut, lever) - Math.sin(p * Math.PI) * r * 0.25 + smooth(p, 0.3, 1) ** 2 * (sol - haut + r * 1.1);
    g.fillStyle = JOUR.encre;
    disque(g, { x, y, r }, dpr);
    g.fill();
    const n = VIES[0].plan.length;
    const cases: Case[] = VIES[4].plan.map((usage, i) => ({ usage, monte: smooth(entree, 0.25 + (i / n) * 0.45, 0.5 + (i / n) * 0.5) }));
    batiment(g, vue, dpr, trame, cases, JOUR);
    alentours(g, vue, dpr, trame, JOUR);
    terre(c);
  });
  if (!reducedMotion()) {
    let t0 = 0;
    const jouer = (t: number) => {
      t0 ||= t;
      entree = Math.min(1, (t - t0) / 1900);
      redessiner();
      if (entree < 1) requestAnimationFrame(jouer);
    };
    requestAnimationFrame(jouer);
  }
  scene('[data-ev-ouverture]', () => (q) => {
    p = q;
    redessiner();
  });
};

export const initPrecedents = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-ev-precedents]');
  if (!piste) return;
  const etapes = Array.from(piste.querySelectorAll<HTMLElement>('[data-etape]'));
  const mots: [string, string][][] = [
    [['Une gare.', '1900'], ['Un musée.', '1986']],
    [['Une prison.', '1851'], ['Un hôtel.', '2007']],
  ];
  // Sans mouvement, la scène s'arrête sur la question.
  let u = reducedMotion() ? 5.3 : 0;
  const redessiner = toile(piste.querySelector('canvas')!, (c) => {
    const { g, w, sol, dpr } = c;
    ciel(c, JOUR.papier);
    const pas = Math.max(w * 1.15, 700);
    const glisse = smooth(u, 1.55, 2.35);
    let actif = glisse < 0.5 ? 0 : 1;
    let passe = 0;
    PRECEDENTS.forEach((b, i) => {
      // Sur un téléphone, on s'approche de la façade et le cadre la parcourt.
      const etroit = w < sol * 1.1;
      const k = Math.min(((etroit ? 2.1 : 0.9) * w) / b.w, (sol * 0.82) / 580);
      const depart = 0.45 + i * 1.95;
      const q = clamp((u - depart) / 1.05);
      const lw = b.w * k;
      const debord = Math.max(0, lw - w * 0.9);
      const x = (w - lw) / 2 + debord * (0.5 - q) + (i - glisse) * pas;
      if (x > w || x + lw < 0) return;
      const r = Math.max(300 * k, sol * 0.36);
      const d: Disque = { x: lerp(-r * 1.15, w + r * 1.15, q), y: sol - 235 * k, r: q > 0 && q < 1 ? r : 0 };
      if (i === actif) passe = q;
      const vue = { k, x, y: sol };
      const peindre = (e: Encre, moitie: 'avant' | 'apres') => {
        poser(g, vue, dpr);
        g.lineJoin = 'round';
        g.fillStyle = e.papier;
        g.fill(new Path2D(b.masse));
        traits(g, moitie === 'avant' ? b.avant : b.apres, k, e);
        traits(g, b.facade, k, e);
      };
      for (const [a, z, m] of [[d.x, w, 'avant'], [0, d.x, 'apres']] as const) {
        if (z <= a) continue;
        g.save();
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.beginPath();
        g.rect(a, 0, z - a, sol);
        g.clip();
        peindre(JOUR, m);
        g.restore();
      }
      if (d.r) {
        g.save();
        disque(g, d, dpr);
        g.clip();
        g.fillStyle = NUIT.papier;
        g.fill();
        peindre(NUIT, 'apres');
        g.restore();
      }
    });
    terre(c);
    const fin = smooth(u, 3.75, 3.95);
    if (fin < 1) {
      const vu = (1 - fin) * (glisse > 0 && glisse < 1 ? Math.abs(glisse * 2 - 1) : 1);
      motSuivant(c, passe, vu, mots[actif][0], mots[actif][1]);
    }
    etapes.forEach((el, i) => {
      const a = smooth(u, 3.95 + i * 0.75, 4.15 + i * 0.75);
      const b = i ? 0 : smooth(u, 4.5, 4.68);
      if (piste.classList.contains('est-anime')) montrer(el, a * (1 - b), (1 - a) * 18 - b * 18);
    });
  });
  scene('[data-ev-precedents]', () => (q) => {
    u = q * 5.3;
    redessiner();
  });
};

/** Durées, en hauteurs d'écran. */
const DEBUT = 3.1;
const PASSAGE = 0.95;
export const initVies = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-ev-vies]');
  if (!piste) return;
  const etapes = Array.from(piste.querySelectorAll<HTMLElement>('[data-etape]'));
  const lignes = VIES.map((v, i) => {
    if (!i) return 'Quinze modules sur une même structure.';
    const g = gardes(VIES[i - 1].plan, v.plan);
    return `${15 - g} modules changent, ${g} restent.`;
  });
  let u = reducedMotion() ? DEBUT + 4 * PASSAGE : 0;
  const redessiner = toile(piste.querySelector('canvas')!, (c) => {
    const { g, w, dpr, vue, trame, sol } = c;
    const o = os(trame);
    ciel(c, JOUR.papier);
    const t = Math.max(0, u - DEBUT) / PASSAGE;
    const i = Math.min(VIES.length - 2, Math.floor(t));
    const q = clamp((t - i - 0.12) / 0.8);
    const r = rayon(trame) * vue.k;
    // Une course légèrement cintrée, centrée sur le bâtiment à mi-chemin.
    const d: Disque = { x: lerp(-r * 1.08, w + r * 1.08, q), y: sol - (o.h / 2) * vue.k + (2 * q - 1) ** 2 * r * 0.22, r: q > 0 && q < 1 ? r : 0 };
    const [A, B] = [VIES[i].plan, VIES[i + 1].plan];
    const cases = (dedans: boolean): Case[] =>
      A.map((a, n) => {
        const cx = vue.x + ((n % trame.nx) + 0.5) * L * vue.k;
        const passe = dedans || q >= 1 || (q > 0 && cx < d.x);
        const changeAvant = i > 0 && VIES[i - 1].plan[n] !== a;
        if (passe) return { usage: B[n], neuf: B[n] === a ? 0 : 1 };
        const monte = smooth(u, 2.25 + (n / 15) * 0.45, 2.45 + (n / 15) * 0.45);
        return { usage: a, monte: i ? 1 : monte, neuf: changeAvant ? 1 - smooth(t - i, 0.02, 0.14) : 0 };
      });
    const pic = (a: number) => smooth(u, a, a + 0.12) * (1 - smooth(u, a + 0.48, a + 0.58));
    const acc: Accents = { poteaux: pic(0.5), hauteur: pic(1.08), escalier: pic(1.66) };
    lentille(g, dpr, d, (e, dedans) => {
      batiment(g, vue, dpr, trame, cases(dedans), e, acc);
      alentours(g, vue, dpr, trame, e);
    });
    terre(c);
    const mot = smooth(u, 2.7, 2.9);
    if (mot > 0) {
      motSuivant(c, q, mot, [VIES[i].nom, lignes[i]], [VIES[i + 1].nom, lignes[i + 1]]);
    }
  });
  const T = [0, 0.5, 1.08, 1.66, 2.26, 2.7];
  scene('[data-ev-vies]', () => (p) => {
    u = p * (DEBUT + 4 * PASSAGE + 0.25);
    redessiner();
    etapes.forEach((el, i) => {
      const a = i ? smooth(u, T[i], T[i] + 0.1) : 1;
      const b = smooth(u, T[i + 1] - 0.08, T[i + 1]);
      montrer(el, a * (1 - b), (1 - a) * 16 - b * 16);
    });
  });
};
