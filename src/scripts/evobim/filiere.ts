/** Les six étapes de la filière, chacune dans une travée du bâtiment. `m` : le module, en rouge. */
import { gens, type Trait } from './plan';

const r = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const c = (x: number, y: number, q: number) => `M${x - q} ${y}a${q} ${q} 0 1 0 ${2 * q} 0a${q} ${q} 0 1 0 ${-2 * q} 0z`;
const sapin = (x: number, h: number, l: number) =>
  `M${x} 0v-14M${x - l} -14h${2 * l}l${-l * 0.55} ${-h * 0.36}h${l * 0.3}l${-l * 0.45} ${-h * 0.32}h${l * 0.25}l${-l * 0.55} ${-h * 0.32}l${-l * 0.55} ${h * 0.32}h${l * 0.25}l${-l * 0.45} ${h * 0.32}h${l * 0.3}z`;
/** Un module vu de face : cadre, lit et fenêtre. */
const module = (x: number, y: number, k = 1): Trait[] => [
  { e: 3, d: r(x, y, 62 * k, 46 * k) },
  { e: 1.6, d: r(x + 36 * k, y + 10 * k, 18 * k, 22 * k) + `M${x + 6 * k} ${y + 46 * k}v${-10 * k}h${24 * k}v${10 * k}` },
];

export const ETAPES: { nom: string; texte: string; traits: Trait[]; m: Trait[] }[] = [
  {
    nom: 'Sourcing local',
    texte: 'Les matériaux viennent d’abord de la région.',
    traits: [
      { e: 1.8, d: sapin(34, 108, 24) + sapin(72, 84, 19) },
      { e: 0, d: gens(104, 0, 'debout', 1) },
    ],
    m: [
      { e: 2.2, d: [[128, 9], [147, 9], [166, 9], [185, 9], [137.5, 25.5], [156.5, 25.5], [175.5, 25.5], [147, 42], [166, 42]].map(([x, y]) => c(x, -y, 9)).join('') },
      { e: 1.2, d: [[128, 9], [147, 9], [166, 9], [185, 9], [137.5, 25.5], [156.5, 25.5], [175.5, 25.5], [147, 42], [166, 42]].map(([x, y]) => c(x, -y, 3.5)).join('') },
    ],
  },
  {
    nom: 'Conception numérique',
    texte: 'Un seul modèle, partagé par tous les métiers.',
    traits: [
      { e: 2, d: 'M22 -38h156M32 -38v38M168 -38v38' + r(62, -132, 112, 80) + 'M118 -52v14M98 -38h40' },
      { e: 1.4, d: 'M74 -112L164 -100M78 -72h82M78 -88h82M78 -104v32M105 -104v32M132 -104v32M160 -100v28' },
      { e: 0, d: gens(36, 0, 'assis', 1) },
    ],
    m: [{ e: 3, d: r(105, -88, 27, 16) }],
  },
  {
    nom: 'Production modulaire',
    texte: 'Les modules du catalogue sortent finis de l’atelier.',
    traits: [
      { e: 2.4, d: 'M14 0v-138h172V0M14 -128h172M24 0v-128M176 0v-128' + r(84, -134, 32, 12) + 'M100 -122v20M69 -92l31 -12 31 12' },
      { e: 1.6, d: 'M40 -10h120M52 -10v10M100 -10v10M148 -10v10' },
      { e: 0, d: gens(50, -10, 'debout', 0.9) + gens(156, 0, 'debout', 0.95, -1) },
    ],
    m: module(69, -92),
  },
  {
    nom: 'Assemblage rapide',
    texte: 'Sur place, on pose et on raccorde.',
    traits: [
      { e: 2.4, d: 'M36 0v-150M46 0v-150M8 -134h184M41 -150L8 -134M41 -150L176 -134M150 -134v18M119 -104l31 -12 31 12' },
      { e: 1.4, d: [0, 1, 2, 3, 4, 5, 6].map((i) => `M36 ${-i * 20}l10 -20M46 ${-i * 20}l-10 -20`).join('') + r(6, -134, 18, 14) },
      { e: 3, d: 'M74 0v-52M140 0v-52M66 -52h126M192 0v-52' },
      { e: 0, d: gens(58, 0, 'debout', 0.92) },
    ],
    m: module(119, -104),
  },
  {
    nom: 'Maintenance connectée',
    texte: 'Chaque pièce signale son état et garde son histoire.',
    traits: [
      { e: 3, d: 'M96 0v-130M192 0v-130M88 -130h112' },
      { e: 1.6, d: r(52, -58, 20, 14) },
      { e: 0, d: gens(38, 0, 'debout', 1) },
    ],
    m: [...module(100, -73, 1.42), { e: 2.4, d: 'M124 -92q20 -18 40 0M133 -83q11 -9 22 0M72 -60q12 -14 24 -14' }],
  },
  {
    nom: 'Démontage, réemploi',
    texte: 'Le module repart servir ailleurs. La boucle recommence.',
    traits: [
      { e: 2.4, d: 'M14 -20h126v-8h-126zM144 -20v-56h26l16 26v30zM152 -68h14l12 20h-26z' },
      { e: 2.4, d: c(40, -11, 11) + c(66, -11, 11) + c(158, -11, 11) },
      { e: 1.4, d: c(40, -11, 4) + c(66, -11, 4) + c(158, -11, 4) },
    ],
    m: module(30, -86, 1.25),
  },
];
