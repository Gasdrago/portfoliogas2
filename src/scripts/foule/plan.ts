/**
 * Le plan : des cloisons percées de portes, des murs libres, et la distance de chaque point jusqu'à la sortie.
 * Tout est en mètres. u suit la marche, v la traverse ; sur un écran debout, la marche descend.
 */
export const PAS = 0.25;
/** Bande hors du plan, d'où l'on arrive et où l'on disparaît. */
export const HORS = 2;
export const EPAIS = 0.36;
const LOIN = 1e9;

export interface Segment { x1: number; y1: number; x2: number; y2: number; e: number }
export interface Porte { c: number; l: number }
export interface Cloison { u: number; portes: Porte[] }
export interface Mur { x1: number; y1: number; x2: number; y2: number; age: number; part: number }

export class Plan {
  /** Entrées et sortie, sur les bords de départ et d'arrivée. */
  entrees: Porte[] = [];
  sortie: Porte = { c: 0, l: 1 };
  cloisons: Cloison[] = [];
  murs: Mur[] = [];
  segments: Segment[] = [];
  readonly gl: number;
  readonly gh: number;
  /** Distance au mur le plus proche, temps jusqu'à la sortie. */
  recul: Float32Array;
  temps: Float32Array;
  densite: Float32Array;
  version = 0;
  private tas: Int32Array;
  private place: Int32Array;

  constructor(readonly L: number, readonly H: number, readonly debout: boolean) {
    this.gl = Math.round((L + 2 * HORS) / PAS); this.gh = Math.round((H + 2 * HORS) / PAS);
    const n = this.gl * this.gh;
    this.recul = new Float32Array(n); this.temps = new Float32Array(n); this.densite = new Float32Array(n);
    this.tas = new Int32Array(n + 1); this.place = new Int32Array(n);
    this.initial();
  }

  get U() { return this.debout ? this.H : this.L; }
  get V() { return this.debout ? this.L : this.H; }
  xy(u: number, v: number): [number, number] { return this.debout ? [v, u] : [u, v]; }

  initial() {
    const { U, V } = this, e = Math.min(1.25, Math.max(0.8, V / 24));
    this.entrees = [{ c: V * 0.27, l: 3.2 * e }, { c: V * 0.74, l: 3.2 * e }];
    this.sortie = { c: V * 0.36, l: 4.6 * e };
    this.cloisons = [
      { u: U * 0.34, portes: [{ c: V * 0.2, l: 2.3 * e }, { c: V * 0.8, l: 2.1 * e }] },
      { u: U * 0.645, portes: [{ c: V * 0.5, l: 1.75 * e }] },
    ];
    const m = (u1: number, v1: number, u2: number, v2: number): Mur => { const a = this.xy(u1 * U, v1 * V), b = this.xy(u2 * U, v2 * V); return { x1: a[0], y1: a[1], x2: b[0], y2: b[1], age: 1, part: 0 }; };
    this.murs = [m(0.5, 0.36, 0.5, 0.62), m(0.15, 0.42, 0.235, 0.6)];
    this.refaire();
  }

  /** Redonne tous les segments pleins, puis la distance aux murs. */
  refaire() {
    const s: Segment[] = [], { U, V } = this;
    const ligne = (u1: number, v1: number, u2: number, v2: number, e = EPAIS) => { const a = this.xy(u1, v1), b = this.xy(u2, v2); s.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], e }); };
    const percee = (u: number, portes: Porte[], a = 0, b = V, e = EPAIS) => {
      let v = a;
      for (const p of [...portes].sort((x, y) => x.c - y.c)) { if (p.c - p.l / 2 > v) ligne(u, v, u, p.c - p.l / 2, e); v = Math.max(v, p.c + p.l / 2); }
      if (v < b) ligne(u, v, u, b, e);
    };
    // Les murs du tour sont en dehors : tout le sol reste libre.
    const b = EPAIS / 2;
    percee(-b, this.entrees, -b, V + b); percee(U + b, [this.sortie], -b, V + b);
    ligne(-b, -b, U + b, -b); ligne(-b, V + b, U + b, V + b);
    for (const c of this.cloisons) percee(c.u, c.portes);
    for (const m of this.murs) s.push({ ...m, e: EPAIS });
    this.segments = s;
    const { gl, gh, recul } = this;
    for (let j = 0; j < gh; j++) for (let i = 0; i < gl; i++) {
      const x = (i + 0.5) * PAS - HORS, y = (j + 0.5) * PAS - HORS;
      let d = LOIN;
      for (const q of s) { const a = distance(q, x, y); if (a < d) d = a; }
      // Hors du bâtiment, on ne marche que devant les portes.
      const u = this.debout ? y : x, v = this.debout ? x : y;
      if (u < 0 && !this.entrees.some((p) => Math.abs(v - p.c) < p.l / 2)) d = -1;
      if (u > U && Math.abs(v - this.sortie.c) > this.sortie.l / 2) d = -1;
      if (v < 0 || v > V) d = -1;
      recul[j * gl + i] = d;
    }
    this.version++;
    this.chercher();
  }

  /** Front d'onde depuis la sortie (fast marching) : on avance moins vite le long des murs et dans la cohue. */
  chercher() {
    const { gl, gh, recul, temps, densite, tas, place } = this, n = gl * gh;
    temps.fill(LOIN); place.fill(-1);
    let t = 0;
    const monter = (k: number) => { const i = tas[k], v = temps[i]; while (k > 1) { const p = k >> 1, a = tas[p]; if (temps[a] <= v) break; tas[k] = a; place[a] = k; k = p; } tas[k] = i; place[i] = k; };
    const sortir = () => {
      const r = tas[1], i = tas[t--];
      place[r] = -2;
      if (t) { let k = 1; const v = temps[i]; for (;;) { let c = k * 2; if (c > t) break; if (c < t && temps[tas[c + 1]] < temps[tas[c]]) c++; if (temps[tas[c]] >= v) break; tas[k] = tas[c]; place[tas[k]] = k; k = c; } tas[k] = i; place[i] = k; }
      return r;
    };
    const poser = (i: number, v: number) => { if (v >= temps[i]) return; temps[i] = v; if (place[i] < 0) { tas[++t] = i; place[i] = t; } monter(place[i]); };
    const libre = (i: number) => recul[i] > 0.14;
    for (let i = 0; i < n; i++) { const a = i % gl, b = (i / gl) | 0; if ((this.debout ? b === gh - 1 : a === gl - 1) && libre(i)) poser(i, 0); }
    while (t) {
      const i = sortir(), x = i % gl, y = (i / gl) | 0;
      for (let k = 0; k < 4; k++) {
        const X = x + (k === 0 ? 1 : k === 1 ? -1 : 0), Y = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (X < 0 || Y < 0 || X >= gl || Y >= gh) continue;
        const j = Y * gl + X;
        if (place[j] === -2 || !libre(j)) continue;
        const a = Math.min(X > 0 ? temps[j - 1] : LOIN, X < gl - 1 ? temps[j + 1] : LOIN), b = Math.min(Y > 0 ? temps[j - gl] : LOIN, Y < gh - 1 ? temps[j + gl] : LOIN);
        const c = PAS * (1 + 1.5 * Math.exp(-recul[j] / 0.38) + Math.min(3.2, Math.max(0, densite[j] - 0.9) * 0.9));
        poser(j, Math.abs(a - b) >= c ? Math.min(a, b) + c : (a + b + Math.sqrt(2 * c * c - (a - b) ** 2)) / 2);
      }
    }
  }

  case(x: number, y: number) { const i = Math.max(0, Math.min(this.gl - 1, Math.floor((x + HORS) / PAS))), j = Math.max(0, Math.min(this.gh - 1, Math.floor((y + HORS) / PAS))); return j * this.gl + i; }

  /** Direction à prendre ici ; faux si aucun chemin ne mène dehors. */
  direction(x: number, y: number, o: { x: number; y: number }): boolean {
    const { gl, gh, temps } = this, fx = (x + HORS) / PAS - 0.5, fy = (y + HORS) / PAS - 0.5, i0 = Math.floor(fx), j0 = Math.floor(fy);
    let gx = 0, gy = 0, p = 0;
    for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
      const i = Math.max(1, Math.min(gl - 2, i0 + a)), j = Math.max(1, Math.min(gh - 2, j0 + b)), k = j * gl + i, t = temps[k];
      if (t >= LOIN) continue;
      const w = Math.abs(1 - a - (fx - i0)) * Math.abs(1 - b - (fy - j0)) + 1e-4, g = temps[k - 1], d = temps[k + 1], h = temps[k - gl], s = temps[k + gl];
      let u = (Math.min(g, t + 1) - Math.min(d, t + 1)), v = (Math.min(h, t + 1) - Math.min(s, t + 1));
      const n = Math.hypot(u, v) || 1;
      u /= n; v /= n;
      gx += w * u; gy += w * v; p += w;
    }
    const n = Math.hypot(gx, gy);
    if (!p || n < 1e-6) { o.x = o.y = 0; return false; }
    o.x = gx / n; o.y = gy / n;
    return true;
  }

  /** A* d'un point à la sortie : les cases visitées dans l'ordre, puis le chemin. */
  explorer(x: number, y: number): { visites: Int32Array; chemin: [number, number][] } {
    const { gl, gh, recul } = this, n = gl * gh, g = new Float32Array(n).fill(LOIN), f = new Float32Array(n).fill(LOIN), vient = new Int32Array(n).fill(-1), clos = new Uint8Array(n);
    const but = this.xy(this.U + HORS - PAS, this.sortie.c), B = this.case(but[0], but[1]), bx = B % gl, by = (B / gl) | 0, h = (i: number) => { const a = Math.abs((i % gl) - bx), b = Math.abs(((i / gl) | 0) - by); return Math.max(a, b) + 0.414 * Math.min(a, b); };
    const tas: number[] = [], ajouter = (i: number) => { let k = tas.push(i) - 1; while (k) { const p = (k - 1) >> 1; if (f[tas[p]] <= f[i]) break; tas[k] = tas[p]; k = p; } tas[k] = i; };
    const oter = () => { const r = tas[0], i = tas.pop()!; if (tas.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= tas.length) break; if (c + 1 < tas.length && f[tas[c + 1]] < f[tas[c]]) c++; if (f[tas[c]] >= f[i]) break; tas[k] = tas[c]; k = c; } tas[k] = i; } return r; };
    const A = this.case(x, y), vus: number[] = [];
    g[A] = 0; f[A] = h(A); ajouter(A);
    while (tas.length) {
      const i = oter();
      if (clos[i]) continue;
      clos[i] = 1; vus.push(i);
      if (i === B) break;
      const X = i % gl, Y = (i / gl) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const a = X + dx, b = Y + dy;
        if (a < 0 || b < 0 || a >= gl || b >= gh) continue;
        const j = b * gl + a;
        if (clos[j] || recul[j] < 0.14 || (dx && dy && (recul[Y * gl + a] < 0.14 || recul[b * gl + X] < 0.14))) continue;
        const c = g[i] + (dx && dy ? 1.414 : 1) * (1 + 0.9 * Math.exp(-recul[j] / 0.35));
        if (c < g[j]) { g[j] = c; f[j] = c + h(j); vient[j] = i; ajouter(j); }
      }
    }
    const chemin: [number, number][] = [];
    if (clos[B]) for (let i = B; i >= 0; i = vient[i]) chemin.push([((i % gl) + 0.5) * PAS - HORS, (((i / gl) | 0) + 0.5) * PAS - HORS]);
    chemin.reverse();
    // On tend le fil : un point sur deux suffit, adouci trois fois.
    let c = chemin.filter((_, i) => i % 3 === 0 || i === chemin.length - 1);
    for (let t = 0; t < 4; t++) c = c.map((p, i) => (i && i < c.length - 1 ? [(c[i - 1][0] + 2 * p[0] + c[i + 1][0]) / 4, (c[i - 1][1] + 2 * p[1] + c[i + 1][1]) / 4] : p) as [number, number]);
    return { visites: Int32Array.from(vus), chemin: c };
  }
}

/** Distance d'un point au bord d'un mur. */
export function distance(s: Segment, x: number, y: number): number {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / q)) : 0;
  return Math.hypot(x - s.x1 - t * dx, y - s.y1 - t * dy) - s.e / 2;
}
