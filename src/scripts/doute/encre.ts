/** L'encre : des traits de stylo, et ce que le réseau en voit sur ses 28 × 28 cases. */
import { COTE } from './reseau';

/** Largeur du stylo, en cases. */
export const PLUME = 2.9;
export const GOMME = 4.2;

export interface Trait {
  /** x, y, x, y… en cases, depuis le coin haut gauche. */
  p: number[];
  gomme?: boolean;
  /** Trait posé par la machine : il porte la couleur du chiffre vers lequel il fait pencher. */
  vers?: number;
  /** Part déjà tracée, quand le trait s'anime. */
  part?: number;
}

/** Ce qu'un trait couvre de chaque case, de 0 à 1. */
export function couvrir(p: number[], l: number, o = new Float32Array(COTE * COTE), part = 1): Float32Array {
  const n = p.length / 2, fin = (n - 1) * part, R = l / 2 + 0.5;
  for (let i = 0; i < Math.max(1, Math.ceil(fin)); i++) {
    const a = p[2 * i], b = p[2 * i + 1], k = Math.min(1, fin - i), j = Math.min(n - 1, i + 1), dx = (p[2 * j] - a) * k, dy = (p[2 * j + 1] - b) * k, q = dx * dx + dy * dy;
    const x0 = Math.max(0, Math.floor(Math.min(a, a + dx) - R)), x1 = Math.min(COTE - 1, Math.ceil(Math.max(a, a + dx) + R)), y0 = Math.max(0, Math.floor(Math.min(b, b + dy) - R)), y1 = Math.min(COTE - 1, Math.ceil(Math.max(b, b + dy) + R));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = x + 0.5 - a, v = y + 0.5 - b, t = q > 1e-9 ? Math.max(0, Math.min(1, (u * dx + v * dy) / q)) : 0, c = Math.min(1, R - Math.hypot(u - t * dx, v - t * dy)), s = y * COTE + x;
      if (c > o[s]) o[s] = c;
    }
  }
  return o;
}

/** Ajoute un trait à l'image. */
export function poser(x: Float32Array, c: Float32Array, gomme = false) { for (let i = 0; i < x.length; i++) x[i] = gomme ? x[i] * (1 - c[i]) : Math.max(x[i], c[i]); }

export function encrer(traits: Trait[], x = new Float32Array(COTE * COTE)): Float32Array {
  x.fill(0);
  for (const t of traits) if (t.p.length) poser(x, couvrir(t.p, t.gomme ? GOMME : PLUME, undefined, t.part ?? 1), t.gomme);
  return x;
}
