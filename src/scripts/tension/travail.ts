/** Le fil à part : il taille la lettre, prépare son calcul, et l'allège. */
import { alleger, type Charge } from './allegement';
import { factoriser, gonfler, lire, resoudre, type Facteur } from './structure';

/** Pixels par case dans le dessin reçu, et dans la carte des distances rendue. */
export const FIN = 6;
export const CARTE = 3;

export interface Taille { type: 'tailler'; cle: number; l: number; h: number; dessin: Uint8ClampedArray }
export interface Allege { type: 'alleger'; cle: number; l: number; h: number; rho: Float32Array; carte: Float32Array; charges: Charge[]; garder: number; tours: number }
export interface Prete { type: 'prete'; cle: number; rho: Float32Array; carte: Float32Array; facteur: Facteur; trempe: Float32Array }
export interface Etape { type: 'etape'; cle: number; k: number; tours: number; carte: Float32Array; masse: number; facteur?: Facteur; rho?: Float32Array }

/** Distance euclidienne au carré, une ligne à la fois (Felzenszwalb et Huttenlocher). */
function ligne(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0;
  v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); }
    v[++k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; d[q] = (q - v[j]) ** 2 + f[v[j]]; }
}

function distances(a: Float32Array, W: number, H: number): Float32Array {
  const cote = (dedans: boolean) => {
    const g = new Float64Array(W * H), m = Math.max(W, H), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
    for (let i = 0; i < g.length; i++) { const c = dedans ? 1 - a[i] : a[i]; g[i] = c >= 1 ? 0 : c <= 0 ? 1e20 : Math.max(0, 0.5 - c) ** 2; }
    for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = g[y * W + x]; ligne(f, H, d, v, z); for (let y = 0; y < H; y++) g[y * W + x] = d[y]; }
    for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) f[x] = g[y * W + x]; ligne(f, W, d, v, z); for (let x = 0; x < W; x++) g[y * W + x] = d[x]; }
    return g;
  };
  const dehors = cote(false), dedans = cote(true), o = new Float32Array(W * H);
  for (let i = 0; i < o.length; i++) o[i] = Math.sqrt(dehors[i]) - Math.sqrt(dedans[i]);
  return o;
}

const adoucir = (a: Float32Array, W: number, H: number, tours: number) => {
  for (let t = 0; t < tours; t++) {
    const b = a.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; a[i] = (4 * b[i] + 2 * (b[i - 1] + b[i + 1] + b[i - W] + b[i + W]) + b[i - W - 1] + b[i - W + 1] + b[i + W - 1] + b[i + W + 1]) / 16; }
  }
  return a;
};

/** Agrandit un champ de cases vers la carte (interpolation cubique). */
function agrandir(v: Float32Array, l: number, h: number, k: number): Float32Array {
  const W = l * k, H = h * k, o = new Float32Array(W * H), w = (t: number) => [((-t + 2) * t - 1) * t / 2, ((3 * t - 5) * t * t + 2) / 2, ((-3 * t + 4) * t + 1) * t / 2, ((t - 1) * t * t) / 2];
  const b = (i: number, n: number) => Math.max(0, Math.min(n - 1, i));
  const mi = new Float32Array(W * h);
  for (let x = 0; x < W; x++) { const u = (x + 0.5) / k - 0.5, i = Math.floor(u), c = w(u - i); for (let y = 0; y < h; y++) { let s = 0; for (let j = 0; j < 4; j++) s += c[j] * v[y * l + b(i - 1 + j, l)]; mi[y * W + x] = s; } }
  for (let y = 0; y < H; y++) { const u = (y + 0.5) / k - 0.5, i = Math.floor(u), c = w(u - i); for (let x = 0; x < W; x++) { let s = 0; for (let j = 0; j < 4; j++) s += c[j] * mi[b(i - 1 + j, h) * W + x]; o[y * W + x] = s; } }
  return o;
}

export function tailler(t: Taille): Prete {
  const { l, h, dessin } = t, W = l * FIN, H = h * FIN, a = new Float32Array(W * H), rho = new Float32Array(l * h);
  for (let i = 0; i < a.length; i++) a[i] = dessin[i] / 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) rho[((y / FIN) | 0) * l + ((x / FIN) | 0)] += a[y * W + x] / (FIN * FIN);
  const d = distances(a, W, H), f = FIN / CARTE, w = W / f, carte = new Float32Array(w * (H / f));
  for (let y = 0; y < H / f; y++) for (let x = 0; x < w; x++) { let s = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) s += d[(y * f + j) * W + x * f + i]; carte[y * w + x] = s / (f * f) / FIN; }
  adoucir(carte, w, H / f, 1);
  const facteur = factoriser(l, h, rho);
  // Verre trempé : la peau a refroidi la première, elle reste comprimée.
  const prof = (x: number, y: number) => -carte[Math.min(carte.length - 1, ((y * CARTE) | 0) * w + ((x * CARTE) | 0))];
  const trempe = lire(facteur, resoudre(facteur, gonfler(facteur, rho, (x, y) => Math.exp(-Math.max(0, prof(x, y)) / 2.6))));
  return { type: 'prete', cle: t.cle, rho, carte, facteur, trempe };
}

export function creuser(t: Allege, dire: (e: Etape) => void) {
  const { l, h, rho, carte } = t, W = l * CARTE, H = h * CARTE;
  let plein = 0;
  for (const v of rho) plein += v;
  // Une peau d'épaisseur constante garde la silhouette : le creux s'étend dessous, puis la carte des distances le coupe net.
  const PEAU = 2.6, N8 = [1, -1, l, -l, l + 1, l - 1, -l - 1, 1 - l], prof = (i: number) => -carte[((((i / l) | 0) * CARTE) + 1) * W + (i % l) * CARTE + 1];
  const bord = Array.from(rho.keys()).filter((i) => prof(i) < PEAU + 0.5 && prof(i) > -2).sort((a, b) => prof(b) - prof(a));
  alleger(l, h, rho, t.charges, t.garder, PEAU, t.tours, (v, k) => {
    const vide = new Float32Array(l * h);
    let masse = 0;
    for (let i = 0; i < vide.length; i++) { masse += v[i]; vide[i] = rho[i] > 0.5 ? 1 - v[i] : 0; }
    for (const i of bord) { let a = 0, p = 0; for (const q of N8) { const e = prof(i + q) - prof(i); if (e > 0.25) { a += e * vide[i + q]; p += e; } } if (p) vide[i] = a / p; }
    const g = agrandir(vide, l, h, CARTE);
    for (let i = 0; i < g.length; i++) g[i] = Math.max(0, Math.min(1, 0.5 + (g[i] - 0.5) * 2.4)) * Math.max(0, Math.min(1, (-carte[i] - PEAU) * 1.5 + 0.5));
    const d = adoucir(distances(g, W, H), W, H, 3);
    for (let i = 0; i < d.length; i++) d[i] = Math.max(carte[i], -d[i] / CARTE);
    // Un éclat qui ne touche plus la peau tombe.
    const tient = new Uint8Array(d.length), pile: number[] = [];
    for (let i = 0; i < d.length; i++) if (d[i] < 0 && carte[i] > -PEAU) { tient[i] = 1; pile.push(i); }
    while (pile.length) { const i = pile.pop()!; for (const q of [1, -1, W, -W]) if (d[i + q] < 0 && !tient[i + q]) { tient[i + q] = 1; pile.push(i + q); } }
    for (let i = 0; i < d.length; i++) if (d[i] < 0 && !tient[i]) d[i] = 0.6;
    const e: Etape = { type: 'etape', cle: t.cle, k, tours: t.tours, carte: d, masse: masse / plein };
    // Au dernier tour, la lettre creusée repart avec son propre calcul.
    if (k === t.tours) {
      const r = new Float32Array(l * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { let s = 0; for (let j = 0; j < CARTE; j++) for (let i = 0; i < CARTE; i++) s += Math.max(0, Math.min(1, 0.5 - d[(y * CARTE + j) * W + x * CARTE + i] * CARTE)); r[y * l + x] = s / CARTE ** 2; }
      e.rho = r; e.facteur = factoriser(l, h, r);
      e.masse = r.reduce((a, b) => a + b, 0) / plein;
    }
    dire(e);
  });
}

const fil = self as unknown as { document?: unknown; postMessage(m: unknown, t?: Transferable[]): void; onmessage: ((e: MessageEvent<Taille | Allege>) => void) | null };
if (!fil.document) fil.onmessage = ({ data }) => {
  if (data.type === 'tailler') { const p = tailler(data); fil.postMessage(p, [p.facteur.L.buffer as ArrayBuffer]); }
  else creuser(data, (e) => fil.postMessage(e, [e.carte.buffer as ArrayBuffer, ...(e.facteur ? [e.facteur.L.buffer as ArrayBuffer] : [])]));
};
