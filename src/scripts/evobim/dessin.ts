/** Le trait d'EvoBIM sur canvas : bâtiment, sol, soleil, et le soleil qui sert de lentille. */
import { clamp } from '../recit/outils';
import { ARBRE, H, L, MODULES, gens, ossature, type Trait, type Trame, type Usage } from './plan';

export interface Encre {
  encre: string;
  papier: string;
  rouge: string;
}
export const JOUR: Encre = { encre: '#0b0b0b', papier: '#ffffff', rouge: '#d9300f' };
export const NUIT: Encre = { encre: '#ffffff', papier: '#0b0b0b', rouge: '#ff6a4a' };

/** Placement : échelle, abscisse du premier poteau, ordonnée du sol, en pixels. */
export interface Vue {
  k: number;
  x: number;
  y: number;
}
export interface Case {
  usage: Usage;
  /** 1 : tout juste arrivé, en rouge ; 0 : à l'encre. */
  neuf?: number;
  /** Part montée, du bas vers le haut. */
  monte?: number;
  /** Atténuation, pour les vues par acteur. */
  pale?: number;
}

type G = CanvasRenderingContext2D;
const cache = new Map<string, Path2D>();
const chemin = (d: string): Path2D => {
  let q = cache.get(d);
  if (!q) cache.set(d, (q = new Path2D(d)));
  return q;
};

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const meler = (a: string, b: string, t: number): string => {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const [x, y] = [rgb(a), rgb(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(' ')})`;
};

export const poser = (g: G, v: Vue, dpr: number): void => g.setTransform(v.k * dpr, 0, 0, v.k * dpr, v.x * dpr, v.y * dpr);

/** Épaisseur à l'écran : jamais moins d'un trait net. */
const trait = (g: G, d: string, e: number, k: number, couleur: string) => {
  g.strokeStyle = couleur;
  g.lineWidth = Math.max(e, 0.8 / k);
  g.stroke(chemin(d));
};
export const traits = (g: G, liste: Trait[], k: number, c: Encre, couleur = c.encre): void => {
  for (const t of liste) {
    if (t.p || !t.e) {
      g.fillStyle = t.p ? c.papier : couleur;
      g.fill(chemin(t.d));
    }
    if (t.e) trait(g, t.d, t.e, k, couleur);
  }
};

const osCache = new Map<string, ReturnType<typeof ossature>>();
export const os = (t: Trame) => {
  const cle = `${t.nx}x${t.nz}`;
  if (!osCache.has(cle)) osCache.set(cle, ossature(t));
  return osCache.get(cle)!;
};

export interface Accents {
  poteaux?: number;
  hauteur?: number;
  escalier?: number;
}

export const batiment = (g: G, vue: Vue, dpr: number, trame: Trame, cases: Case[], c: Encre, acc: Accents = {}, fond = true): void => {
  const o = os(trame);
  const k = vue.k;
  poser(g, vue, dpr);
  g.lineJoin = 'round';
  g.lineCap = 'butt';
  if (fond) {
    // Le bâtiment est en papier : le soleil passe derrière.
    g.fillStyle = c.papier;
    g.fill(chemin(`${o.pan}M0 0V${-o.h - 160}L${o.w} ${-o.h - 40}V0z`));
  }
  cases.forEach((q, i) => {
    const m = q.monte ?? 1;
    if (m <= 0) return;
    const x = (i % trame.nx) * L;
    const y = -Math.floor(i / trame.nx) * H;
    poser(g, { k, x: vue.x + x * k, y: vue.y + y * k }, dpr);
    g.save();
    if (m < 1) {
      g.beginPath();
      g.rect(0, -H * m, L, H * m);
      g.clip();
    }
    if (q.pale) g.globalAlpha = 1 - q.pale;
    traits(g, MODULES[q.usage], k, c, meler(c.encre, c.rouge, q.neuf ?? 0));
    g.restore();
  });
  poser(g, vue, dpr);
  trait(g, o.lattes, 0.8, k, c.encre);
  const esc = meler(c.encre, c.rouge, acc.escalier ?? 0);
  trait(g, o.marches, 1.8, k, esc);
  trait(g, o.rampes, 1, k, esc);
  trait(g, o.mat, 4, k, esc);
  g.fillStyle = c.papier;
  g.fill(chemin(o.paliers));
  trait(g, o.paliers, 1.8, k, esc);
  trait(g, o.poteaux, 5, k, meler(c.encre, c.rouge, acc.poteaux ?? 0));
  const pl = meler(c.encre, c.rouge, acc.hauteur ?? 0);
  g.fillStyle = c.papier;
  g.fill(chemin(o.planchers));
  trait(g, o.planchers, 2.4, k, pl);
  g.fillStyle = c.papier;
  g.fill(chemin(o.pan));
  trait(g, o.pan, 2.8, k, c.encre);
  if (acc.hauteur) {
    // La même cote à chaque niveau.
    g.globalAlpha = acc.hauteur;
    let d = '';
    for (let i = 0; i < trame.nz; i++) {
      const [bas, haut] = [-i * H - 5, -(i + 1) * H + 5];
      d += `M${L / 2} ${bas}V${haut}M${L / 2 - 8} ${bas - 12}l8 12 8 -12M${L / 2 - 8} ${haut + 12}l8 -12 8 12`;
    }
    trait(g, d, 3, k, c.rouge);
    g.globalAlpha = 1;
  }
};

export const passants: { x: number; pose: 'debout' | 'marche'; s: number }[] = [
  { x: -176, pose: 'marche', s: 1 },
];
const silhouettes = passants.map((p) => gens(p.x, 0, p.pose, 1, p.s)).join('');
export const alentours = (g: G, vue: Vue, dpr: number, trame: Trame, c: Encre): void => {
  poser(g, { k: vue.k, x: vue.x - 92 * vue.k, y: vue.y }, dpr);
  traits(g, ARBRE, vue.k, c);
  poser(g, vue, dpr);
  g.fillStyle = c.encre;
  g.fill(chemin(silhouettes));
  g.fill(chemin(gens(os(trame).w + 268, 0, 'marche', 1, -1)));
};

export interface Disque {
  x: number;
  y: number;
  r: number;
}
export const disque = (g: G, d: Disque, dpr: number): void => {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.beginPath();
  g.arc(d.x, d.y, Math.max(0, d.r), 0, Math.PI * 2);
};

/**
 * Le soleil passe devant le bâtiment : dedans, la nuit et l'usage suivant ;
 * derrière lui, l'usage suivant ; devant lui, l'usage d'avant.
 */
export const lentille = (g: G, dpr: number, d: Disque, peindre: (c: Encre, dedans: boolean) => void): void => {
  peindre(JOUR, false);
  if (d.r <= 0) return;
  g.save();
  disque(g, d, dpr);
  g.clip();
  g.fillStyle = NUIT.papier;
  g.fill();
  peindre(NUIT, true);
  g.restore();
};

/** Rayon qui couvre une colonne entière de modules : le changement se fait à l'abri du soleil. */
export const rayon = (t: Trame): number => Math.hypot(L / 2 + 6, (t.nz * H) / 2 + 8) + 30;

/** Cadre commun : sol à `sol` px du haut, bâtiment centré avec son escalier. */
export const cadrer = (w: number, sol: number, t: Trame, marge = 0): Vue => {
  const o = os(t);
  const portrait = t.nx < t.nz;
  const large = portrait ? o.w + 60 : o.w + 560;
  const haut = o.h + 190;
  const k = Math.min((w - marge) / large, (sol - (portrait ? 74 : 62)) / haut, 1.5);
  // L'escalier fait partie de la masse : on le compte au centrage, sauf sur un téléphone.
  return { k, x: (w - (o.w + (portrait ? 40 : 200)) * k) / 2, y: sol };
};
export const estPortrait = (): boolean => matchMedia('(max-width: 899px) and (max-aspect-ratio: 1/1)').matches;
export const borne = clamp;
