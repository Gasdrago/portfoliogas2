/**
 * Optimisation topologique (SIMP) : on retire la matière qui ne travaille pas, et on garde une peau pour que la lettre se lise.
 */
import { calculer, energie, pousser, ranger, resoudre } from './structure';

export interface Charge { x: number; y: number; r: number; fx: number; fy: number }

/** Distance (en cases) de chaque case pleine au bord de la lettre. */
export function profondeur(l: number, h: number, rho: Float32Array): Float32Array {
  const d = new Float32Array(l * h), R2 = Math.SQRT2;
  const v = (x: number, y: number) => (x < 0 || y < 0 || x >= l || y >= h ? 0 : d[y * l + x]);
  for (let i = 0; i < d.length; i++) d[i] = rho[i] > 0.5 ? 1e3 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const i = y * l + x; if (d[i]) d[i] = Math.min(d[i], v(x - 1, y) + 1, v(x, y - 1) + 1, v(x - 1, y - 1) + R2, v(x + 1, y - 1) + R2); }
  for (let y = h - 1; y >= 0; y--) for (let x = l - 1; x >= 0; x--) { const i = y * l + x; if (d[i]) d[i] = Math.min(d[i], v(x + 1, y) + 1, v(x, y + 1) + 1, v(x + 1, y + 1) + R2, v(x - 1, y + 1) + R2); }
  return d;
}

export function alleger(l: number, h: number, rho: Float32Array, charges: Charge[], garder: number, peau: number, tours: number, etape: (x: Float32Array, k: number) => void) {
  const prof = profondeur(l, h, rho), libres: number[] = [], rang = new Int32Array(l * h).fill(-1);
  for (let i = 0; i < l * h; i++) {
    if (prof[i] <= peau) continue;
    const x = (i % l) + 0.5, y = ((i / l) | 0) + 0.5;
    if (charges.some((c) => Math.hypot(c.x - x, c.y - y) < c.r * 0.8)) continue;
    rang[i] = libres.length; libres.push(i);
  }
  const n = libres.length, R = 1.9;
  let x = new Float64Array(n).fill(garder);
  const vois: number[][] = libres.map((i) => {
    const a: number[] = [], cx = i % l, cy = (i / l) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const w = R - Math.hypot(dx, dy), X = cx + dx, Y = cy + dy; if (w > 0 && X >= 0 && Y >= 0 && X < l && Y < h && rang[Y * l + X] >= 0) a.push(rang[Y * l + X], w); }
    return a;
  });
  const filtrer = (v: Float64Array) => { const o = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0, t = 0; const a = vois[i]; for (let k = 0; k < a.length; k += 2) { s += v[a[k]] * a[k + 1]; t += a[k + 1]; } o[i] = s / t; } return o; };
  const filtrerT = (v: Float64Array) => { const o = new Float64Array(n); for (let i = 0; i < n; i++) { let t = 0; const a = vois[i]; for (let k = 0; k < a.length; k += 2) t += a[k + 1]; for (let k = 0; k < a.length; k += 2) o[a[k]] += (v[i] * a[k + 1]) / t; } return o; };
  const plein = rho.slice(), plan = ranger(l, h, rho);
  for (let k = 1; k <= tours; k++) {
    const phys = filtrer(x), p = Math.min(3.4, 1.4 + k * 0.12), mu = Math.min(3, 1 + k * 0.08);
    const r = plein.slice();
    libres.forEach((i, j) => { r[i] = Math.max(0.045, phys[j]); });
    const F = calculer(plan, r, p), dc = new Float64Array(n);
    for (const c of charges) {
      const E = energie(F, resoudre(F, pousser(F, c.x, c.y, c.r, c.fx, c.fy)));
      F.cases.forEach((q, e) => { const j = rang[q]; if (j >= 0) dc[j] += p * r[q] ** (p - 1) * E[e]; });
    }
    const g = filtrerT(dc);
    let a = 0, b = 1e12;
    const but = garder * n;
    let y = x;
    while ((b - a) / (a + b) > 1e-4) {
      const m = (a + b) / 2;
      y = x.map((v, i) => Math.max(0, Math.max(v - 0.2, Math.min(1, Math.min(v + 0.2, v * Math.sqrt(g[i] / m))))));
      const s = filtrer(y); let t = 0; for (let i = 0; i < n; i++) t += s[i];
      if (t > but) a = m; else b = m;
    }
    x = y;
    // Ce qu'on montre : plus net à mesure qu'on avance.
    const vue = plein.slice(), f = filtrer(x);
    libres.forEach((i, j) => { const u = Math.min(1, Math.max(0, 0.5 + (f[j] - 0.5) * mu)); vue[i] = u; });
    etape(vue, k);
  }
}
