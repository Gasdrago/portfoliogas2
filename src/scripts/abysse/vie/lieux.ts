/** Où l'on peut pousser : distances aux merveilles, regard des affiches, relief local. */
import { MERVEILLES } from '../merveilles';
import { SITES, adouci, hauteur, nappe } from '../plan';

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
  /** L'œil de l'affiche. */
  ox: number; oz: number;
  /** Direction du regard, distance de l'œil au monument, ouverture. */
  dx: number; dz: number; d: number; t: number;
}

export const LIEUX: Lieu[] = SITES.map((s) => {
  const m = MERVEILLES.find((q) => q.id === s.id);
  const [lx, , lz] = m?.oeil ?? [0, 3, 54];
  const [rx, , rz] = m?.regard ?? [0, 10, 0];
  const c = Math.cos(s.cap), n = Math.sin(s.cap);
  const ox = s.x + lx * c + lz * n, oz = s.z - lx * n + lz * c;
  const vx = s.x + rx * c + rz * n - ox, vz = s.z - rx * n + rz * c - oz, d = Math.hypot(vx, vz);
  return { id: s.id, x: s.x, z: s.z, y: s.y, cap: s.cap, e: m?.emprise ?? 30, ox, oz, dx: vx / d, dz: vz / d, d, t: m ? ouverture(m.lettres, m.champ) : 0.44 };
});

export const proche = (x: number, z: number): Lieu => {
  let r = LIEUX[0], a = Infinity;
  for (const l of LIEUX) {
    const d = (l.x - x) ** 2 + (l.z - z) ** 2;
    if (d < a) { a = d; r = l; }
  }
  return r;
};

/** Résultat de `situer`, réutilisé d'un appel à l'autre. */
export const ici = {
  /** Distance au bord de l'emprise la plus proche, négative dedans. */
  bord: 0,
  /** Dans le champ d'une affiche, entre l'œil et le monument : rien de haut. */
  champ: false,
  /** Dans l'axe de l'œil : rien du tout. */
  axe: false,
  /** 0 à 1 : au bord du cadre d'une affiche, là où un premier plan l'encadre. */
  cadre: 0,
};
export const situer = (x: number, z: number) => {
  ici.bord = 1e9; ici.champ = false; ici.axe = false; ici.cadre = 0;
  for (const l of LIEUX) {
    const d = Math.hypot(x - l.x, z - l.z);
    if (d > 150) continue;
    ici.bord = Math.min(ici.bord, d - l.e);
    const vx = x - l.ox, vz = z - l.oz;
    const f = vx * l.dx + vz * l.dz, c = Math.abs(vx * l.dz - vz * l.dx);
    if (Math.hypot(vx, vz) < 5.5) ici.champ = ici.axe = true;
    if (f < -1 || f > l.d) continue;
    if (c < 4.5) ici.axe = true;
    const m = c - Math.max(f, 0) * l.t;
    if (m < 2.6) ici.champ = true;
    else ici.cadre = Math.max(ici.cadre, (1 - adouci(5, 13, m)) * adouci(5, 11, f) * (1 - adouci(30, 40, f)));
  }
};

/** Où sont les forêts de varech : 0 clairière, 1 cœur de forêt. */
export const bois = (x: number, z: number) => adouci(0.45, 0.58, nappe(x * 0.021 + 70, z * 0.021 + 20, 3));

/** Autour d'un lieu, l'angle le plus dégagé près de celui qu'on souhaite : ni forêt, ni falaise. */
export const degage = (l: Lieu, angle: number, loin: number, rayon: number) => {
  let mieux = angle, m = Infinity;
  for (let k = 0; k < 7; k++) {
    const a = angle + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.28, x = l.x + Math.sin(l.cap + a) * loin, z = l.z + Math.cos(l.cap + a) * loin;
    let c = 0.05 * k;
    for (let q = 0; q < 5; q++) {
      const px = x + (q ? Math.cos(q * 1.571) * rayon : 0), pz = z + (q ? Math.sin(q * 1.571) * rayon : 0);
      c += bois(px, pz) * 0.5 + Math.max(0, hauteur(px, pz) - l.y - 3) * 0.12;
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
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = hauteur(rx + i * PAS, rz + j * PAS);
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
