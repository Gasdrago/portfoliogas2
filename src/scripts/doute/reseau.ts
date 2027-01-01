/**
 * Le réseau : trois couches de convolution, deux couches pleines, 47 000 poids. Il tient en entier ici,
 * à l'aller (ce qu'il croit) et au retour (ce qui le ferait changer d'avis).
 */
import { POIDS, ECHELLES } from './poids';

export const COTE = 28;
const TAILLES = [3 * 3 * 1 * 16, 16, 3 * 3 * 16 * 32, 32, 3 * 3 * 32 * 32, 32, 512 * 64, 64, 64 * 10, 10];
const CONVS = [{ n: 28, m: 14, a: 1, b: 16 }, { n: 14, m: 7, a: 16, b: 32 }, { n: 7, m: 4, a: 32, b: 32 }];

function lire(): Float32Array[] {
  const s = atob(POIDS);
  let o = 0;
  return TAILLES.map((n, k) => { const t = new Float32Array(n); for (let i = 0; i < n; i++, o++) t[i] = ((s.charCodeAt(o) << 24) >> 24) * ECHELLES[k]; return t; });
}

export class Reseau {
  private p = lire();
  /** Entrée, sortie brute, et probabilités des dix chiffres. */
  x = new Float32Array(COTE * COTE);
  z = new Float32Array(10);
  q = new Float32Array(10);
  private h = CONVS.map((c) => new Float32Array(c.m * c.m * c.b));
  private d = CONVS.map((c) => new Float32Array(c.m * c.m * c.b));
  private f = new Float32Array(64);
  private e = new Float32Array(64);
  private g = [new Float32Array(COTE * COTE), ...CONVS.map((c) => new Float32Array(c.m * c.m * c.b))];

  /** Une activation lisse, et sa pente gardée pour le retour. */
  private activer(h: Float32Array, d: Float32Array) { for (let i = 0; i < h.length; i++) { const v = h[i], s = 1 / (1 + Math.exp(-v)); h[i] = v * s; d[i] = s * (1 + v * (1 - s)); } }

  penser(x: Float32Array): Float32Array {
    if (x !== this.x) this.x.set(x);
    const { p, z, q, f, e } = this;
    let t: Float32Array = this.x;
    CONVS.forEach(({ n, m, a, b }, k) => {
      const w = p[2 * k], c = p[2 * k + 1], h = this.h[k];
      for (let Y = 0; Y < m; Y++) for (let X = 0; X < m; X++) {
        const o = (Y * m + X) * b;
        for (let j = 0; j < b; j++) h[o + j] = c[j];
        for (let v = 0; v < 3; v++) { const y = Y * 2 - 1 + v; if (y < 0 || y >= n) continue; for (let u = 0; u < 3; u++) { const r = X * 2 - 1 + u; if (r < 0 || r >= n) continue; const s = (y * n + r) * a, K = (v * 3 + u) * a * b; for (let i = 0; i < a; i++) { const V = t[s + i]; if (V) { const l = K + i * b; for (let j = 0; j < b; j++) h[o + j] += V * w[l + j]; } } } }
      }
      this.activer(h, this.d[k]);
      t = h;
    });
    f.set(p[7]);
    for (let i = 0; i < 512; i++) { const v = t[i], o = i * 64; for (let j = 0; j < 64; j++) f[j] += v * p[6][o + j]; }
    this.activer(f, e);
    z.set(p[9]);
    for (let i = 0; i < 64; i++) for (let j = 0; j < 10; j++) z[j] += f[i] * p[8][i * 10 + j];
    let M = -1e9, S = 0;
    for (const v of z) if (v > M) M = v;
    for (let j = 0; j < 10; j++) S += q[j] = Math.exp(z[j] - M);
    for (let j = 0; j < 10; j++) q[j] /= S;
    return q;
  }

  /** Où un peu d'encre ferait pencher de b vers a : la pente de z[a] − z[b], case par case. */
  pencher(a: number, b: number): Float32Array {
    const { p, g, e } = this, G = new Float32Array(64), t = g[3];
    for (let i = 0; i < 64; i++) G[i] = (p[8][i * 10 + a] - p[8][i * 10 + b]) * e[i];
    for (let i = 0; i < 512; i++) { let s = 0; const o = i * 64; for (let j = 0; j < 64; j++) s += p[6][o + j] * G[j]; t[i] = s; }
    for (let k = 2; k >= 0; k--) {
      const { n, m, a: A, b: B } = CONVS[k], w = p[2 * k], haut = g[k + 1], bas = g[k], d = this.d[k];
      bas.fill(0);
      for (let Y = 0; Y < m; Y++) for (let X = 0; X < m; X++) {
        const o = (Y * m + X) * B;
        for (let j = 0; j < B; j++) haut[o + j] *= d[o + j];
        for (let v = 0; v < 3; v++) { const y = Y * 2 - 1 + v; if (y < 0 || y >= n) continue; for (let u = 0; u < 3; u++) { const r = X * 2 - 1 + u; if (r < 0 || r >= n) continue; const s = (y * n + r) * A, K = (v * 3 + u) * A * B; for (let i = 0; i < A; i++) { let S = 0; const l = K + i * B; for (let j = 0; j < B; j++) S += haut[o + j] * w[l + j]; bas[s + i] += S; } } }
      }
    }
    return g[0];
  }
}
