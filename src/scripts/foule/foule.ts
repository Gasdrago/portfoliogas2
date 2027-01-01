/**
 * La foule : un plan à soi. On trace des murs, on pousse les portes, et chacun cherche son chemin.
 */
import { EPAIS, Plan, distance, type Cloison, type Mur, type Porte } from './plan';
import { Gens } from './gens';
import { Vue, type Marque } from './vue';
import { Son } from './son';

const JAUNE: [number, number, number] = [1, 0.84, 0.33];
const CREME: [number, number, number] = [1, 0.97, 0.92];
const ROUGE: [number, number, number] = [0.43, 0.1, 0.12];
const MURS_MAX = 24;
const MIN_PORTE = 0.9;

export interface Battant { p: Porte; u: number; c?: Cloison; genre: 'entree' | 'sortie' | 'porte' }
export type Prise =
  | { t: 'porte' | 'jambage'; b: Battant; cote: number }
  | { t: 'cloison'; c: Cloison; v: number }
  | { t: 'mur' | 'bout'; m: Mur; cote: number }
  | { t: 'croix'; m: Mur }
  | { t: 'sol' };

interface Doigt { id: number; p: Prise; x: number; y: number; x0: number; y0: number; bouge: boolean; neuf?: Mur; d?: number }

export class Foule {
  plan: Plan;
  gens: Gens;
  vue: Vue;
  son = new Son();
  marges = { haut: 70, bas: 100, cote: 24 };
  affluence = 0.5;
  enPause = false;
  /** Personne suivie, et son chemin. */
  suivi = -1;
  private chemin: [number, number][] = [];
  private depart = 0;
  private relire = 0;
  private choisi: Mur | null = null;
  private survol: Prise | null = null;
  private doigts = new Map<number, Doigt>();
  private partants: Mur[] = [];
  private sale = false;
  private compte = 0;
  private montre = -1;
  private trame = 0;
  private avant = 0;
  private reste = 0;
  private lent = 0;
  private temps = 0;
  resolution = 1;
  quandGeste: (quoi: 'mur' | 'porte' | 'personne') => void = () => {};
  quandPlan: () => void = () => {};
  /** Exposé pour l'entrée du Lab et les images fixes. */
  nombre = 0;

  constructor(readonly canvas: HTMLCanvasElement, readonly calme = false, private police = 'sans-serif') {
    this.vue = new Vue(canvas);
    this.plan = this.tailler();
    this.gens = new Gens(this.plan);
    this.demander();
    canvas.addEventListener('pointerdown', this.bas);
    canvas.addEventListener('pointermove', this.va);
    canvas.addEventListener('pointerup', this.haut);
    canvas.addEventListener('pointercancel', this.haut);
    canvas.addEventListener('pointerleave', () => { if (!this.doigts.size) this.survol = null; });
    document.addEventListener('visibilitychange', this.cacher);
  }

  /* ——— Le cadre ——— */

  private tailler() {
    const r = this.canvas.getBoundingClientRect(), { haut, bas, cote } = this.marges;
    const w = Math.max(120, r.width - 2 * cote), h = Math.max(120, r.height - haut - bas), debout = h > w * 0.95;
    // Une personne garde à peu près la même taille, du téléphone au grand écran.
    const e = debout ? Math.max(w / 30, Math.min(w / 14, 30)) : Math.max(w / 46, Math.min(w / 34, h / 23));
    return new Plan(w / e, h / e, debout);
  }

  /** Nouvelle fenêtre : même plan s'il tient encore, sinon un plan neuf. */
  cadrer() {
    const p = this.tailler();
    if (Math.abs(p.L - this.plan.L) > 0.4 || Math.abs(p.H - this.plan.H) > 0.4 || p.debout !== this.plan.debout) this.installer(p);
    else this.ajuster();
  }

  private installer(p: Plan) {
    this.plan = p; this.gens.changer(p); this.demander(); this.lacherTout();
    this.choisi = null; this.partants = []; this.survol = null; this.suivre(-1);
    this.ajuster();
    this.remplir();
    this.quandPlan();
  }

  /** Le plan d'origine ; les gens, eux, restent. */
  recommencer() {
    const p = new Plan(this.plan.L, this.plan.H, this.plan.debout);
    this.plan = p; this.gens.garder(p); this.lacherTout(); this.choisi = null; this.partants = []; this.survol = null;
    if (this.suivi >= 0) this.relire = 0;
    this.ajuster(); this.son.poser(0); this.quandPlan();
  }

  private ajuster() {
    const r = this.canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2) * this.resolution, e = ((r.width - 2 * this.marges.cote) / this.plan.L) * d;
    this.vue.taille(Math.round(r.width * d), Math.round(r.height * d));
    this.vue.cadre = { x: Math.round(this.marges.cote * d), y: Math.round(this.marges.haut * d), e };
    // Le nombre occupe la dernière salle.
    const { U, V, debout } = this.plan, c = this.plan.cloisons[1]?.u ?? U * 0.6, l = U - c - 1.6, k = 1024 / 620;
    let w = debout ? V - 1.4 : l, h = w / k;
    const H = debout ? l : V - 2;
    if (h > H) { h = H; w = h * k; }
    this.vue.affiche = debout ? [V - w - 0.7, c + 0.8 + (l - h) / 2, w, h] : [c + 0.9 + (l - w) / 2, V - h - 1.1, w, h];
  }

  private demander() { this.gens.demande = (this.plan.debout ? 0.36 : 0.345) * this.plan.V * (0.3 + 1.4 * this.affluence); }
  regler(a: number) { this.affluence = a; this.demander(); }

  /** Fait vivre le plan quelques instants avant de le montrer. */
  remplir(s = this.plan.U / 1.25 + 24) {
    for (let t = 0; t < s; t += 1 / 24) this.gens.pas(1 / 24);
    this.nombre = this.gens.debit();
    this.montre = -1;
  }

  /* ——— Ce qu'on attrape ——— */

  private versPlan(e: { clientX: number; clientY: number }): [number, number] {
    const r = this.canvas.getBoundingClientRect(), k = this.plan.L / (r.width - 2 * this.marges.cote);
    return [(e.clientX - r.left - this.marges.cote) * k, (e.clientY - r.top - this.marges.haut) * k];
  }
  /** Mètres par pixel d'écran. */
  get metre() { return this.plan.L / (this.canvas.getBoundingClientRect().width - 2 * this.marges.cote); }
  versEcran(x: number, y: number): [number, number] { const k = 1 / this.metre; return [this.marges.cote + x * k, this.marges.haut + y * k]; }

  battants(): Battant[] {
    const p = this.plan;
    return [...p.cloisons.flatMap((c) => c.portes.map((q): Battant => ({ p: q, u: c.u, c, genre: 'porte' }))), ...p.entrees.map((q): Battant => ({ p: q, u: 0, genre: 'entree' })), { p: p.sortie, u: p.U, genre: 'sortie' }];
  }

  trouver(x: number, y: number, doigt: boolean): Prise {
    const p = this.plan, m = this.metre, tol = (doigt ? 20 : 9) * m, fin = (doigt ? 17 : 11) * m, [u, v] = p.debout ? [y, x] : [x, y];
    if (this.choisi || this.survol?.t === 'mur' || this.survol?.t === 'bout' || this.survol?.t === 'croix') {
      const c = this.choisi ?? (this.survol as { m: Mur }).m, [a, b] = this.croix(c);
      if (p.murs.includes(c) && Math.hypot(x - a, y - b) < Math.max(0.55, (doigt ? 22 : 13) * m)) return { t: 'croix', m: c };
    }
    for (const b of this.battants()) {
      if (Math.abs(u - b.u) > Math.max(tol, 0.3)) continue;
      for (const s of [-1, 1]) if (Math.abs(v - (b.p.c + (s * b.p.l) / 2)) < Math.min(fin, b.p.l * 0.32 + 0.2)) return { t: 'jambage', b, cote: s };
      if (Math.abs(v - b.p.c) < b.p.l / 2) return { t: 'porte', b, cote: 0 };
    }
    for (const q of p.murs) { if (Math.hypot(x - q.x1, y - q.y1) < fin + 0.1) return { t: 'bout', m: q, cote: 1 }; if (Math.hypot(x - q.x2, y - q.y2) < fin + 0.1) return { t: 'bout', m: q, cote: 2 }; }
    for (const q of p.murs) if (distance({ ...q, e: EPAIS }, x, y) < tol * 0.7) return { t: 'mur', m: q, cote: 0 };
    for (const c of p.cloisons) if (Math.abs(u - c.u) < Math.max(tol * 0.8, 0.3)) return { t: 'cloison', c, v };
    return { t: 'sol' };
  }

  private croix(m: Mur): [number, number] { return [(m.x1 + m.x2) / 2, (m.y1 + m.y2) / 2]; }

  /* ——— Les gestes ——— */

  private bas = (e: PointerEvent) => {
    if (e.button > 0) return;
    const [x, y] = this.versPlan(e), { L, H } = this.plan;
    if (x < -0.6 || y < -0.6 || x > L + 0.6 || y > H + 0.6) return;
    e.preventDefault();
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* doigt déjà parti */ }
    const p = this.trouver(x, y, e.pointerType !== 'mouse');
    const d = p.t === 'porte' ? p.b.p.c - (this.plan.debout ? x : y) : p.t === 'cloison' ? p.c.u - (this.plan.debout ? y : x) : 0;
    this.doigts.set(e.pointerId, { id: e.pointerId, p, x, y, x0: x, y0: y, bouge: false, d });
    if (p.t !== 'sol') this.survol = p;
    this.curseur(p, true);
  };

  private va = (e: PointerEvent) => {
    const [x, y] = this.versPlan(e), d = this.doigts.get(e.pointerId);
    if (!d) { if (e.pointerType === 'mouse') { this.survol = this.trouver(x, y, false); this.curseur(this.survol, false); } return; }
    if (!d.bouge && Math.hypot(x - d.x0, y - d.y0) < (e.pointerType === 'mouse' ? 4 : 9) * this.metre) return;
    d.bouge = true;
    this.tirer(d, x, y);
    d.x = x; d.y = y;
  };

  /** Applique un déplacement ; le plan se refait à l'image suivante. */
  tirer(d: Pick<Doigt, 'p' | 'x' | 'y' | 'x0' | 'y0' | 'neuf' | 'd'>, x: number, y: number) {
    const P = this.plan, v = P.debout ? x : y, u = P.debout ? y : x, p = d.p, cx = Math.max(0, Math.min(P.L, x)), cy = Math.max(0, Math.min(P.H, y));
    if (p.t === 'porte') { this.glisser(p.b, v + (d.d ?? 0)); this.quandGeste('porte'); }
    else if (p.t === 'jambage') { this.elargir(p.b, p.cote, v); this.quandGeste('porte'); }
    else if (p.t === 'cloison') {
      const i = P.cloisons.indexOf(p.c);
      p.c.u = Math.max(i ? P.cloisons[i - 1].u + 2 : 2, Math.min(i < P.cloisons.length - 1 ? P.cloisons[i + 1].u - 2 : P.U - 2, u + (d.d ?? 0)));
      this.ajuster(); this.quandGeste('porte');
    } else if (p.t === 'mur' || p.t === 'croix') {
      const m = p.m, a = Math.max(-Math.min(m.x1, m.x2), Math.min(P.L - Math.max(m.x1, m.x2), x - d.x)), b = Math.max(-Math.min(m.y1, m.y2), Math.min(P.H - Math.max(m.y1, m.y2), y - d.y));
      m.x1 += a; m.x2 += a; m.y1 += b; m.y2 += b;
    } else if (p.t === 'bout') {
      if (p.cote === 1) [p.m.x1, p.m.y1] = this.droit(p.m.x2, p.m.y2, cx, cy); else [p.m.x2, p.m.y2] = this.droit(p.m.x1, p.m.y1, cx, cy);
    } else if (p.t === 'sol') {
      if (!d.neuf) {
        if (P.murs.length >= MURS_MAX) return;
        const a = Math.max(0, Math.min(P.L, d.x0)), b = Math.max(0, Math.min(P.H, d.y0));
        d.neuf = { x1: a, y1: b, x2: cx, y2: cy, age: this.temps, part: 1 };
        P.murs.push(d.neuf);
      }
      [d.neuf.x2, d.neuf.y2] = this.droit(d.neuf.x1, d.neuf.y1, cx, cy);
      this.quandGeste('mur');
    }
    this.sale = true;
  }

  /** Un trait presque droit devient droit. */
  private droit(a: number, b: number, x: number, y: number): [number, number] { const k = Math.abs(x - a), h = Math.abs(y - b); return k < h * 0.07 ? [a, y] : h < k * 0.07 ? [x, b] : [x, y]; }

  glisser(b: Battant, c: number) {
    const V = this.plan.V, autres = (b.c?.portes ?? (b.genre === 'entree' ? this.plan.entrees : [])).filter((q) => q !== b.p);
    let g = b.p.l / 2 + 0.2, d = V - b.p.l / 2 - 0.2;
    for (const q of autres) { const e = (q.l + b.p.l) / 2 + 0.4; if (q.c < b.p.c) g = Math.max(g, q.c + e); else d = Math.min(d, q.c - e); }
    b.p.c = Math.max(g, Math.min(d, c));
    this.sale = true;
  }

  elargir(b: Battant, cote: number, v: number) {
    const fixe = b.p.c - (cote * b.p.l) / 2, V = this.plan.V, autres = (b.c?.portes ?? (b.genre === 'entree' ? this.plan.entrees : [])).filter((q) => q !== b.p);
    let l = (v - fixe) * cote;
    l = Math.max(MIN_PORTE, Math.min(l, 9, cote > 0 ? V - 0.2 - fixe : fixe - 0.2));
    for (const q of autres) { const e = cote > 0 ? q.c - q.l / 2 - fixe - 0.4 : fixe - q.c - q.l / 2 - 0.4; if (e > 0) l = Math.min(l, Math.max(MIN_PORTE, e)); }
    b.p.l = l; b.p.c = fixe + (cote * l) / 2;
    this.sale = true;
  }

  /** Perce une porte dans une cloison, si la place y est. */
  percer(c: Cloison, v: number) {
    const V = this.plan.V, l = Math.min(2.2, V * 0.14);
    if (v < l / 2 + 0.3 || v > V - l / 2 - 0.3 || c.portes.some((q) => Math.abs(q.c - v) < (q.l + l) / 2 + 0.3)) return false;
    c.portes.push({ c: v, l }); this.sale = true; this.quandGeste('porte'); this.quandPlan();
    return true;
  }

  abattre(m: Mur) { const i = this.plan.murs.indexOf(m); if (i < 0) return; this.plan.murs.splice(i, 1); this.partants.push(m); if (this.choisi === m) this.choisi = null; this.survol = null; this.sale = true; this.quandPlan(); }

  private haut = (e: PointerEvent) => {
    const d = this.doigts.get(e.pointerId);
    if (!d) return;
    this.doigts.delete(e.pointerId);
    const cote = (d.x / this.plan.L) * 2 - 1;
    if (d.bouge) {
      if (d.neuf && Math.hypot(d.neuf.x2 - d.neuf.x1, d.neuf.y2 - d.neuf.y1) < 0.7) this.abattre(d.neuf);
      this.son.poser(cote); this.quandPlan();
      this.choisi = null;
    } else if (e.type === 'pointerup') {
      const p = d.p, qui = this.gens.proche(d.x, d.y, Math.max(0.5, (e.pointerType === 'mouse' ? 12 : 24) * this.metre));
      if (p.t === 'croix') { this.abattre(p.m); this.son.poser(cote); }
      else if (p.t === 'mur' || p.t === 'bout') this.choisi = this.choisi === p.m ? null : p.m;
      else if (p.t === 'cloison' && this.percer(p.c, p.v)) this.son.poser(cote);
      else { this.choisi = null; this.suivre(qui); if (qui >= 0) this.quandGeste('personne'); }
    }
    if (e.pointerType !== 'mouse') this.survol = null; else { const [x, y] = this.versPlan(e); this.survol = this.trouver(x, y, false); }
    this.curseur(this.survol, false);
  };
  private lacherTout() { this.doigts.clear(); }

  private curseur(p: Prise | null, tenu: boolean) {
    const debout = this.plan.debout;
    this.canvas.style.cursor = !p || p.t === 'sol' ? 'crosshair' : p.t === 'croix' ? 'pointer' : p.t === 'cloison' ? (debout ? 'ns-resize' : 'ew-resize') : p.t === 'jambage' ? (debout ? 'ew-resize' : 'ns-resize') : tenu ? 'grabbing' : 'grab';
  }

  /* ——— Suivre quelqu'un ——— */

  suivre(i: number) {
    const g = this.gens;
    this.suivi = i >= 0 ? g.cle[i] : -1; this.chemin = []; this.vue.voile = 0;
    if (i < 0) return;
    const r = this.plan.explorer(g.x[i], g.y[i]);
    this.vue.explorer(this.plan, r.visites);
    this.chemin = r.chemin; this.depart = this.temps; this.relire = this.temps + 2.2;
  }

  /* ——— L'image ——— */

  image(dt: number) {
    const { plan, gens } = this;
    this.temps += dt;
    if (this.sale) { this.sale = false; plan.refaire(); this.relire = Math.min(this.relire, this.temps + 0.12); }
    if (!this.enPause) {
      this.reste = Math.min(this.reste + dt, 0.07);
      while (this.reste >= 1 / 60) { this.reste -= 1 / 60; this.marcher(1 / 60); }
    }
    // Le compteur glisse vers la mesure.
    this.nombre += (gens.debit() - this.nombre) * (1 - Math.exp(-dt * 2));
    this.compte -= dt;
    if (this.montre < 0 || this.compte < 0) { this.compte = 0.5; const n = Math.round(this.nombre); if (n !== this.montre) { this.montre = n; this.vue.ecrire(String(n), 'personnes par minute', this.police); } }

    let qui = -1;
    if (this.suivi >= 0) { for (let i = 0; i < gens.n; i++) if (gens.cle[i] === this.suivi) qui = i; if (qui < 0) this.suivre(-1); }
    const age = this.temps - this.depart;
    this.vue.vague = this.calme ? 2 : age / 1.1; this.vue.voile = qui < 0 ? 0 : this.calme ? 0 : Math.max(0, 1 - Math.max(0, age - 1.5) / 0.9);
    if (qui >= 0 && this.temps > this.relire) { this.relire = this.temps + 0.3; this.chemin = plan.explorer(gens.x[qui], gens.y[qui]).chemin; }

    this.partants = this.partants.filter((m) => (m.part -= dt * 5) > 0);
    for (const m of plan.murs) m.part = Math.min(1, m.part + dt * 5);
    const vif = (m: unknown) => (m && (this.choisi === m || (this.survol && 'm' in this.survol && this.survol.m === m) || [...this.doigts.values()].some((d) => d.neuf === m)) ? 1 : 0);
    const sol: Marque[] = [], sur: Marque[] = [], n = plan.segments.length - plan.murs.length;
    const murs = [
      ...plan.segments.slice(0, n).map((s) => ({ ...s, vif: 0, part: 1 })),
      ...plan.murs.map((m) => ({ x1: m.x1, y1: m.y1, x2: m.x2, y2: m.y2, e: EPAIS, vif: vif(m), part: m.part })),
      ...this.partants.map((m) => ({ x1: m.x1, y1: m.y1, x2: m.x2, y2: m.y2, e: EPAIS, vif: 1, part: m.part })),
    ];
    this.signes(sol, sur);
    if (qui >= 0) { const u = plan.debout ? gens.y[qui] : gens.x[qui]; if (u > 0 && u < plan.U) this.tracer(sol, sur, qui, age); }
    this.vue.dessiner(plan, gens, murs, sur, sol, qui);
  }

  private marcher(dt: number) {
    const g = this.gens, actif = this.son.actif, n = g.n, avant = actif ? Float32Array.from(g.phase.subarray(0, n)) : null;
    g.pas(dt);
    if (avant) for (let i = 0; i < Math.min(n, g.n); i++) if (g.ampl[i] > 0.4 && Math.floor(g.phase[i] / Math.PI + 0.5) !== Math.floor(avant[i] / Math.PI + 0.5)) this.son.talon((g.x[i] / this.plan.L) * 1.7 - 0.85, g.cle[i]);
  }

  /** Portes et poignées. */
  private signes(sol: Marque[], sur: Marque[]) {
    const { plan } = this, s = this.survol, pris = s && (s.t === 'porte' || s.t === 'jambage') ? s.b.p : null;
    for (const b of this.battants()) {
      const vif = b.p === pris, a = plan.xy(b.u, b.p.c - b.p.l / 2), c = plan.xy(b.u, b.p.c + b.p.l / 2);
      // Les portes des bords dépassent un peu dans le plan pour rester visibles.
      sol.push({ x1: a[0], y1: a[1], x2: c[0], y2: c[1], r: vif ? 0.17 : 0.07, c: JAUNE, a: vif ? 1 : 0.75 });
      for (const q of [a, c]) sur.push({ x1: q[0], y1: q[1], x2: q[0], y2: q[1], r: vif ? 0.42 : 0.29, c: JAUNE });
    }
    if (s?.t === 'cloison' && !this.doigts.size) {
      const l = Math.min(2.2, plan.V * 0.14), q = s.c.portes.every((p) => Math.abs(p.c - s.v) >= (p.l + l) / 2 + 0.3);
      if (q) { const a = plan.xy(s.c.u, s.v - l / 2), c = plan.xy(s.c.u, s.v + l / 2); sur.push({ x1: a[0], y1: a[1], x2: c[0], y2: c[1], r: 0.12, c: JAUNE }); }
    }
    const m = this.choisi ?? (s && 'm' in s && !this.doigts.size ? s.m : null);
    if (m && plan.murs.includes(m)) {
      for (const [x, y] of [[m.x1, m.y1], [m.x2, m.y2]]) sur.push({ x1: x, y1: y, x2: x, y2: y, r: 0.3, c: JAUNE });
      const [x, y] = this.croix(m), r = Math.max(0.5, 11 * this.metre), k = r * 0.36, c = s?.t === 'croix' ? CREME : JAUNE;
      sur.push({ x1: x, y1: y, x2: x, y2: y, r, c: ROUGE }, { x1: x - k, y1: y - k, x2: x + k, y2: y + k, r: r * 0.1, c }, { x1: x - k, y1: y + k, x2: x + k, y2: y - k, r: r * 0.1, c });
    }
  }

  /** Le chemin trouvé, puis l'anneau autour de la personne. */
  private tracer(sol: Marque[], sur: Marque[], i: number, age: number) {
    const c = this.chemin, g = this.gens, part = this.calme ? 1 : Math.max(0, Math.min(1, (age - 0.95) / 0.7)), n = Math.floor((c.length - 1) * part);
    for (let k = 1; k <= n; k++) sol.push({ x1: c[k - 1][0], y1: c[k - 1][1], x2: c[k][0], y2: c[k][1], r: 0.11, c: JAUNE });
    const r = 0.62 + (this.calme ? 0 : 0.5 * Math.exp(-age * 5));
    sur.push({ x1: g.x[i], y1: g.y[i], x2: g.x[i], y2: g.y[i], r, creux: 0.11, c: JAUNE });
  }

  async photo(): Promise<Blob | null> {
    const { width, height } = this.canvas, c = { ...this.vue.cadre }, k = 2400 / Math.max(width, height);
    this.vue.taille(Math.round(width * k), Math.round(height * k));
    this.vue.cadre = { x: Math.round(c.x * k), y: Math.round(c.y * k), e: c.e * k };
    this.image(0);
    const f = document.createElement('canvas'), x = f.getContext('2d')!;
    f.width = this.canvas.width; f.height = this.canvas.height;
    x.fillStyle = getComputedStyle(document.body).backgroundColor; x.fillRect(0, 0, f.width, f.height); x.drawImage(this.canvas, 0, 0);
    this.vue.taille(width, height); this.vue.cadre = c;
    this.image(0);
    return new Promise((ok) => f.toBlob(ok, 'image/png'));
  }

  /* ——— La vie ——— */

  private cacher = () => { this.avant = 0; this.son.dormir(document.hidden); };

  private ralentir(ms: number) {
    // Trop lent : on dessine moins de points, jamais moins de monde.
    this.lent = ms > 24 ? this.lent + 1 : Math.max(0, this.lent - 0.5);
    if (this.lent > 40 && this.resolution > 0.55) { this.lent = 0; this.resolution = Math.max(0.5, this.resolution * 0.82); this.ajuster(); }
  }

  jouer() {
    if (this.trame) return;
    this.avant = 0;
    const b = (t: number) => {
      this.trame = requestAnimationFrame(b);
      const ms = this.avant ? t - this.avant : 16;
      this.avant = t;
      if (ms < 120) this.ralentir(ms);
      this.image(Math.min(0.05, ms / 1000));
    };
    this.trame = requestAnimationFrame(b);
  }
  arreter() { cancelAnimationFrame(this.trame); this.trame = 0; }

  detruire() {
    this.arreter();
    document.removeEventListener('visibilitychange', this.cacher);
    this.son.couper();
  }
}
