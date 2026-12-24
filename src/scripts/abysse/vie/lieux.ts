/** Où l'on peut pousser : distances aux merveilles, regard des affiches, relief local. */
import * as THREE from 'three';
import { large } from '../grotte';
import { MERVEILLES } from '../merveilles';
import { Parcours, SEUIL } from '../parcours';
import { MONDE, SITES, adouci, fondDe, nappe } from '../plan';
import { arches as dressees } from '../rochers';

/** Suite pseudo-aléatoire à graine fixe : le monde est le même à chaque visite. */
export const hasard = (graine: number) => {
  let s = graine >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Demi-ouverture horizontale (tangente) réellement occupée par le lettrage. */
const ouverture = (lettres: { d: string }[], champ: number) => {
  let a = 0;
  for (const l of lettres) {
    const n = l.d.match(/-?\d+(?:\.\d+)?/g);
    if (n) for (let i = 0; i < n.length; i += 2) a = Math.max(a, Math.abs(Number(n[i]) - 1920));
  }
  return Math.min(1, a / 1920) * Math.tan((champ * Math.PI) / 360);
};

export interface Lieu {
  id: string; x: number; z: number; y: number; cap: number;
  /** Rayon laissé au monument. */
  e: number;
  /** Rayon que les grands nageurs contournent : la grotte de Pétra est bien plus large que sa façade. */
  tour: number;
  /** L'œil de l'affiche. */
  ox: number; oz: number;
  /** Direction du regard, distance de l'œil au monument, ouverture. */
  dx: number; dz: number; d: number; t: number;
  /** Tangente du demi-champ de l'affiche, sept degrés de marge compris. */
  m: number;
  /** Hauteur de l'œil, pente du regard, tangente du demi-champ vertical. */
  oy: number; pente: number; v: number;
}

export const LIEUX: Lieu[] = SITES.map((s) => {
  const m = MERVEILLES.find((q) => q.id === s.id);
  const [lx, , lz] = m?.oeil ?? [0, 3, 54];
  const [rx, , rz] = m?.regard ?? [0, 10, 0];
  const c = Math.cos(s.cap), n = Math.sin(s.cap);
  const ox = s.x + lx * c + lz * n, oz = s.z - lx * n + lz * c;
  const vx = s.x + rx * c + rz * n - ox, vz = s.z - rx * n + rz * c - oz, d = Math.hypot(vx, vz);
  return { id: s.id, x: s.x, z: s.z, y: s.fond ?? s.y, cap: s.cap, e: m?.emprise ?? 30, tour: s.id === 'petra' ? 92 : m?.emprise ?? 30, ox, oz, dx: vx / d, dz: vz / d, d, t: m ? ouverture(m.lettres, m.champ) : 0.44, m: Math.tan((((m?.champ ?? 48) / 2 + 7) * Math.PI) / 180), oy: s.y + (m?.oeil[1] ?? 3), pente: ((m?.regard[1] ?? 10) - (m?.oeil[1] ?? 3)) / d, v: Math.tan(((m?.champ ?? 48) * Math.PI) / 360) * 0.5625 };
});

export const proche = (x: number, z: number): Lieu => {
  let r = LIEUX[0], a = Infinity;
  for (const l of LIEUX) {
    const d = (l.x - x) ** 2 + (l.z - z) ** 2;
    if (d < a) { a = d; r = l; }
  }
  return r;
};

/** Distance au courant, au sol, sur une grille de 2 m ; au-delà de 14 m, on ne compte plus. */
const G = 2, LARGE = 14, LX = Math.ceil((MONDE.x1 - MONDE.x0) / G) + 2, LZ = Math.ceil((MONDE.z1 - MONDE.z0) / G) + 2;
let voie: Float32Array | undefined;
let courant: Parcours | undefined;
/** Le courant lui-même, calculé une fois pour toute la vie du monde. */
export const ligne = () => (courant ??= new Parcours(MERVEILLES));
const tracer = () => {
  const g = new Float32Array(LX * LZ).fill(LARGE), l = ligne(), p = new THREE.Vector3(), d = new THREE.Vector3(), n = LARGE / G;
  for (let s = 0; s <= l.longueur; s += 2) {
    l.lire(s, p, d);
    const u = (p.x - MONDE.x0) / G, v = (p.z - MONDE.z0) / G;
    for (let j = Math.max(0, Math.ceil(v - n)); j <= Math.min(LZ - 1, v + n); j++) for (let i = Math.max(0, Math.ceil(u - n)); i <= Math.min(LX - 1, u + n); i++) {
      const e = Math.hypot(i - u, j - v) * G;
      if (e < g[j * LX + i]) g[j * LX + i] = e;
    }
  }
  return g;
};
/** Ce que l'on voit en arrivant : du seuil de chaque approche à l'œil, un éventail où rien de haut ne pousse. */
let vue: Uint8Array | undefined;
const ouvrir = () => {
  const g = new Uint8Array(LX * LZ), l = ligne(), p = new THREE.Vector3(), d = new THREE.Vector3(), R = 36;
  for (const o of l.oeils) for (let s = Math.max(0, o - 94); s <= o; s += 3) {
    l.lire(s, p, d);
    const n = Math.hypot(d.x, d.z) || 1, ux = d.x / n, uz = d.z / n, u = (p.x - MONDE.x0) / G, v = (p.z - MONDE.z0) / G;
    for (let j = Math.max(0, Math.ceil(v - R / G)); j <= Math.min(LZ - 1, v + R / G); j++) for (let i = Math.max(0, Math.ceil(u - R / G)); i <= Math.min(LX - 1, u + R / G); i++) {
      const x = (i - u) * G, z = (j - v) * G, f = x * ux + z * uz;
      if (f > -4 && f < R && Math.abs(x * uz - z * ux) < 4.5 + 0.52 * Math.max(0, f)) g[j * LX + i] = 1;
    }
  }
  return g;
};
export const enVue = (x: number, z: number) => {
  vue ??= ouvrir();
  const i = Math.round((x - MONDE.x0) / G), j = Math.round((z - MONDE.z0) / G);
  return i >= 0 && j >= 0 && i < LX && j < LZ && vue[j * LX + i] === 1;
};
export const auCourant = (x: number, z: number) => {
  voie ??= tracer();
  const u = Math.min(LX - 1.001, Math.max(0, (x - MONDE.x0) / G)), v = Math.min(LZ - 1.001, Math.max(0, (z - MONDE.z0) / G));
  const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * LX + i;
  return (voie[k] * (1 - f) + voie[k + 1] * f) * (1 - g) + (voie[k + LX] * (1 - f) + voie[k + LX + 1] * f) * g;
};

let arches: { x: number; z: number }[] | undefined;
/** Au pied d'une arche : une tige la traverserait. */
export const sousArche = (x: number, z: number) => (arches ??= dressees()).some((p) => Math.hypot(p.x - x, p.z - z) < 20);

/** Résultat de `situer`, réutilisé d'un appel à l'autre. */
export const ici = {
  /** Distance au bord de l'emprise la plus proche, négative dedans. */
  bord: 0,
  /** Distance à la merveille la plus proche. */
  loin: 0,
  /** Dans le champ d'une affiche, autour d'un œil ou entre lui et le soleil : rien de haut. */
  champ: false,
  /** Dans l'axe de l'œil : rien du tout. */
  axe: false,
  /** 0 à 1 : juste hors du champ d'une affiche, là où un bouquet encadre la vue. */
  cadre: 0,
  /** 0 à 1 : au sol, dans les coins bas d'une affiche. */
  parterre: 0,
  /** La merveille la plus proche. */
  chez: LIEUX[0],
};
/** Les tiges penchent : les distances demandées au varech sont prises avec cette marge. */
const PENCHE = 1.6;
export const situer = (x: number, z: number) => {
  ici.bord = ici.loin = 1e9; ici.champ = false; ici.axe = false; ici.cadre = 0; ici.parterre = 0; ici.chez = LIEUX[0];
  // L'île de Pétra a son propre jardin, planté sur sa roche (jardin.ts).
  const ile = large(x, z);
  if (ile < 0.5) ici.axe = true;
  if (ile < 2) ici.champ = true;
  for (const l of LIEUX) {
    const d = Math.hypot(x - l.x, z - l.z);
    if (d < ici.loin) { ici.loin = d; ici.chez = l; }
    if (d > 150) continue;
    ici.bord = Math.min(ici.bord, d - l.e);
    const vx = x - l.ox, vz = z - l.oz, r = Math.hypot(vx, vz);
    const f = vx * l.dx + vz * l.dz, c = Math.abs(vx * l.dz - vz * l.dx);
    if (r < 5.5) ici.axe = true;
    if (r < 14 + PENCHE) ici.champ = true;
    // Le soleil vient de +z : aucune ombre de tige sur l'œil ni juste devant lui.
    if (vz > 0 && vz < 25 + PENCHE && Math.abs(vx) < 8) ici.champ = true;
    if (f > -1 && c < 4.5 && f < l.d) ici.axe = true;
    // Le seuil regarde les pyramides de plus loin que l'œil : le champ s'ouvre depuis lui.
    if (l === LIEUX[0] && f > -SEUIL && c < 6 + (f + SEUIL) * 0.5) ici.champ = true;
    if (f < -1) continue;
    const m = c - f * l.m;
    if (f < l.d + l.e + 12) {
      const q = c / Math.max(1, f * l.m);
      ici.parterre = Math.max(ici.parterre, adouci(9, 15, f) * (1 - adouci(l.d - l.e - 2, l.d - l.e + 8, f)) * adouci(0.4, 0.58, q) * (1 - adouci(1.05, 1.3, q)));
      if (m < PENCHE) ici.champ = true;
      else ici.cadre = Math.max(ici.cadre, (1 - adouci(4, 11, m)) * adouci(9, 14, f));
    }
  }
};

/** Fourrés d'algues : 0 sable nu, 1 cœur de fourré. */
export const fourre = (x: number, z: number) => adouci(0.45, 0.58, nappe(x * 0.021 + 70, z * 0.021 + 20, 3));
/** Forêts de varech : seulement dans les traversées, à plus de 80 m de toute merveille. */
export const bois = (x: number, z: number) => {
  let d = 1e9;
  for (const l of LIEUX) d = Math.min(d, Math.hypot(x - l.x, z - l.z));
  return d < 80 ? 0 : adouci(80, 88, d) * adouci(0.4, 0.52, nappe(x * 0.021 + 70, z * 0.021 + 20, 3));
};

/** Autour d'un lieu, l'angle le plus dégagé près de celui qu'on souhaite : ni forêt, ni falaise. */
export const degage = (l: Lieu, angle: number, loin: number, rayon: number) => {
  let mieux = angle, m = Infinity;
  for (let k = 0; k < 7; k++) {
    const a = angle + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.28, x = l.x + Math.sin(l.cap + a) * loin, z = l.z + Math.cos(l.cap + a) * loin;
    let c = 0.05 * k;
    for (let q = 0; q < 5; q++) {
      const px = x + (q ? Math.cos(q * 1.571) * rayon : 0), pz = z + (q ? Math.sin(q * 1.571) * rayon : 0);
      c += (large(px, pz) < 2 ? 1 : 0) + bois(px, pz) * 0.5 + Math.max(0, fondDe(px, pz) - l.y - 3) * 0.12;
    }
    if (c < m) { m = c; mieux = a; }
  }
  return mieux;
};

/** Relief d'une cellule, échantillonné tous les 3 m, puis interpolé. */
const N = 11, PAS = 3;
const h = new Float32Array(N * N);
let rx = 0, rz = 0;
export const relever = (x0: number, z0: number) => {
  rx = x0 - PAS; rz = z0 - PAS;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = fondDe(rx + i * PAS, rz + j * PAS);
};
/** Hauteur et normale du sol au point donné ; à lire dans `sol`. */
export const sol = { y: 0, nx: 0, ny: 1, nz: 0 };
export const poser = (x: number, z: number) => {
  const u = Math.min(N - 1.001, Math.max(0, (x - rx) / PAS)), v = Math.min(N - 1.001, Math.max(0, (z - rz) / PAS));
  const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * N + i;
  const a = h[k], b = h[k + 1], c = h[k + N], d = h[k + N + 1];
  sol.y = a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g;
  const gx = ((b - a) * (1 - g) + (d - c) * g) / PAS, gz = ((c - a) * (1 - f) + (d - b) * f) / PAS, l = Math.hypot(gx, 1, gz);
  sol.nx = -gx / l; sol.ny = 1 / l; sol.nz = -gz / l;
};
