/** Deux bâtiments qui ont changé d'usage : façade fixe, contenu avant et après. */
import { gens, type Trait } from './plan';

const r = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const c = (x: number, y: number, q: number) => `M${x - q} ${y}a${q} ${q} 0 1 0 ${2 * q} 0a${q} ${q} 0 1 0 ${-2 * q} 0z`;
/** Baie en plein cintre : pied en y = b, naissance de l'arc en y = n. */
const baie = (x: number, w: number, b: number, n: number) => `M${x} ${b}V${n}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${b}z`;
const suite = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');

export interface Precedent {
  w: number;
  masse: string;
  facade: Trait[];
  avant: Trait[];
  apres: Trait[];
}

/* Gare d'Orsay : sept grandes arches entre deux pavillons à horloge. */
const A = 118;
const PAV = 210;
const arche = (i: number) => PAV + 22 + i * A;
const W1 = PAV * 2 + A * 7 + 24;
const pavillon = (x: number) =>
  r(x, -400, PAV, 400) + r(x - 8, -412, PAV + 16, 12) + r(x + 14, -452, PAV - 28, 40) + `M${x + 14} -452q${(PAV - 28) / 2} -92 ${PAV - 28} 0`;
const horloge = (x: number) => c(x + PAV / 2, -322, 58) + c(x + PAV / 2, -322, 50);
const orsay: Precedent = {
  w: W1,
  masse: r(0, -412, PAV, 412) + r(W1 - PAV, -412, PAV, 412) + r(PAV, -352, W1 - PAV * 2, 352) + `M14 -452q91 -92 182 0v40h-182zM${W1 - PAV + 14} -452q91 -92 182 0v40h-182z`,
  facade: [
    { e: 3, d: pavillon(0) + pavillon(W1 - PAV) + `M${PAV} -352H${W1 - PAV}M${PAV} -340H${W1 - PAV}M${PAV} -306H${W1 - PAV}` },
    { e: 1.4, d: suite(Math.floor((W1 - PAV * 2) / 14), (i) => `M${PAV + 7 + i * 14} -340v34`) },
    { e: 3, d: suite(7, (i) => baie(arche(i), A - 24, 0, -218)) + horloge(0) + horloge(W1 - PAV) },
    { e: 1.2, d: suite(7, (i) => `M${arche(i)} -218h${A - 24}M${arche(i) + 31} -218v-42M${arche(i) + 63} -218v-42`) },
    { e: 1.4, d: [0, W1 - PAV].map((x) => suite(12, (i) => { const a = (i * Math.PI) / 6; const [q, s] = [Math.cos(a), Math.sin(a)]; return `M${(x + PAV / 2 + q * 42).toFixed(1)} ${(-322 + s * 42).toFixed(1)}L${(x + PAV / 2 + q * 49).toFixed(1)} ${(-322 + s * 49).toFixed(1)}`; }) + `M${x + PAV / 2} -322l22 -16M${x + PAV / 2} -322l-6 -34`).join('') },
    { e: 2, d: [0, W1 - PAV].map((x) => baie(x + 65, 80, 0, -170) + `M${x} -236h${PAV}M${x + 30} -236v236M${x + PAV - 30} -236v236`).join('') },
  ],
  // Un train à quai.
  avant: [
    { e: 2, d: suite(7, (i) => { const x = arche(i); return `M${x} -14h94M${x} -112q0 -8 8 -8h78q8 0 8 8` + r(x + 8, -98, 34, 38) + r(x + 52, -98, 34, 38) + `M${x} -46h94M${x} -38h94` + c(x + 22, -12, 11) + c(x + 72, -12, 11); }) },
    { e: 1.2, d: suite(7, (i) => `M${arche(i) + 20} -200q10 -14 24 -4q16 -8 22 6q12 2 8 14h-52q-12 -4 -2 -16z`) },
    { e: 0, d: gens(105, 0, 'marche', 1) },
  ],
  // Des socles, des œuvres, des visiteurs.
  apres: [
    { e: 1.8, d: [0, 2, 4, 6].map((i) => r(arche(i) + 27, -46, 40, 46)).join('') + [1, 3, 5].map((i) => r(arche(i) + 14, -168, 66, 82) + `M${arche(i) + 20} -100l18 -28 14 16 12 -22 10 34`).join('') },
    { e: 0, d: gens(arche(0) + 47, -46, 'debout', 1) + gens(arche(2) + 47, -46, 'assis', 1.1) + gens(arche(4) + 47, -46, 'marche', 1) + gens(arche(6) + 47, -46, 'debout', 1.06) },
    { e: 0, d: [1, 3, 5].map((i) => gens(arche(i) + 34 + (i % 2) * 6, 0, 'debout', 0.92, i === 3 ? -1 : 1)).join('') + gens(arche(3) + 66, 0, 'debout', 0.86) + gens(105, 0, 'marche', 1, -1) },
  ],
};

/* La prison de Charles Street : un corps central à coupole, deux ailes percées de hautes baies. */
const AILE = 400;
const CORPS = 300;
const W2 = AILE * 2 + CORPS;
const baies: [number, number, number, number][] = [
  ...[0, 1, 2, 3].map((i): [number, number, number, number] => [34 + i * 90, 62, -40, -212]),
  ...[0, 1, 2, 3].map((i): [number, number, number, number] => [AILE + CORPS + 34 + i * 90, 62, -40, -212]),
  ...[0, 1, 2].map((i): [number, number, number, number] => [AILE + 32 + i * 84, 68, -150, -270]),
];
const aile = (x: number) => r(x, -300, AILE, 300) + `M${x} -278h${AILE}M${x} -22h${AILE}`;
const etages = (b: [number, number, number, number]) => [1, 2].map((n) => b[2] - n * 74).filter((y) => y > b[3] - 10);
const prison: Precedent = {
  w: W2,
  masse: r(0, -300, W2, 300) + r(AILE, -380, CORPS, 380) + `M${AILE - 12} -380l162 -78 162 78z` + r(AILE + 105, -510, 90, 70) + `M${AILE + 105} -510q45 -74 90 0z`,
  facade: [
    { e: 3, d: aile(0) + aile(AILE + CORPS) + r(AILE, -380, CORPS, 380) + `M${AILE - 12} -380l162 -78 162 78z` },
    { e: 2.4, d: `M${AILE + 105} -436v-74h90v74M${AILE + 98} -510h104M${AILE + 105} -510q45 -74 90 0M${AILE + 150} -547v-24` + suite(3, (i) => baie(AILE + 113 + i * 27, 20, -452, -482)) },
    { e: 3, d: baies.map((b) => baie(...b)).join('') + baie(AILE + 108, 84, 0, -72) },
    { e: 2, d: c(AILE + 150, -412, 17) },
    { e: 1, d: suite(9, (k) => `M0 ${-52 - k * 26}h20M${AILE - 20} ${-52 - k * 26}h20M${AILE + CORPS} ${-52 - k * 26}h20M${W2 - 20} ${-52 - k * 26}h20`) },
  ],
  avant: [
    { e: 2.6, d: baies.map(([x, w, b, n]) => suite(5, (i) => { const q = x + ((i + 1) * w) / 6; const h = Math.sqrt((w / 2) ** 2 - (q - x - w / 2) ** 2); return `M${q.toFixed(1)} ${b}V${(n - h).toFixed(1)}`; })).join('') },
    { e: 2, d: baies.map(([x, w, b, n]) => suite(4, (i) => `M${x} ${b - ((i + 1) * (b - n)) / 5}h${w}`)).join('') + suite(5, (i) => `M${AILE + 122 + i * 14} 0v-104`) },
  ],
  apres: [
    { e: 1.8, d: baies.map((b) => { const [x, w, y0] = b; return etages(b).map((y) => `M${x} ${y}h${w}`).join('') + [y0, ...etages(b)].filter((y) => y - 60 > b[3] - 26).map((y) => `M${x + 6} ${y}v-14q0 -4 4 -4h${w - 26}q4 0 4 4v14M${x + 11} ${y - 18}v-7h16v7M${x + w - 11} ${y}v-34M${x + w - 18} ${y - 34}h14l-3 -12h-8z`).join(''); }).join('') + `M${AILE + 150} 0v-114` },
    { e: 0, d: gens(AILE + 72, 0, 'marche', 1) + gens(AILE + 234, 0, 'debout', 1) },
  ],
};
export const PRECEDENTS = [orsay, prison];
