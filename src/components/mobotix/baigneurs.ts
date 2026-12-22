/**
 * Les 45 personnes de la maquette, dans le repère de l'écran (390 × 844) : une
 * place dans le disque de la caméra, une place dans le graphique des âges.
 * Données de démonstration, tirées une fois pour toutes par une suite fixe.
 */
export const DISQUE = { x: 195, y: 266, r: 150 };
/** Le poste, en bas du disque, et l'échelle : 6,5 unités par mètre. */
export const POSTE = { x: 195, y: 394 };
export const METRE = 6.5;
export const RIVAGE = 368;
/** La personne en difficulté : à 20 m du poste, droit devant. */
export const AIDE = { x: 195, y: POSTE.y - 20 * METRE };

export const AGES = [
  ['Enfants', 11],
  ['Ados', 8],
  ['Adultes', 21],
  ['Seniors', 5],
] as const;

/** Les lieux des trois événements, dans l'ordre de la liste. */
export const LIEUX = [
  { x: 262, y: 151 },
  { x: 112, y: 340 },
  { x: 286, y: 262 },
];

let graine = 7;
const hasard = () => {
  graine = (graine * 16807) % 2147483647;
  return graine / 2147483647;
};

const places: { x: number; y: number }[] = [AIDE, LIEUX[0], LIEUX[1]];
while (places.length < 45) {
  const p = { x: 55 + hasard() * 280, y: 168 + hasard() * 186 };
  const dedans = Math.hypot(p.x - DISQUE.x, p.y - DISQUE.y) < DISQUE.r - 14;
  const danger = Math.hypot(p.x - LIEUX[2].x, p.y - LIEUX[2].y) < 26;
  if (dedans && !danger && places.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 16.5)) places.push(p);
}

/** L'âge de chacun : la personne en difficulté est adulte, celle du bord est un enfant. */
const groupes = AGES.flatMap(([, n], g) => Array.from({ length: n }, () => g));
const prendre = (g: number) => groupes.splice(groupes.indexOf(g), 1)[0];
const ages = [prendre(2), prendre(2), prendre(0)];
while (groupes.length) ages.push(groupes.splice(Math.floor(hasard() * groupes.length), 1)[0]);

const rang = [0, 0, 0, 0];
export const baigneurs = places.map((p, i) => {
  const g = ages[i];
  const n = rang[g]++;
  return { ...p, g, i, gx: 31.5 + n * 16.35, gy: 318 + g * 68 };
});
