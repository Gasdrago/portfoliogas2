/**
 * Le bâtiment d'EvoBIM, en données : la trame, les modules et leurs traits.
 * Le même plan sert au dessin (canvas, SVG) et à la maquette (scripts/blender/evobim.py).
 * Unités du dessin : une travée fait 200, un niveau 156. Le sol est à y = 0, le haut est négatif.
 */
export const L = 200;
export const H = 156;

export type Usage = 'bureau' | 'logement' | 'etudiant' | 'atelier' | 'public';
export const USAGES: Usage[] = ['bureau', 'logement', 'etudiant', 'atelier', 'public'];
export const NOMS: Record<Usage, [string, string]> = {
  bureau: ['bureau', 'bureaux'],
  logement: ['logement', 'logements'],
  etudiant: ['chambre étudiante', 'chambres étudiantes'],
  atelier: ['atelier partagé', 'ateliers partagés'],
  public: ['bibliothèque', 'bibliothèques'],
};

export interface Trame {
  nx: number;
  nz: number;
}
/** Quinze modules : 5 × 3 en largeur, 3 × 5 sur un téléphone tenu droit. */
export const LARGE: Trame = { nx: 5, nz: 3 };
export const HAUTE: Trame = { nx: 3, nz: 5 };

const lire = (s: string): Usage[] => [...s.replace(/\s/g, '')].map((c) => USAGES['blesp'.indexOf(c)]);
/** Chaque vie se lit du rez-de-chaussée vers le haut, de gauche à droite. */
export const VIES: { nom: string; plan: Usage[] }[] = [
  { nom: 'Bureaux', plan: lire('sbbbb bbbbb bbbbb') },
  { nom: 'Logements', plan: lire('sbbsb lllbl lllll') },
  { nom: 'Résidence étudiante', plan: lire('ssbsb eelel eeell') },
  { nom: 'Tiers-lieu', plan: lire('ssbss besbl bbell') },
  { nom: 'Équipement public', plan: lire('ppbps besbl ppell') },
];

/** Un trait : tracé, épaisseur (0 : rempli à l'encre), `p` : rempli de papier. */
export interface Trait {
  d: string;
  e: number;
  p?: boolean;
}

const r = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const c = (x: number, y: number, q: number) => `M${x - q} ${y}a${q} ${q} 0 1 0 ${2 * q} 0a${q} ${q} 0 1 0 ${-2 * q} 0z`;
/** Reflets d'une vitre. */
const v = (x: number, y: number, w: number, h: number) =>
  `M${x + w * 0.2} ${y + h * 0.62}L${x + w * 0.55} ${y + h * 0.2}M${x + w * 0.34} ${y + h * 0.7}L${x + w * 0.74} ${y + h * 0.22}`;

const POSES = {
  debout: ['M-7 -61q7 -6 14 0l3 27 -4.500 1 -1.500 -15 1 21 1 27h-6l-1.500 -25 -1.500 25h-6l1 -27 1 -21 -1.500 15 -4.500 -1z', -71],
  marche: ['M-6 -61q6 -6 12 0l7 20 -4 2.500 -6 -11 -.5 19 10 29 -5.500 2 -11 -25 -8 26 -5.500 -2 8 -29 0 -19 -5 14 -4 -1.500z', -71],
  assis: ['M-7 -40q6 -6 12 -1l3 17 12 1v5l-14 1 13 1 1.500 16h-5.500l-1.500 -11 -20 .5z', -50],
} as const;
/** Une silhouette, pieds en (x, y), comme celles des planches. */
export const gens = (x: number, y: number, pose: keyof typeof POSES, k = 1, sens = 1): string => {
  const [corps, tete] = POSES[pose];
  // Les tracés sont relatifs après le premier point : on ne déplace que lui, puis on met à l'échelle.
  const mis = corps.replace(/-?\d*\.?\d+|[a-zA-Z]/g, (m) => m + ' ');
  const jetons = mis.trim().split(/\s+/);
  let com = '';
  let i = 0;
  let debut = true;
  const s = jetons
    .map((j) => {
      if (/[a-zA-Z]/.test(j)) {
        com = j;
        i = 0;
        return j;
      }
      const horizontal = com === 'h' || (com !== 'v' && i++ % 2 === 0);
      let n = Number(j) * k * (horizontal ? sens : 1);
      if (debut) {
        n += horizontal ? x : y;
        if (!horizontal) debut = false;
      }
      return n.toFixed(2);
    })
    .join(' ');
  return c(x + (pose === 'assis' ? 0 : 0.5) * sens, y + tete * k, 6.4 * k) + s;
};

const lampe = (x: number) => `M${x} ${-H}v22M${x - 12} ${-H + 34}q12 -22 24 0z`;
const plante = (x: number) => `M${x - 7} 0l-2 -14h18l-2 14zM${x} -14v-20M${x} -24q-12 -2 -12 -14q12 0 12 14M${x} -28q11 -2 11 -14q-11 1 -11 14`;

/** Contenu d'un module, origine en bas à gauche de la travée. */
export const MODULES: Record<Usage, Trait[]> = {
  logement: [
    { e: 1.6, d: r(122, -112, 56, 78) + `M150 -112v78M14 0v-26q0 -5 5 -5h62q5 0 5 5v26M14 -14h72M20 -31v-9q0 -4 4 -4h14q4 0 4 4v9M14 0v-48` + lampe(50) + r(74, -96, 26, 20) },
    { e: 1, d: v(122, -112, 28, 78) + v(150, -112, 28, 78) + plante(186) },
    { e: 0, d: gens(106, 0, 'debout', 0.92) },
  ],
  bureau: [
    { e: 1.4, d: [0, 1, 2, 3, 4].map((i) => r(10 + i * 36, -140, 36, 66)).join('') },
    { e: 1, d: [0, 1, 2, 3, 4].map((i) => v(10 + i * 36, -140, 36, 66)).join('') },
    { e: 1.6, d: [16, 110].map((x) => `M${x} -36h72M${x + 5} -36v36M${x + 67} -36v36` + r(x + 32, -62, 30, 20) + `M${x + 47} -42v6M${x + 40} -36h14`).join('') },
    { e: 0, d: gens(28, 0, 'assis', 0.92) + gens(122, 0, 'assis', 0.92) },
  ],
  etudiant: [
    { e: 3, d: `M100 0v${-H}` },
    { e: 1.6, d: [0, 100].map((d) => `M${d + 8} 0v-118M${d + 64} 0v-118M${d + 8} -84h56M${d + 8} -95h56M${d + 8} -95q0 -8 8 -8h8M${d + 12} -34h48` + r(d + 34, -54, 18, 14)).join('') },
    { e: 1.2, d: [0, 100].map((d) => r(d + 71, -126, 22, 42) + v(d + 71, -126, 22, 42)).join('') },
    { e: 0, d: gens(24, 0, 'assis', 0.88) + gens(124, 0, 'assis', 0.88) },
  ],
  atelier: [
    { e: 1.2, d: `M0 -136h${L}` + [34, 78, 122, 166].map((x) => `M${x} -136v24` + c(x, -106, 6)).join('') },
    { e: 2, d: 'M24 -42h152M32 -42v42M168 -42v42M100 -42v42' },
    { e: 1.6, d: r(52, -58, 28, 16) + 'M122 -42l6 -20h20l6 20M94 -42v-12h12v12' },
    { e: 0, d: gens(25, 0, 'marche', 0.92) + gens(90, 0, 'debout', 0.92) + gens(184, 0, 'debout', 0.92) },
  ],
  public: [
    { e: 1.8, d: r(12, -130, 84, 130) + [26, 52, 78, 104].map((y) => `M12 ${-y}h84`).join('') + 'M54 -130v130' },
    {
      e: 1.2,
      d: [0, 26, 52, 78, 104]
        .map((y, k) => [16, 21, 26, 31, 38, 58, 63, 70, 75, 82, 87].filter((_, i) => (i + k * 3) % 4).map((x, i) => `M${x} ${-y}v${-14 - ((i * 7 + k * 5) % 9)}`).join(''))
        .join(''),
    },
    { e: 1.6, d: 'M128 -38h62M136 -38v38M182 -38v38M150 -38l9 -12 12 4 -8 8' + lampe(158) },
    { e: 0, d: gens(112, 0, 'debout', 0.92) + gens(142, 0, 'assis', 0.92) },
  ],
};

/** Hauteur du toit au-dessus du dernier plancher, à l'abscisse x (mesurée depuis le centre). */
export const toit = (x: number): number => 104 - x * 0.1228;

/** Ossature d'une trame : poteaux, planchers, toit, escalier. Origine : pied du premier poteau. */
export const ossature = ({ nx, nz }: Trame) => {
  const w = nx * L;
  const h = nz * H;
  const sous = (x: number) => -h - toit(x - w / 2) + 10;
  const poteaux = Array.from({ length: nx + 1 }, (_, i) => `M${i * L} 0V${sous(i * L).toFixed(1)}`).join('');
  const lattes = Array.from({ length: nx * 10 }, (_, i) => i * 20 + 10)
    .map((x) => `M${x} ${-h - 5}V${(sous(x) + 1).toFixed(1)}`)
    .join('');
  const g = -60;
  const d = w + 78;
  const pan = `M${g} ${-h - toit(g - w / 2) - 5}L${d} ${-h - toit(d - w / 2) - 5}v14L${g} ${-h - toit(g - w / 2) + 9}z`;
  const planchers = Array.from({ length: nz + 1 }, (_, k) => r(-14, -k * H - 5, w + 28, 10)).join('');
  const MARCHES = 9;
  let marches = '';
  let rampes = '';
  for (let k = 0; k < nz; k++) {
    const [a, b] = k % 2 ? [w + 192, w + 40] : [w + 40, w + 192];
    marches += `M${a} ${-k * H - 5}` + `v${-H / MARCHES}h${(b - a) / MARCHES}`.repeat(MARCHES);
    rampes += `M${a} ${-k * H - 39}L${b} ${-(k + 1) * H - 39}`;
  }
  const paliers = Array.from({ length: nz }, (_, k) => r(w + 14, -(k + 1) * H - 4, 210, 8)).join('');
  const mat = `M${w + 222} 0V${-h - 40}`;
  return { w, h, poteaux, lattes, pan, planchers, marches, rampes, paliers, mat };
};

export const ARBRE: Trait[] = [
  { e: 2, d: 'M0 0v-150M0 -60q-26 -4 -26 -34M0 -92q24 -4 24 -30M0 -40q30 -2 34 -24' },
  { e: 1.8, p: true, d: c(0, -176, 26) + c(-28, -112, 18) + c(28, -136, 16) + c(36, -76, 13) },
];

/** Combien de modules restent en place d'une vie à l'autre. */
export const gardes = (a: Usage[], b: Usage[]): number => a.filter((u, i) => u === b[i]).length;
export const compter = (plan: Usage[]): string => {
  const n = USAGES.map((u) => [u, plan.filter((x) => x === u).length] as const).filter(([, k]) => k);
  const mots = n.map(([u, k]) => `${k} ${NOMS[u][k > 1 ? 1 : 0]}`);
  return mots.length > 1 ? `${mots.slice(0, -1).join(', ')} et ${mots.at(-1)}` : mots[0];
};
