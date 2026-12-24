/** Le milieu de chaque merveille : ce qui y pousse, dans quelles teintes, et qui l'habite. */
import type { Lieu } from './lieux';

/** Bêtes de grande taille : voir betes.ts. */
export type Espece = 'manta' | 'aigle' | 'tortue' | 'baleine' | 'requinBaleine' | 'marteau' | 'dauphin';

/** Un groupe qui tourne dans le champ de l'affiche. `f` : mètres devant l'œil ; `c` et `v` : place dans l'image, de -1 (gauche, bas) à 1. */
export interface Troupe {
  qui: Espece; n: number;
  /** Longueur, ou envergure des raies, en mètres. */
  taille: number;
  f: number; c: number; v: number;
  /** Demi-axes de la boucle : en profondeur, en mètres ; en travers, en part de l'image. */
  rf: number; rc: number;
  /** m/s ; négatif : l'autre sens. */
  allure: number;
  /** Écarts dans le groupe : en file, de front, en hauteur. */
  ecarts: [number, number, number];
  /** Un petit qui suit sa mère. */
  petit?: number;
}

/** Une école de poissons : genre (couleurs de poissons.ts), nombre, taille, [rayon, largeur, hauteur, part de l'anneau], allure, puis place devant l'œil, comme les troupes. */
export interface Ecole { genre: number; n: number; taille: number; forme: [number, number, number, number]; allure: number; f: number; c: number; v: number }

export interface Milieu {
  /** Accords de couleurs des colonies : indices de la palette de coraux.ts. */
  teintes: number[][];
  /** Nombre de colonies, 1 = ordinaire. */
  recif: number;
  /** Dosage : gorgone, branchu, table, cerveau, tubes, tonneau, anémone. */
  dose: [number, number, number, number, number, number, number];
  /** Prairie de posidonie, 1 = ordinaire. */
  herbe: number;
  /** Bouquets de varech qui encadrent la vue, puis rideaux des traversées. */
  varech: number;
  rideau: number;
  /** Algues au sol : brunes, rouges, vertes. */
  algues: [number, number, number];
  /** Petits poissons des colonies. */
  hotes: number[];
  /** Méduses par cellule, autour de l'œil. */
  meduses?: number;
  /** Anguilles jardinières dans le sable. */
  anguilles?: number;
  troupes: Troupe[];
  ecoles: Ecole[];
}

const M: Record<string, Milieu> = {
  // Le désert : du sable nu, des anguilles qui en sortent, une baleine et son petit au-dessus des dunes.
  pyramides: {
    teintes: [[5, 6, 1], [11, 6, 5]], recif: 0.75, dose: [0.1, 0.3, 0.3, 0.3, 0.05, 0, 0], herbe: 0.12, varech: 0, rideau: 0.35, algues: [1, 0, 0], hotes: [5], anguilles: 1,
    troupes: [{ qui: 'baleine', n: 2, taille: 13, f: 40, c: 0, v: 0.5, rf: 15, rc: 1.15, allure: 1.7, ecarts: [4, 4.6, 1.2], petit: 0.46 }],
    ecoles: [{ genre: 0, n: 520, taille: 0.34, forme: [4, 5, 6, 1], allure: 1.7, f: 30, c: -0.74, v: 0.1 }],
  },
  // Les Caraïbes : éventails violets, éponges, poissons-anges ; le requin-baleine du Yucatán.
  chichen: {
    teintes: [[3, 3, 11], [3, 5, 4], [0, 3, 11]], recif: 1.5, dose: [0.42, 0.1, 0.08, 0.12, 0.2, 0.08, 0], herbe: 0.6, varech: 0, rideau: 0.5, algues: [0, 0.4, 0.6], hotes: [3, 3, 2],
    troupes: [
      { qui: 'requinBaleine', n: 1, taille: 9.5, f: 31, c: 0, v: 0.58, rf: 12, rc: 1.1, allure: 1.5, ecarts: [0, 0, 0] },
      { qui: 'tortue', n: 2, taille: 1.3, f: 16, c: 0.72, v: -0.1, rf: 4.5, rc: 0.55, allure: 0.75, ecarts: [6, 1.5, 1.4] },
    ],
    ecoles: [{ genre: 3, n: 90, taille: 0.42, forme: [5, 5, 4, 1], allure: 0.8, f: 21, c: -0.76, v: -0.05 }],
  },
  // Les Andes : pentes vertes, laminaires, anchois du Pérou ; des mantas qui planent en condors.
  machu: {
    teintes: [[10, 4, 9], [4, 0, 10]], recif: 1.1, dose: [0.14, 0.3, 0.1, 0.24, 0.12, 0, 0.1], herbe: 1.7, varech: 1.1, rideau: 1, algues: [0.2, 0.2, 0.6], hotes: [4, 2],
    troupes: [{ qui: 'manta', n: 3, taille: 4.4, f: 32, c: 0, v: 0.62, rf: 14, rc: 1.05, allure: 1.7, ecarts: [6, 5, 1.4] }],
    ecoles: [{ genre: 0, n: 640, taille: 0.26, forme: [4.4, 6, 8, 1], allure: 1.9, f: 30, c: 0.78, v: 0.22 }],
  },
  // La brume : collines d'algues, un long ruban de poissons qui ondule comme un dragon, des raies en cerfs-volants.
  muraille: {
    teintes: [[10, 6, 1], [2, 6, 10]], recif: 1, dose: [0.16, 0.22, 0.12, 0.26, 0.1, 0.04, 0.06], herbe: 1.3, varech: 1.2, rideau: 1, algues: [0.4, 0, 0.6], hotes: [2],
    troupes: [{ qui: 'aigle', n: 5, taille: 2.1, f: 24, c: 0, v: 0.74, rf: 10, rc: 1, allure: 1.6, ecarts: [3, 2.6, 0.7] }],
    ecoles: [{ genre: 5, n: 620, taille: 0.42, forme: [18, 2.4, 1.8, 0.62], allure: 2.2, f: 42, c: 0, v: 0.86 }],
  },
  // Le marbre : coraux blancs et roses, dauphins.
  taj: {
    teintes: [[7, 9, 6], [7, 4, 9], [7, 12, 9]], recif: 1.6, dose: [0.12, 0.34, 0.22, 0.1, 0.06, 0, 0.16], herbe: 0.25, varech: 0, rideau: 0.4, algues: [0, 0.6, 0.4], hotes: [2, 2, 3],
    troupes: [{ qui: 'dauphin', n: 5, taille: 2.6, f: 27, c: 0, v: 0.5, rf: 10, rc: 1.15, allure: 3.4, ecarts: [2.6, 1.7, 0.6] }],
    ecoles: [{ genre: 4, n: 220, taille: 0.3, forme: [5, 5, 3, 1], allure: 1, f: 26, c: 0.8, v: 0.05 }],
  },
  // La nuit claire : méduses, anémones, coraux bleus.
  stonehenge: {
    teintes: [[8, 3, 7], [3, 8, 9]], recif: 1, dose: [0.12, 0.2, 0.08, 0.2, 0.1, 0, 0.3], herbe: 1, varech: 0.5, rideau: 0.9, algues: [0.5, 0.5, 0], hotes: [4], meduses: 5,
    troupes: [{ qui: 'manta', n: 2, taille: 4.2, f: 40, c: 0, v: 0.55, rf: 13, rc: 0.95, allure: 1.3, ecarts: [8, 5, 1.5] }],
    ecoles: [{ genre: 0, n: 460, taille: 0.32, forme: [15, 3, 3, 0.45], allure: 1.8, f: 58, c: 0, v: 0.2 }],
  },
  // La jungle : algues épaisses, or et vert, vieilles tortues.
  angkor: {
    teintes: [[5, 10, 1], [11, 5, 10]], recif: 1.3, dose: [0.2, 0.18, 0.1, 0.24, 0.12, 0.1, 0.06], herbe: 1.9, varech: 0.8, rideau: 1, algues: [0.35, 0, 0.65], hotes: [5, 3],
    troupes: [
      { qui: 'tortue', n: 3, taille: 1.5, f: 20, c: 0, v: -0.2, rf: 7, rc: 1, allure: 0.85, ecarts: [6, 2.4, 1.6] },
      { qui: 'requinBaleine', n: 1, taille: 8.5, f: 42, c: 0, v: 0.72, rf: 12, rc: 1, allure: -1.4, ecarts: [0, 0, 0] },
    ],
    ecoles: [{ genre: 5, n: 420, taille: 0.46, forme: [15, 4, 3, 0.5], allure: 1.9, f: 34, c: 0.1, v: 0.74 }],
  },
  petra: {
    teintes: [[1, 5, 2], [3, 4, 6]], recif: 1, dose: [0.16, 0.24, 0.16, 0.22, 0.14, 0.04, 0.04], herbe: 0.4, varech: 0.4, rideau: 0.8, algues: [0.4, 0.3, 0.3], hotes: [2],
    troupes: [], ecoles: [],
  },
  // La Méditerranée : posidonie, corail rouge ; des requins-marteaux tournent dans l'arène.
  colisee: {
    teintes: [[2, 0, 2], [0, 2, 1]], recif: 1.3, dose: [0.46, 0.14, 0.04, 0.12, 0.12, 0.12, 0], herbe: 2.6, varech: 0, rideau: 0.4, algues: [0.6, 0.4, 0], hotes: [2, 5],
    troupes: [{ qui: 'marteau', n: 6, taille: 3.4, f: 20, c: 0, v: 0.8, rf: 5, rc: 1.05, allure: 1.9, ecarts: [6.5, 2.4, 1.6] }],
    ecoles: [{ genre: 6, n: 130, taille: 1.05, forme: [8, 3, 4, 1], allure: 1.7, f: 27, c: 0.8, v: 0.25 }],
  },
  // Les jardins : toutes les couleurs, des nuées de petits poissons.
  babylone: {
    teintes: [[9, 4, 7], [4, 3, 9], [12, 9, 4], [10, 9, 11]], recif: 2.2, dose: [0.2, 0.22, 0.14, 0.14, 0.12, 0.04, 0.14], herbe: 0.7, varech: 0, rideau: 0.5, algues: [0, 0.4, 0.6], hotes: [2, 4, 3],
    troupes: [{ qui: 'manta', n: 4, taille: 4, f: 27, c: -0.74, v: 0.45, rf: 7, rc: 0.55, allure: 1.6, ecarts: [5.5, 4.4, 1.3] }],
    ecoles: [{ genre: 2, n: 420, taille: 0.24, forme: [6, 7, 5, 1], allure: 0.9, f: 26, c: -0.72, v: -0.3 }],
  },
  // Le grand bleu : la baleine passe derrière les colonnes.
  mausolee: {
    teintes: [[8, 7, 12], [8, 3, 8]], recif: 1.2, dose: [0.16, 0.3, 0.16, 0.16, 0.12, 0.04, 0.06], herbe: 0.45, varech: 0, rideau: 0.6, algues: [0.3, 0.7, 0], hotes: [4, 2],
    troupes: [
      { qui: 'baleine', n: 2, taille: 14, f: 50, c: -0.78, v: 0.36, rf: 14, rc: 0.6, allure: 1.7, ecarts: [4.4, 5, 1.4], petit: 0.46 },
      { qui: 'dauphin', n: 3, taille: 2.6, f: 20, c: -0.62, v: 0.12, rf: 7, rc: 0.55, allure: 2.8, ecarts: [2.6, 1.8, 0.7] },
    ],
    ecoles: [{ genre: 1, n: 420, taille: 0.36, forme: [12, 4, 4, 0.5], allure: 2, f: 40, c: -0.62, v: 0 }],
  },
  // L'or : gorgones jaunes ; les aigles de mer volent autour de leur dieu.
  zeus: {
    teintes: [[11, 5, 1], [5, 11, 6]], recif: 1.5, dose: [0.36, 0.14, 0.12, 0.14, 0.18, 0.06, 0], herbe: 0.6, varech: 0, rideau: 0.4, algues: [1, 0, 0], hotes: [5, 3],
    troupes: [{ qui: 'aigle', n: 7, taille: 2.3, f: 14, c: 0, v: 0.6, rf: 5, rc: 0.9, allure: 1.7, ecarts: [2.8, 2.4, 0.7] }],
    ecoles: [{ genre: 5, n: 260, taille: 0.36, forme: [4, 5, 5, 1], allure: 1.4, f: 20, c: -0.8, v: -0.2 }],
  },
  // Les grands fonds : éponges, coraux bleus, la baleine au-dessus du colosse.
  rhodes: {
    teintes: [[8, 3, 6], [0, 3, 8]], recif: 1.3, dose: [0.26, 0.14, 0.12, 0.14, 0.18, 0.12, 0.04], herbe: 0.35, varech: 0.3, rideau: 0.5, algues: [0.6, 0.4, 0], hotes: [4, 0], meduses: 1,
    troupes: [
      { qui: 'baleine', n: 2, taille: 15, f: 74, c: 0.06, v: 0.56, rf: 7, rc: 0.7, allure: 1.8, ecarts: [4.4, 5.2, 1.4], petit: 0.48 },
      { qui: 'marteau', n: 3, taille: 3.4, f: 25, c: 0.45, v: 0.38, rf: 8, rc: 0.6, allure: -1.7, ecarts: [5, 2, 1.4] },
    ],
    ecoles: [{ genre: 0, n: 560, taille: 0.36, forme: [4.4, 6, 7, 1], allure: 1.8, f: 34, c: -0.76, v: 0.05 }],
  },
};

/** Milieu de la merveille la plus proche. */
export const milieu = (l: Lieu): Milieu => M[l.id];

/** Le repère de l'œil d'une affiche, posé dans le monde. */
export const devantOeil = (l: Lieu, f: number, c: number): [number, number] => [l.ox + l.dx * f - l.dz * c, l.oz + l.dz * f + l.dx * c];
/** Hauteur, dans le monde, d'un point de l'image vu à cette distance. */
export const hauteurVue = (l: Lieu, f: number, v: number) => l.oy + f * (l.pente + v * l.v);

/** Ceux qui font un bout de chemin à côté du nageur, entre deux merveilles. `de` : rang de la merveille quittée. */
export interface Compagnie { de: number; qui: Espece; n: number; taille: number; cote: number; ecart: number; h: number; allure: number; ecarts: [number, number, number]; petit?: number }
export const COMPAGNIES: Compagnie[] = [
  { de: 0, qui: 'manta', n: 5, taille: 4.2, cote: 1, ecart: 8, h: 3.5, allure: 4.2, ecarts: [4.6, 4.2, 1.2] },
  { de: 1, qui: 'tortue', n: 3, taille: 1.4, cote: -1, ecart: 5, h: 1.5, allure: 1.9, ecarts: [3.4, 2.2, 1.1] },
  { de: 2, qui: 'baleine', n: 2, taille: 14, cote: 1, ecart: 15, h: 4, allure: 4.4, ecarts: [4.4, 5, 1.4], petit: 0.46 },
  { de: 5, qui: 'requinBaleine', n: 1, taille: 9.5, cote: 1, ecart: 9, h: 3, allure: 3.6, ecarts: [0, 0, 0] },
  { de: 8, qui: 'dauphin', n: 6, taille: 2.6, cote: 1, ecart: 6, h: 3, allure: 6.4, ecarts: [2.8, 1.9, 0.7] },
  { de: 9, qui: 'manta', n: 4, taille: 4.4, cote: 1, ecart: 8, h: 4, allure: 4.4, ecarts: [4.8, 4.4, 1.2] },
  { de: 10, qui: 'marteau', n: 7, taille: 3.4, cote: -1, ecart: 11, h: 6, allure: 3.8, ecarts: [4.4, 3, 1.5] },
  { de: 11, qui: 'baleine', n: 2, taille: 15, cote: -1, ecart: 16, h: 6, allure: 4.6, ecarts: [4.4, 5, 1.4], petit: 0.46 },
];
