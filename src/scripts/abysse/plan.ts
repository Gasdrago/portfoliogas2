/**
 * Le plan du monde. On descend rangée par rangée ; les quatre merveilles réellement
 * disparues reposent au plus profond.
 */
export interface Site {
  id: string;
  x: number;
  z: number;
  /** Hauteur du pied du monument : le sol, sauf pour Pétra, bâtie au niveau de la mer. */
  y: number;
  /** Profondeur du fond autour de lui, si elle diffère. */
  fond?: number;
  /** Rotation autour de la verticale : la façade (+z local) regarde la personne qui arrive. */
  cap: number;
  /** D'où l'on arrive, devant la façade ; 66 m sauf mention contraire. */
  recul?: number;
}

// Le soleil vient de +z : chaque façade lui fait face de biais, pour une lumière rasante.
const VERS_EST = -1.0;
const VERS_OUEST = 1.0;

export const SITES: Site[] = [
  { id: 'pyramides', x: -270, z: 262, y: -24, cap: VERS_EST },
  { id: 'chichen', x: -90, z: 268, y: -26, cap: VERS_EST + 0.12 },
  { id: 'machu', x: 95, z: 258, y: -27, cap: VERS_EST - 0.1 },
  { id: 'muraille', x: 280, z: 240, y: -28, cap: VERS_EST - 0.1 },
  { id: 'taj', x: 250, z: 75, y: -29, cap: VERS_OUEST - 0.15 },
  { id: 'stonehenge', x: 72, z: 88, y: -29, cap: VERS_OUEST },
  { id: 'angkor', x: -110, z: 80, y: -31, cap: VERS_OUEST + 0.12 },
  { id: 'petra', x: -290, z: 62, y: -0.7, fond: -33, cap: VERS_OUEST + 0.05, recul: 156 },
  { id: 'colisee', x: -250, z: -110, y: -35, cap: VERS_EST + 0.15 },
  { id: 'babylone', x: -70, z: -98, y: -37, cap: VERS_EST + 0.84 },
  { id: 'mausolee', x: 112, z: -104, y: -39, cap: VERS_EST - 0.12 },
  { id: 'zeus', x: 292, z: -122, y: -41, cap: VERS_EST + 0.5 },
  { id: 'rhodes', x: 210, z: -285, y: -44, cap: VERS_OUEST - 0.2 },
];

/** Bornes du terrain. */
export const MONDE = { x0: -400, x1: 400, z0: -400, z1: 380 };

const tab = (() => {
  const t = new Float32Array(65536);
  let s = 12345;
  for (let i = 0; i < t.length; i++) t[i] = (s = (s * 48271) % 2147483647) / 2147483647;
  return t;
})();
const v2 = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y);
  let f = x - i, g = y - j;
  f = f * f * (3 - 2 * f);
  g = g * g * (3 - 2 * g);
  const a = tab[((i & 255) << 8) | (j & 255)], b = tab[(((i + 1) & 255) << 8) | (j & 255)];
  const c = tab[((i & 255) << 8) | ((j + 1) & 255)], d = tab[(((i + 1) & 255) << 8) | ((j + 1) & 255)];
  return a + (b - a) * f + (c + (d - c) * f - a - (b - a) * f) * g;
};
export const nappe = (x: number, y: number, o: number) => {
  let a = 0.5, s = 0, t = 0;
  for (let k = 0; k < o; k++) {
    s += a * v2(x, y);
    t += a;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 31.7;
    a *= 0.5;
  }
  return s / t;
};
export const adouci = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const segment = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax, dz = bz - az;
  const h = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - dx * h, pz - az - dz * h);
};

/** Point d'où l'on arrive, à la distance donnée devant la façade. */
export const devant = (s: Site, d: number): [number, number] => [s.x + Math.sin(s.cap) * d, s.z + Math.cos(s.cap) * d];

/** Là où commence l'approche d'une merveille. */
export const abord = (s: Site) => devant(s, s.recul ?? 66);

/** Par où l'on quitte une merveille : le flanc le plus proche de la suivante. `cote` : +1 à droite de la façade, -1 à gauche. */
export const sortie = (i: number, r = 34): { x: number; z: number; cote: number } => {
  const s = SITES[i], n = SITES[i + 1] ?? s;
  const [bx, bz] = abord(n);
  const bouts = [1, -1].map((c) => ({ x: s.x + Math.cos(s.cap) * r * c, z: s.z - Math.sin(s.cap) * r * c, cote: c }));
  return Math.hypot(bouts[0].x - bx, bouts[0].z - bz) < Math.hypot(bouts[1].x - bx, bouts[1].z - bz) ? bouts[0] : bouts[1];
};

const VOIES = SITES.slice(0, -1).map((_, i) => {
  const a = sortie(i), [bx, bz] = abord(SITES[i + 1]);
  return [a.x, a.z, bx, bz] as const;
});

/** Le Mausolée se regarde de côté, presque au ras du sable : le fond se creuse un peu sous cet œil. */
const CREUX = (() => {
  const s = SITES[10], c = Math.cos(s.cap), n = Math.sin(s.cap);
  return [s.x + 43.3 * c + 17 * n, s.z - 43.3 * n + 17 * c];
})();

/** Hauteur du fond. Même fonction pour le terrain, les plantes et la nage. */
export const hauteur = (x: number, z: number): number => {
  let ps = 0, pt = 0, libre = 0;
  for (let i = 0; i < SITES.length; i++) {
    const s = SITES[i];
    const [ax, az] = abord(s);
    const d = segment(x, z, s.x, s.z, ax, az);
    const w = 1 / (d * d + 60);
    ps += w * (s.fond ?? s.y);
    pt += w;
    libre = Math.max(libre, 1 - adouci(46, 74, d));
    // Le passage vers la merveille suivante.
    const v = VOIES[i];
    if (v) libre = Math.max(libre, 1 - adouci(9, 30, segment(x, z, v[0], v[1], v[2], v[3])));
  }
  const base = ps / pt;
  const w = (nappe(x * 0.02 + 9, z * 0.02 + 4, 3) - 0.5) * 34;
  const n = nappe((x + w) * 0.017 + 3, (z - w) * 0.017 + 8, 4);
  const bord = Math.max(Math.abs(x) - 340, Math.abs(z + 10) - 330);
  let crete = adouci(0.4, 0.6, n) * (1 - libre);
  crete = Math.max(crete, adouci(-10, 40, bord));
  const haut = -base - 6 - 9 * nappe(x * 0.03 + 5, z * 0.03 + 2, 2);
  const falaise = crete * haut + crete * 5 * (nappe(x * 0.09, z * 0.09, 3) - 0.5);
  const dunes = (nappe(x * 0.022 + 40, z * 0.022 + 7, 3) - 0.5) * 3.2 * (1 - 0.75 * libre) + (nappe(x * 0.11, z * 0.11 + 60, 2) - 0.5) * 0.7;
  const creux = 1.4 * Math.exp(-((x - CREUX[0]) ** 2 + (z - CREUX[1]) ** 2) / 70);
  return base + dunes + falaise - creux;
};

const PAS = 2;
let grille: Float32Array | undefined;
const LX = (MONDE.x1 - MONDE.x0) / PAS + 3;
const LZ = (MONDE.z1 - MONDE.z0) / PAS + 3;
/** Même relief, calculé une fois pour toutes sur une grille de 2 m : à préférer dès qu'on interroge souvent. */
export const fondDe = (x: number, z: number): number => {
  if (!grille) {
    grille = new Float32Array(LX * LZ);
    for (let j = 0; j < LZ; j++) for (let i = 0; i < LX; i++) grille[j * LX + i] = hauteur(MONDE.x0 + (i - 1) * PAS, MONDE.z0 + (j - 1) * PAS);
  }
  const u = Math.min(LX - 1.001, Math.max(0, (x - MONDE.x0) / PAS + 1)), v = Math.min(LZ - 1.001, Math.max(0, (z - MONDE.z0) / PAS + 1));
  const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * LX + i;
  return (grille[k] * (1 - f) + grille[k + 1] * f) * (1 - g) + (grille[k + LX] * (1 - f) + grille[k + LX + 1] * f) * g;
};
