/**
 * La foule : chacun suit la pente vers la sortie, garde ses distances, et ne traverse ni les murs ni les autres.
 */
import { HORS, PAS, type Plan } from './plan';

export const MAX = 720;
const CASE = 1;

export class Gens {
  n = 0;
  x = new Float32Array(MAX); y = new Float32Array(MAX);
  vx = new Float32Array(MAX); vy = new Float32Array(MAX);
  /** Cap du corps, phase du pas, amplitude du pas. */
  cap = new Float32Array(MAX); phase = new Float32Array(MAX); ampl = new Float32Array(MAX);
  allure = new Float32Array(MAX); rayon = new Float32Array(MAX); taille = new Float32Array(MAX);
  genre = new Uint8Array(MAX); sans = new Uint8Array(MAX); ne = new Float32Array(MAX); cle = new Int32Array(MAX);
  /** Chacun a sa façon de couper les virages. */
  biais = new Float32Array(MAX);
  private px = new Float32Array(MAX); private py = new Float32Array(MAX);
  private tete = new Int32Array(0); private suite = new Int32Array(MAX);
  private cles = 0;
  temps = 0;
  /** Arrivées voulues, par seconde. */
  demande = 4;
  plein = 500;
  private dette = 0;
  private sorties: number[] = [];
  private d = { x: 0, y: 0 };
  private prochain = 0;

  constructor(public plan: Plan, private hasard: () => number = Math.random) { this.changer(plan); }

  changer(p: Plan) { this.plan = p; this.n = 0; this.sorties = []; this.temps = 0; this.tete = new Int32Array(Math.ceil((p.L + 2 * HORS) / CASE) * Math.ceil((p.H + 2 * HORS) / CASE)); this.plein = Math.min(MAX, Math.round(p.L * p.H * 0.56)); }

  private gauss() { return Math.sqrt(-2 * Math.log(1 - this.hasard())) * Math.cos(6.2832 * this.hasard()); }

  /** Même monde, autre plan. */
  garder(p: Plan) { this.plan = p; }

  ajouter(x: number, y: number) {
    if (this.n >= this.plein) return;
    const i = this.n++, p = this.plan;
    const t = this.hasard() < 0.06 ? 0.7 : 1 + this.gauss() * 0.06;
    this.x[i] = x; this.y[i] = y; this.allure[i] = Math.max(0.85, Math.min(1.9, 1.34 + this.gauss() * 0.2)) * (0.7 + 0.3 * t);
    this.taille[i] = Math.max(0.66, Math.min(1.15, t)); this.rayon[i] = 0.205 + 0.03 * this.taille[i];
    this.cap[i] = p.debout ? Math.PI / 2 : 0; this.vx[i] = p.debout ? 0 : 1; this.vy[i] = p.debout ? 1 : 0;
    this.phase[i] = this.hasard() * 6.28; this.ampl[i] = 1; this.genre[i] = Math.floor(this.hasard() * 256); this.sans[i] = 0; this.ne[i] = this.temps; this.biais[i] = (this.hasard() - 0.5) * 2; this.cle[i] = ++this.cles;
  }

  private oter(i: number) {
    const j = --this.n;
    for (const t of [this.x, this.y, this.vx, this.vy, this.cap, this.phase, this.ampl, this.allure, this.rayon, this.taille, this.ne, this.biais]) t[i] = t[j];
    this.genre[i] = this.genre[j]; this.sans[i] = this.sans[j]; this.cle[i] = this.cle[j];
  }

  /** Personnes sorties par minute, sur les vingt dernières secondes. */
  debit() {
    const f = Math.min(20, Math.max(6, this.temps));
    while (this.sorties.length && this.sorties[0] < this.temps - f) this.sorties.shift();
    return (this.sorties.length / f) * 60;
  }

  private ranger() {
    const { tete, suite, plan } = this, C = Math.ceil((plan.L + 2 * HORS) / CASE);
    tete.fill(-1);
    for (let i = 0; i < this.n; i++) { const c = this.cellule(this.x[i], this.y[i], C); suite[i] = tete[c]; tete[c] = i; }
    return C;
  }
  private cellule(x: number, y: number, C: number) { const a = Math.max(0, Math.min(C - 1, Math.floor((x + HORS) / CASE))), b = Math.max(0, Math.min(Math.ceil(this.tete.length / C) - 1, Math.floor((y + HORS) / CASE))); return b * C + a; }

  private serrer() {
    const { plan } = this, d = plan.densite;
    d.fill(0);
    const R = 3;
    for (let i = 0; i < this.n; i++) {
      // Seuls ceux qui n'avancent plus font bouchon.
      const lent = 1 - Math.min(1, Math.hypot(this.vx[i], this.vy[i]) / (this.allure[i] * 0.7)), c = plan.case(this.x[i], this.y[i]), X = c % plan.gl, Y = (c / plan.gl) | 0;
      if (lent <= 0) continue;
      for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const q = X + a, s = Y + b; if (q < 0 || s < 0 || q >= plan.gl || s >= plan.gh) continue; d[s * plan.gl + q] += lent * Math.exp(-(a * a + b * b) * PAS * PAS * 2.2) * 0.72; }
    }
  }

  pas(dt: number) {
    const { plan, d } = this;
    this.temps += dt;
    // Les arrivées.
    this.dette += this.demande * dt;
    while (this.dette > 0) {
      this.dette -= -Math.log(1 - this.hasard());
      const e = plan.entrees[this.hasard() < 0.5 ? 0 : 1], [x, y] = plan.xy(-1.2 - this.hasard() * 0.6, e.c + (this.hasard() - 0.5) * (e.l - 0.9));
      let pris = false;
      for (let j = 0; j < this.n && !pris; j++) pris = (this.x[j] - x) ** 2 + (this.y[j] - y) ** 2 < 0.2;
      if (!pris) this.ajouter(x, y);
    }
    if (this.temps > this.prochain) { this.prochain = this.temps + 0.45; this.serrer(); plan.chercher(); }

    const C = this.ranger(), { x, y, vx, vy, px, py, rayon } = this;
    for (let i = 0; i < this.n; i++) {
      const la = plan.direction(x[i], y[i], d);
      this.sans[i] = la ? 0 : 1;
      if (la) {
        // Au large, on s'écarte du droit fil ; près d'une porte, tout le monde s'y remet.
        const l = Math.min(1, Math.max(0, plan.recul[plan.case(x[i], y[i])] - 0.9) / 2.2), a = this.biais[i] * 0.95 * l, c = Math.cos(a), s = Math.sin(a), q = d.x * c - d.y * s;
        d.y = d.x * s + d.y * c; d.x = q;
      }
      let ax = (d.x * this.allure[i] - vx[i]) / 0.42, ay = (d.y * this.allure[i] - vy[i]) / 0.42;
      const cx = Math.floor((x[i] + HORS) / CASE), cy = Math.floor((y[i] + HORS) / CASE), N = Math.ceil(this.tete.length / C);
      for (let b = Math.max(0, cy - 1); b <= Math.min(N - 1, cy + 1); b++) for (let a = Math.max(0, cx - 1); a <= Math.min(C - 1, cx + 1); a++) for (let j = this.tete[b * C + a]; j >= 0; j = this.suite[j]) {
        if (j === i) continue;
        const ex = x[i] - x[j], ey = y[i] - y[j], q = ex * ex + ey * ey;
        if (q > 1 || q < 1e-8) continue;
        const r = Math.sqrt(q), devant = (-ex * d.x - ey * d.y) / r, f = (2.1 * Math.exp(-(r - rayon[i] - rayon[j]) / 0.17) * (0.35 + 0.65 * Math.max(0, devant))) / r;
        // Pour dépasser, on glisse de côté.
        ax += f * ex + (devant > 0.5 ? f * 0.35 * -ey : 0); ay += f * ey + (devant > 0.5 ? f * 0.35 * ex : 0);
      }
      const m = Math.hypot(ax, ay), k = m > 9 ? 9 / m : 1;
      vx[i] += ax * k * dt; vy[i] += ay * k * dt;
      const s = Math.hypot(vx[i], vy[i]), M = this.allure[i] * 1.25;
      if (s > M) { vx[i] *= M / s; vy[i] *= M / s; }
      px[i] = x[i]; py[i] = y[i];
      x[i] += vx[i] * dt; y[i] += vy[i] * dt;
    }
    // Corps et murs : on écarte jusqu'à ce que plus rien ne se chevauche.
    for (let tour = 0; tour < 3; tour++) {
      const D = this.ranger(), N = Math.ceil(this.tete.length / D);
      for (let c = 0; c < this.tete.length; c++) for (let i = this.tete[c]; i >= 0; i = this.suite[i]) {
        const cx = c % D, cy = (c / D) | 0;
        for (let b = cy; b <= Math.min(N - 1, cy + 1); b++) for (let a = Math.max(0, cx - 1); a <= Math.min(D - 1, cx + 1); a++) {
          const k = b * D + a;
          if (k < c) continue;
          for (let j = k === c ? this.suite[i] : this.tete[k]; j >= 0; j = this.suite[j]) {
            const ex = x[i] - x[j], ey = y[i] - y[j], R = rayon[i] + rayon[j], q = ex * ex + ey * ey;
            if (q >= R * R || q < 1e-9) continue;
            const r = Math.sqrt(q), e = (0.42 * (R - r)) / r;
            x[i] += ex * e; y[i] += ey * e; x[j] -= ex * e; y[j] -= ey * e;
          }
        }
      }
      for (let i = 0; i < this.n; i++) for (const s of plan.segments) {
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1, q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((x[i] - s.x1) * dx + (y[i] - s.y1) * dy) / q)) : 0, ex = x[i] - s.x1 - t * dx, ey = y[i] - s.y1 - t * dy, R = rayon[i] * 0.92 + s.e / 2, m = ex * ex + ey * ey;
        if (m >= R * R) continue;
        const r = Math.sqrt(m) || 1e-4;
        x[i] += (ex / r) * (R - r); y[i] += (ey / r) * (R - r);
      }
    }
    for (let i = this.n - 1; i >= 0; i--) {
      let ux = (x[i] - px[i]) / dt, uy = (y[i] - py[i]) / dt;
      const m = Math.hypot(ux, uy);
      if (m > 2.6) { ux *= 2.6 / m; uy *= 2.6 / m; }
      vx[i] += (ux - vx[i]) * 0.6; vy[i] += (uy - vy[i]) * 0.6;
      const v = Math.hypot(vx[i], vy[i]);
      this.phase[i] += (1.6 + v * 3.4) * dt * Math.min(1, v * 2.2);
      this.ampl[i] += (Math.min(1, v / 1.1) - this.ampl[i]) * Math.min(1, dt * 7);
      // Le corps se tourne sans à-coups ; bloqué, on regarde autour de soi.
      let but = this.cap[i];
      if (v > 0.25) but = Math.atan2(vy[i], vx[i]); else if (this.sans[i]) but += Math.sin(this.temps * 0.9 + this.phase[i] * 9) * 0.9; else if (plan.direction(x[i], y[i], d)) but = Math.atan2(d.y, d.x);
      let e = but - this.cap[i];
      e -= Math.round(e / 6.28319) * 6.28319;
      this.cap[i] += Math.max(-3.4, Math.min(3.4, e * 5)) * dt;
      const u = plan.debout ? y[i] : x[i];
      if (u > plan.U + 1.1) { this.sorties.push(this.temps); this.oter(i); } else if (!Number.isFinite(x[i] + y[i])) this.oter(i);
    }
  }

  /** La personne sous un point. */
  proche(X: number, Y: number, r: number) { let m = -1, q = r * r; for (let i = 0; i < this.n; i++) { const e = (this.x[i] - X) ** 2 + (this.y[i] - Y) ** 2; if (e < q) { q = e; m = i; } } return m; }
}
