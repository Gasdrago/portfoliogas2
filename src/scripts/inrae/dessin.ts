/**
 * Dessins vus du ciel de l'étude de cas INRAE : plantes, bêtes, machines.
 * Tout est tracé en code dans un carré de côté 1 centré sur (0, 0), avant vers
 * le haut. Les plantes sont mises en cache sous forme de tampons (voir `stamp`).
 */
export type Plante = 'salade' | 'ble' | 'vigne' | 'herbe';
export type Machine =
  | 'tracteur'
  | 'ancien'
  | 'desherbeur'
  | 'enjambeur'
  | 'traite'
  | 'etable'
  | 'collier'
  | 'capteur'
  | 'irrigation'
  | 'station';
export type Dessin = Plante | Machine | 'vache';

type Ctx = CanvasRenderingContext2D;

/** Hasard reproductible : même graine, même dessin. */
export const hash = (a: number, b = 0, c = 0): number => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

const TAU = Math.PI * 2;

const leaf = (g: Ctx, angle: number, r0: number, r1: number, w: number, fill: string, rib: string, wave: number) => {
  g.save();
  g.rotate(angle);
  g.beginPath();
  g.moveTo(0, -r0);
  const n = 7;
  const edge = (side: 1 | -1, k: number) => {
    const t = k / n;
    const swell = Math.sin(Math.PI * Math.pow(t, 0.8)) * w;
    const ripple = 1 + Math.sin(k * 2.4 + wave * 9) * 0.13;
    return [side * swell * ripple, -(r0 + (r1 - r0) * t)] as const;
  };
  for (let k = 1; k <= n; k++) g.lineTo(...edge(1, k));
  for (let k = n; k >= 0; k--) g.lineTo(...edge(-1, k));
  g.closePath();
  g.lineJoin = 'round';
  g.fillStyle = fill;
  g.strokeStyle = fill;
  g.lineWidth = 0.02;
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(0, -r0);
  g.lineTo(0, -(r0 + (r1 - r0) * 0.82));
  g.strokeStyle = rib;
  g.lineWidth = 0.014;
  g.stroke();
  g.restore();
};

const saladeTeintes = [
  ['#4f9a3c', '#7cc24a', '#b7e26a', '#e4f7a8'],
  ['#5ba63a', '#93d04e', '#c6ec77', '#f0fbb9'],
  ['#3f8a44', '#69b34a', '#a3d95f', '#d8f29a'],
  ['#6b2f52', '#8f3f63', '#a9cf5c', '#e0f5a0'],
];

const salade = (g: Ctx, v: number) => {
  const t = saladeTeintes[v % saladeTeintes.length];
  const rings: [number, number, number, number, number][] = [
    [9, 0.08, 0.49, 0.15, 0],
    [8, 0.05, 0.37, 0.13, 1],
    [6, 0.02, 0.25, 0.1, 2],
    [4, 0, 0.14, 0.07, 3],
  ];
  rings.forEach(([n, r0, r1, w, c], ring) => {
    for (let i = 0; i < n; i++) {
      const j = hash(i, ring, v);
      leaf(g, (i / n) * TAU + ring * 0.4 + (j - 0.5) * 0.3, r0, r1 * (0.9 + j * 0.12), w, t[c], t[Math.min(3, c + 1)], j);
    }
  });
};

const ble = (g: Ctx, v: number) => {
  for (let i = 0; i < 34; i++) {
    const a = hash(i, v, 1) * TAU;
    const r = Math.sqrt(hash(i, v, 2)) * 0.36;
    const l = 0.12 + hash(i, v, 3) * 0.1;
    const lean = -0.5 + (hash(i, v, 4) - 0.5) * 1.1;
    g.save();
    g.translate(Math.cos(a) * r, Math.sin(a) * r);
    g.rotate(lean);
    g.fillStyle = ['#c98f1d', '#e5ae2b', '#f7c948', '#ffe08a'][Math.min(3, Math.floor((i / 34) * 4))];
    g.beginPath();
    g.ellipse(0, 0, 0.034, l, 0, 0, TAU);
    g.fill();
    g.restore();
  }
};

const vigne = (g: Ctx, v: number) => {
  for (let i = 0; i < 15; i++) {
    const a = hash(i, v, 5) * TAU;
    const r = Math.sqrt(hash(i, v, 6)) * 0.32;
    const s = 0.13 + hash(i, v, 7) * 0.05;
    g.save();
    g.translate(Math.cos(a) * r * 0.75, Math.sin(a) * r * 1.2);
    g.rotate(hash(i, v, 8) * TAU);
    g.fillStyle = ['#2f7a45', '#43964a', '#66b34c', '#93cf57'][Math.floor((i / 15) * 4)];
    g.beginPath();
    for (let k = 0; k <= 10; k++) {
      const rr = s * (k % 2 ? 0.66 : 1);
      const aa = (k / 10) * TAU;
      g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
    }
    g.fill();
    g.restore();
  }
  if (v % 2 === 0) {
    g.fillStyle = '#7b3f86';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.arc(0.12 + (i % 3) * 0.055 - (i > 2 ? -0.027 : 0), 0.05 + Math.floor(i / 3) * 0.05, 0.034, 0, TAU);
      g.fill();
    }
  }
};

const herbe = (g: Ctx, v: number) => {
  g.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    const a = hash(i, v, 9) * TAU;
    const r = 0.16 + hash(i, v, 10) * 0.2;
    g.strokeStyle = ['#3f8d4c', '#5aa84f', '#7fc25a'][i % 3];
    g.lineWidth = 0.05;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6 - 0.05, Math.cos(a) * r, Math.sin(a) * r);
    g.stroke();
  }
  if (v % 4 === 1) {
    g.fillStyle = '#fff6d6';
    g.beginPath();
    g.arc(0.1, -0.08, 0.06, 0, TAU);
    g.fill();
    g.fillStyle = '#ffc629';
    g.beginPath();
    g.arc(0.1, -0.08, 0.026, 0, TAU);
    g.fill();
  }
};

const rr = (g: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
};

const vache = (g: Ctx, v: number) => {
  const robe = v % 3 === 1 ? '#b4683a' : '#fbf8ef';
  const tache = v % 3 === 1 ? '#fbf8ef' : '#26292b';
  // Queue, corps, tête
  g.strokeStyle = robe;
  g.lineWidth = 0.025;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, 0.3);
  g.quadraticCurveTo(0.06, 0.38, 0.02, 0.46);
  g.stroke();
  rr(g, -0.15, -0.2, 0.3, 0.52, 0.14, robe);
  g.save();
  g.beginPath();
  g.roundRect(-0.15, -0.2, 0.3, 0.52, 0.14);
  g.clip();
  g.fillStyle = tache;
  for (const [x, y, a, b, r] of [
    [-0.1, -0.06, 0.09, 0.07, 0.4],
    [0.09, 0.08, 0.08, 0.11, -0.3],
    [-0.08, 0.22, 0.08, 0.06, 0.2],
  ]) {
    g.beginPath();
    g.ellipse(x, y, a, b, r, 0, TAU);
    g.fill();
  }
  g.restore();
  g.fillStyle = tache;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * 0.11, -0.29, 0.05, 0.026, s * 0.35, 0, TAU);
    g.fill();
  }
  rr(g, -0.075, -0.43, 0.15, 0.25, 0.07, robe);
  rr(g, -0.06, -0.445, 0.12, 0.08, 0.04, '#eba9a0');
};

const roue = (g: Ctx, x: number, y: number, w: number, h: number) => {
  rr(g, x - w / 2, y - h / 2, w, h, w * 0.3, '#16211f');
  g.strokeStyle = '#4b5a55';
  g.lineWidth = 0.012;
  for (let k = 1; k < 5; k++) {
    g.beginPath();
    g.moveTo(x - w / 2 + 0.012, y - h / 2 + (h * k) / 5);
    g.lineTo(x + w / 2 - 0.012, y - h / 2 + (h * k) / 5);
    g.stroke();
  }
};

const BLEU = '#2f7de1';
const BLEU_F = '#1c57a8';
const JAUNE = '#ffc629';
const CREME = '#fbf8ef';
const NUIT = '#0f2b2c';

const tracteur = (g: Ctx) => {
  engin(g, BLEU, BLEU_F);
  // Caméra de guidage
  rr(g, -0.07, -0.5, 0.14, 0.09, 0.03, JAUNE);
  g.fillStyle = NUIT;
  g.beginPath();
  g.arc(0, -0.455, 0.024, 0, TAU);
  g.fill();
};

/** Le tracteur d'avant, sans aide à la conduite. */
const ancien = (g: Ctx) => engin(g, '#b8472f', '#8f3422');

const engin = (g: Ctx, capot: string, ombre: string) => {
  roue(g, -0.29, 0.17, 0.13, 0.34);
  roue(g, 0.29, 0.17, 0.13, 0.34);
  roue(g, -0.22, -0.26, 0.09, 0.2);
  roue(g, 0.22, -0.26, 0.09, 0.2);
  rr(g, -0.24, 0.14, 0.48, 0.05, 0.02, NUIT);
  rr(g, -0.19, -0.28, 0.38, 0.04, 0.02, NUIT);
  rr(g, -0.12, -0.45, 0.24, 0.5, 0.06, capot);
  rr(g, -0.05, -0.42, 0.1, 0.4, 0.03, ombre);
  rr(g, -0.2, -0.03, 0.4, 0.36, 0.06, CREME);
  rr(g, -0.15, 0.0, 0.3, 0.09, 0.03, '#9fd4e6');
  rr(g, -0.13, 0.13, 0.26, 0.15, 0.04, capot);
};

const desherbeur = (g: Ctx) => {
  for (const x of [-0.31, 0.31]) for (const y of [-0.27, 0.27]) roue(g, x, y, 0.12, 0.24);
  rr(g, -0.27, -0.3, 0.54, 0.05, 0.02, NUIT);
  rr(g, -0.27, 0.25, 0.54, 0.05, 0.02, NUIT);
  rr(g, -0.23, -0.4, 0.46, 0.8, 0.1, CREME);
  rr(g, -0.16, -0.32, 0.32, 0.4, 0.05, '#17508f');
  g.strokeStyle = '#6fa8dc';
  g.lineWidth = 0.012;
  for (let i = 1; i < 4; i++) {
    g.beginPath();
    g.moveTo(-0.16, -0.32 + i * 0.1);
    g.lineTo(0.16, -0.32 + i * 0.1);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(0, -0.32);
  g.lineTo(0, 0.08);
  g.stroke();
  rr(g, -0.16, 0.14, 0.32, 0.06, 0.03, JAUNE);
  g.fillStyle = '#e2513b';
  g.beginPath();
  g.arc(0, 0.29, 0.045, 0, TAU);
  g.fill();
};

const enjambeur = (g: Ctx) => {
  for (const x of [-0.34, 0.34]) for (const y of [-0.24, 0.24]) roue(g, x, y, 0.12, 0.28);
  rr(g, -0.36, -0.4, 0.17, 0.8, 0.06, '#e2513b');
  rr(g, 0.19, -0.4, 0.17, 0.8, 0.06, '#e2513b');
  rr(g, -0.36, -0.12, 0.72, 0.2, 0.06, CREME);
  rr(g, -0.1, -0.09, 0.2, 0.14, 0.04, NUIT);
  g.fillStyle = JAUNE;
  g.beginPath();
  g.arc(0, -0.02, 0.035, 0, TAU);
  g.fill();
};

const traite = (g: Ctx) => {
  rr(g, -0.36, -0.42, 0.72, 0.84, 0.07, '#d6dfdb');
  rr(g, -0.3, -0.36, 0.38, 0.72, 0.04, '#8fa8a2');
  g.strokeStyle = CREME;
  g.lineWidth = 0.03;
  for (const x of [-0.27, 0.05]) {
    g.beginPath();
    g.moveTo(x, -0.32);
    g.lineTo(x, 0.32);
    g.stroke();
  }
  rr(g, 0.13, -0.36, 0.18, 0.72, 0.04, '#e2513b');
  g.strokeStyle = NUIT;
  g.lineWidth = 0.05;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(0.22, 0.12);
  g.lineTo(0.02, 0.2);
  g.lineTo(-0.1, 0.06);
  g.stroke();
  g.fillStyle = JAUNE;
  for (const [x, y] of [
    [-0.14, 0.02],
    [-0.07, 0.02],
    [-0.14, 0.09],
    [-0.07, 0.09],
  ]) {
    g.beginPath();
    g.arc(x, y, 0.026, 0, TAU);
    g.fill();
  }
};

/** Le bâtiment de traite, avant le robot : un toit vu du ciel. */
const etable = (g: Ctx) => {
  rr(g, -0.4, -0.42, 0.8, 0.84, 0.03, '#a5533a');
  rr(g, 0, -0.42, 0.4, 0.84, 0.03, '#8a4230');
  g.strokeStyle = 'rgb(20 20 20 / 0.22)';
  g.lineWidth = 0.012;
  for (let i = 1; i < 9; i++) {
    g.beginPath();
    g.moveTo(-0.4, -0.42 + i * 0.093);
    g.lineTo(0.4, -0.42 + i * 0.093);
    g.stroke();
  }
  rr(g, -0.02, -0.42, 0.04, 0.84, 0.01, '#d98a68');
};

const collier = (g: Ctx) => {
  g.save();
  g.scale(1.05, 1.05);
  vache(g, 0);
  g.restore();
  g.strokeStyle = JAUNE;
  g.lineWidth = 0.06;
  g.beginPath();
  g.moveTo(-0.12, -0.21);
  g.quadraticCurveTo(0, -0.15, 0.12, -0.21);
  g.stroke();
  rr(g, -0.05, -0.235, 0.1, 0.09, 0.025, '#e2513b');
};

const capteur = (g: Ctx) => {
  g.strokeStyle = JAUNE;
  g.lineWidth = 0.02;
  for (const [r, a] of [
    [0.46, 0.35],
    [0.36, 0.65],
  ]) {
    g.globalAlpha = a;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = CREME;
  g.beginPath();
  g.arc(0, 0, 0.25, 0, TAU);
  g.fill();
  rr(g, -0.13, -0.13, 0.26, 0.26, 0.04, '#17508f');
  g.strokeStyle = '#6fa8dc';
  g.lineWidth = 0.012;
  g.beginPath();
  g.moveTo(0, -0.13);
  g.lineTo(0, 0.13);
  g.moveTo(-0.13, 0);
  g.lineTo(0.13, 0);
  g.stroke();
  g.fillStyle = '#e2513b';
  g.beginPath();
  g.arc(0.17, -0.12, 0.028, 0, TAU);
  g.fill();
};

const irrigation = (g: Ctx) => {
  rr(g, -0.5, -0.05, 1, 0.05, 0.02, '#aebfba');
  rr(g, -0.5, 0.05, 1, 0.03, 0.015, '#aebfba');
  g.strokeStyle = '#aebfba';
  g.lineWidth = 0.02;
  g.beginPath();
  for (let i = 0; i <= 10; i++) g.lineTo(-0.5 + i * 0.1, i % 2 ? 0.065 : -0.03);
  g.stroke();
  for (const x of [-0.36, 0, 0.36]) {
    roue(g, x, 0.14, 0.07, 0.15);
    rr(g, x - 0.03, -0.09, 0.06, 0.2, 0.02, BLEU);
  }
  g.fillStyle = '#7fd0f0';
  for (let i = 0; i < 9; i++) {
    const x = -0.44 + i * 0.11;
    const y = -0.2 - (i % 3) * 0.08;
    g.beginPath();
    g.moveTo(x, y - 0.06);
    g.quadraticCurveTo(x + 0.045, y + 0.02, x, y + 0.035);
    g.quadraticCurveTo(x - 0.045, y + 0.02, x, y - 0.06);
    g.fill();
  }
};

const station = (g: Ctx) => {
  g.strokeStyle = '#aebfba';
  g.lineWidth = 0.03;
  g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * 0.44, Math.sin(a) * 0.44);
    g.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU - 0.4;
    g.strokeStyle = CREME;
    g.lineWidth = 0.035;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * 0.24, Math.sin(a) * 0.24);
    g.stroke();
    g.fillStyle = '#e2513b';
    g.beginPath();
    g.arc(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.075, 0, TAU);
    g.fill();
  }
  g.fillStyle = CREME;
  g.beginPath();
  g.arc(0, 0, 0.12, 0, TAU);
  g.fill();
  g.fillStyle = BLEU;
  g.beginPath();
  g.arc(0, 0, 0.065, 0, TAU);
  g.fill();
};

const dessins: Record<Dessin, (g: Ctx, v: number) => void> = {
  salade,
  ble,
  vigne,
  herbe,
  vache,
  tracteur,
  ancien,
  desherbeur,
  enjambeur,
  traite,
  etable,
  collier,
  capteur,
  irrigation,
  station,
};

const PLANTES = new Set<Dessin>(['salade', 'ble', 'vigne', 'herbe']);
const cache = new Map<string, HTMLCanvasElement>();
export const VARIANTES = 8;

/** Tampon prêt à poser. Une ombre portée discrète le détache du sol. */
export const stamp = (nom: Dessin, variante = 0, px = 160): HTMLCanvasElement => {
  const key = `${nom}-${variante}-${px}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d')!;
  // Les salades rouges restent rares : une variante sur huit.
  const v = nom === 'salade' ? (variante === 7 ? 3 : variante % 3) : variante;
  const k = PLANTES.has(nom) ? 0.98 : 0.9;
  g.translate(px / 2, px / 2);
  g.scale(px * k, px * k);
  if (!PLANTES.has(nom)) {
    g.shadowColor = 'rgb(4 22 22 / 0.45)';
    g.shadowBlur = px * 0.02;
    g.shadowOffsetX = px * 0.012;
    g.shadowOffsetY = px * 0.02;
  }
  dessins[nom](g, v);
  cache.set(key, c);
  return c;
};

/** Remplit les <canvas data-dessin="…"> de l'interface. */
export const paint = (el: HTMLCanvasElement): void => {
  const nom = el.dataset.dessin as Dessin | undefined;
  if (!nom) return;
  const px = 320;
  if (el.width !== px) el.width = el.height = px;
  const g = el.getContext('2d')!;
  g.clearRect(0, 0, px, px);
  const motif = el.dataset.motif;
  if (motif === 'rang') {
    // Un carré de culture : trois par trois.
    const plante = nom as Plante;
    const n = 3;
    const cell = px / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const s = cell * (plante === 'ble' ? 1.35 : plante === 'vigne' ? 1.25 : 1.12);
        g.drawImage(stamp(plante, (i * 3 + j) % VARIANTES), (i + 0.5) * cell - s / 2, (j + 0.5) * cell - s / 2, s, s);
      }
    if (plante === 'herbe') g.drawImage(stamp('vache', 0, 320), px * 0.12, px * 0.1, px * 0.78, px * 0.78);
    return;
  }
  g.drawImage(stamp(nom, 0, px), 0, 0);
};
