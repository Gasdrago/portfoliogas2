/**
 * Le doute : à gauche une feuille, à droite ce que le réseau croit. Chaque chiffre prend la place qu'il mérite.
 */
import { COTE, Reseau } from './reseau';
import { GOMME, PLUME, couvrir, encrer, poser, type Trait } from './encre';
import { chiffre } from './chiffres';
import { chercher, type Trouvaille } from './recherche';
import { MODELES } from './modeles';
import { Son } from './son';
import Chercheur from './chercheur?worker&inline';

export const PAPIER = [244, 236, 220], NOIR = [22, 20, 24], BLEU = [0, 84, 216], ROUGE = [240, 50, 66];
const css = (c: number[]) => `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0})`;
const mixer = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
const doux = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export interface Cadre { feuille: { x: number; y: number; c: number }; bande: { x: number; y: number; l: number; h: number } }

export class Doute {
  r = new Reseau();
  son = new Son();
  traits: Trait[] = [];
  gomme = false;
  cadre: Cadre = { feuille: { x: 0, y: 0, c: 300 }, bande: { x: 300, y: 0, l: 300, h: 300 } };
  /** Ce que le réseau croit, et ce qu'on en montre : la bande suit avec un peu d'élan. */
  q = new Float32Array(10).fill(0.1);
  vu = new Float32Array(10).fill(0.1);
  private elan = new Float32Array(10);
  /** Les deux chiffres en balance. Chacun garde sa couleur tant qu'il reste dans les deux premiers. */
  bleu = 3;
  rouge = 9;
  private teinte = Array.from({ length: 10 }, () => [0, 0]);
  private x = new Float32Array(COTE * COTE);
  private penche = new Float32Array(COTE * COTE);
  private points = new Float32Array(COTE * COTE);
  private c: CanvasRenderingContext2D;
  private d = 1;
  private trame = 0;
  private avant = 0;
  private calme: boolean;
  private plume: { id: number; t: Trait; x: number; y: number } | null = null;
  private vitesse = 0;
  private vie = 0;
  private sale = true;
  private repos = 0;
  enScene = false;
  private fil: Worker | null = null;
  private numero = 0;
  private attend = new Map<number, (t: Trouvaille) => void>();
  cherche = false;
  quandGeste: () => void = () => {};
  quandChange: () => void = () => {};

  constructor(readonly canvas: HTMLCanvasElement, calme = false) {
    this.calme = calme;
    this.c = canvas.getContext('2d')!;
    canvas.addEventListener('pointerdown', this.bas);
    canvas.addEventListener('pointermove', this.va);
    canvas.addEventListener('pointerup', this.haut);
    canvas.addEventListener('pointercancel', this.haut);
    document.addEventListener('visibilitychange', this.cacher);
    try {
      this.fil = new Chercheur();
      this.fil.onmessage = (e: MessageEvent<{ n: number; t: Trouvaille }>) => { this.attend.get(e.data.n)?.(e.data.t); this.attend.delete(e.data.n); };
      this.fil.onerror = () => { this.fil = null; };
    } catch { this.fil = null; }
    this.penser();
  }

  cadrer(c: Cadre) {
    this.cadre = c;
    const r = this.canvas.getBoundingClientRect();
    this.d = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(r.width * this.d); this.canvas.height = Math.round(r.height * this.d);
    this.sale = true;
  }

  /* ——— Dessiner ——— */

  private versFeuille(e: { clientX: number; clientY: number }): [number, number] { const r = this.canvas.getBoundingClientRect(), f = this.cadre.feuille; return [((e.clientX - r.left - f.x) / f.c) * COTE, ((e.clientY - r.top - f.y) / f.c) * COTE]; }

  private bas = (e: PointerEvent) => {
    if (e.button > 0 || this.plume) return;
    const [x, y] = this.versFeuille(e), m = 2.5;
    if (x < -m || y < -m || x > COTE + m || y > COTE + m) return;
    e.preventDefault();
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* doigt déjà parti */ }
    if (this.enScene) { this.arreterScene(); this.traits = []; }
    this.poserTout();
    const t: Trait = { p: [x, y], gomme: this.gomme || undefined };
    this.traits.push(t);
    this.plume = { id: e.pointerId, t, x, y };
    this.penser();
    this.quandGeste(); this.quandChange();
  };

  private va = (e: PointerEvent) => {
    const P = this.plume;
    if (!P || P.id !== e.pointerId) return;
    const suite = e.getCoalescedEvents?.() ?? [];
    for (const f of suite.length ? suite : [e]) {
      const [x, y] = this.versFeuille(f);
      // La main tremble ; la plume, un peu moins.
      P.x += (x - P.x) * 0.62; P.y += (y - P.y) * 0.62;
      const n = P.t.p.length, l = Math.hypot(P.x - P.t.p[n - 2], P.y - P.t.p[n - 1]);
      if (l < 0.35) continue;
      P.t.p.push(P.x, P.y); this.vitesse += l;
      poser(this.x, couvrir([P.t.p[n - 2], P.t.p[n - 1], P.x, P.y], P.t.gomme ? GOMME : PLUME), P.t.gomme);
    }
    this.penser(false);
  };

  private haut = (e: PointerEvent) => { if (this.plume?.id !== e.pointerId) return; this.plume = null; this.penser(); this.quandChange(); };

  /** Le trait de la machine devient un trait comme un autre. */
  private poserTout() { for (const t of this.traits) { t.vers = undefined; t.part = undefined; } }

  effacer() { this.arreterScene(); this.traits = []; this.penser(); this.quandChange(); }
  annuler() { this.arreterScene(); this.traits.pop(); this.penser(); this.quandChange(); }

  /* ——— Penser ——— */

  penser(tout = true) {
    if (tout) encrer(this.traits, this.x);
    // Devant une feuille vide, il n'a pas d'avis.
    if (this.traits.some((t) => !t.gomme && (t.part ?? 1) > 0)) this.q.set(this.r.penser(this.x)); else { this.r.penser(this.x); this.q.fill(0.1); }
    const o = [...this.q.keys()].sort((a, b) => this.q[b] - this.q[a]), [a, b] = o;
    // Une couleur ne change de chiffre que si son chiffre quitte la balance.
    if (this.bleu !== a && this.bleu !== b) this.bleu = this.rouge === a ? b : a;
    if (this.rouge !== a && this.rouge !== b) this.rouge = this.bleu === a ? b : a;
    if (this.bleu === this.rouge) this.rouge = this.bleu === a ? b : a;
    this.etaler(this.r.pencher(this.rouge, this.bleu));
    this.sale = true; this.repos = 0;
  }

  /** L'effet d'un coup de plume posé là : la pente, additionnée sur toute la largeur du stylo, là où le papier est encore blanc. */
  private etaler(g: Float32Array) {
    const R = 2, o = this.penche;
    for (let y = 0; y < COTE; y++) for (let x = 0; x < COTE; x++) {
      let s = 0;
      for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= COTE || v >= COTE) continue; const i = v * COTE + u; s += g[i] * (1 - this.x[i]) * Math.max(0, Math.min(1, PLUME / 2 + 0.5 - Math.hypot(a, b))); }
      o[y * COTE + x] = s;
    }
  }

  private demander(): Promise<Trouvaille> {
    const x = Float32Array.from(this.x);
    return new Promise((ok) => {
      if (!this.fil) { setTimeout(() => ok(chercher(this.r, x)), 30); return; }
      const n = ++this.numero;
      this.attend.set(n, ok);
      this.fil.postMessage({ n, x });
    });
  }

  /** Cherche le plus petit trait qui suffit, puis le trace sous les yeux du visiteur. */
  async convaincre(): Promise<boolean | null> {
    if (this.cherche) return null;
    this.cherche = true;
    this.poserTout();
    const avant = this.traits.length, s = this.jeton, t = await this.demander();
    this.cherche = false;
    if (s !== this.jeton || this.traits.length !== avant || this.plume) return null;
    const n: Trait = { p: t.p, gomme: t.gomme || undefined, vers: t.vers, part: 0 };
    this.traits.push(n);
    await this.tracer([n], 620);
    this.quandChange();
    return t.suffit;
  }

  /** Trace des traits déjà connus, à la vitesse d'une main. */
  private tracer(T: Trait[], ms: number): Promise<void> {
    const s = this.jeton, L = T.map((t) => t.p.length), tot = L.reduce((a, b) => a + b, 0);
    if (this.calme) { T.forEach((t) => { t.part = 1; }); this.penser(); return Promise.resolve(); }
    return new Promise((ok) => {
      let u = 0;
      this.lacher = ok;
      this.animer = (dt) => {
        if (s !== this.jeton || !this.traits.includes(T[0])) { this.animer = null; ok(); return; }
        u = Math.min(1, u + (dt * 1000) / ms);
        // Départ et arrivée posés.
        let r = (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2) * tot;
        T.forEach((t, i) => { const k = Math.max(0, Math.min(1, r / L[i])); t.part = k; r -= L[i]; });
        this.vitesse += dt * 26;
        this.penser();
        if (u >= 1) { this.animer = null; ok(); }
      };
    });
  }
  private animer: ((dt: number) => void) | null = null;

  /** Écrit un vrai chiffre manuscrit : touches 0 à 9, et démonstration. */
  ecrire(k: number): Promise<void> {
    this.arreterScene();
    return this.copier(MODELES[k]);
  }
  private copier(m: number[][]) {
    this.traits = m.map((p) => ({ p: p.map((v) => v / 4), part: 0 }));
    return this.tracer(this.traits, 420 + 30 * m.reduce((a, p) => a + p.length / 2, 0));
  }

  /* ——— La démonstration ——— */

  arreterScene() { this.enScene = false; this.jeton++; this.animer = null; this.cherche = false; this.lacher?.(); this.lacher = null; }
  private lacher: (() => void) | null = null;
  private jeton = 0;

  /** Tant que personne ne dessine : un chiffre hésitant, le trait qui le fait basculer, et ainsi de suite. */
  async jouerScene(liste = MODELES.slice(10)) {
    const j = ++this.jeton;
    this.enScene = true;
    const dors = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), fini = () => j !== this.jeton;
    for (let i = 0; !fini(); i++) {
      await this.copier(liste[i % liste.length]);
      if (this.calme) return;
      await dors(1900); if (fini()) return;
      await this.convaincre(); if (fini()) return;
      await dors(3200);
    }
  }

  /* ——— L'image ——— */

  image(dt: number) {
    this.animer?.(dt);
    let bouge = 0;
    for (let i = 0; i < 10; i++) {
      // Un ressort presque sans rebond.
      const k = this.calme ? 1 : 0;
      if (k) { this.vu[i] = this.q[i]; continue; }
      this.elan[i] += ((this.q[i] - this.vu[i]) * 190 - this.elan[i] * 23) * dt;
      this.vu[i] += this.elan[i] * dt;
      bouge += Math.abs(this.elan[i]);
      for (const [c, n] of [[0, this.bleu], [1, this.rouge]]) this.teinte[i][c] += ((i === n ? 1 : 0) - this.teinte[i][c]) * (1 - Math.exp(-dt * 9));
    }
    if (this.calme) this.teinte.forEach((t, i) => { t[0] = +(i === this.bleu); t[1] = +(i === this.rouge); });
    this.vie += (Math.min(1, bouge * 1.6 + (this.plume || this.animer ? 0.75 : 0)) - this.vie) * (1 - Math.exp(-dt * (this.plume || this.animer ? 9 : 1.6)));
    this.son.suivre(this.vu, this.vie, dt ? this.vitesse / dt : 0);
    this.vitesse = 0;
    if (!this.sale && bouge < 1e-4 && this.repos > 1.5) return;
    this.repos += dt; this.sale = false;

    const { c, d, canvas } = this;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, canvas.width / d, canvas.height / d);
    this.feuille(c, dt); this.bande(c);
  }

  /** La trame : chaque carré grossit là où un peu d'encre ferait pencher la balance. */
  private feuille(c: CanvasRenderingContext2D, dt: number) {
    const { x: X, y: Y, c: S } = this.cadre.feuille, k = S / COTE, g = this.penche;
    let max = 1e-6, encre = 0;
    for (let i = 0; i < g.length; i++) { if (this.x[i] < 0.3) max = Math.max(max, Math.abs(g[i])); encre += this.x[i]; }
    const la = Math.min(1, encre / 14), f = this.calme ? 1 : 1 - Math.exp(-dt * 11), gris = css(mixer(PAPIER, NOIR, 0.2)), b = css(BLEU), r = css(ROUGE);
    const lots: [string, number[]][] = [[gris, []], [b, []], [r, []]];
    for (let i = 0; i < g.length; i++) {
      const v = (Math.sign(g[i]) * (Math.abs(g[i]) / max) ** 0.75) * la;
      this.points[i] += (v - this.points[i]) * f;
      lots[Math.abs(this.points[i]) < 0.09 ? 0 : this.points[i] < 0 ? 1 : 2][1].push(i);
    }
    for (const [t, l] of lots) {
      c.fillStyle = t; c.beginPath();
      for (const i of l) { const s = k * Math.min(0.92, 0.1 + Math.abs(this.points[i]) * 0.86), x = X + ((i % COTE) + 0.5) * k, y = Y + (Math.floor(i / COTE) + 0.5) * k; c.rect(x - s / 2, y - s / 2, s, s); }
      c.fill();
    }
    c.save();
    c.beginPath(); c.rect(X - k, Y - k, S + 2 * k, S + 2 * k); c.clip();
    // Avec la gomme, l'encre passe par son propre calque : la trame dessous reste entière.
    const gomme = this.traits.some((t) => t.gomme && (t.part ?? 1) > 0), m = c.getTransform(), e = gomme ? this.calque(c.canvas) : c;
    if (gomme) e.setTransform(m);
    e.lineCap = 'round'; e.lineJoin = 'round';
    for (const t of this.traits) {
      if ((t.part ?? 1) <= 0) continue;
      e.lineWidth = (t.gomme ? GOMME : PLUME) * k;
      e.globalCompositeOperation = t.gomme ? 'destination-out' : 'source-over';
      e.strokeStyle = css(t.vers === undefined ? NOIR : t.vers === this.bleu ? BLEU : ROUGE);
      this.tirerTrait(e, t, X, Y, k);
    }
    if (gomme) {
      e.globalCompositeOperation = 'source-over';
      // Un coup de gomme de la machine se voit : un contour à sa couleur.
      for (const t of this.traits) if (t.gomme && t.vers !== undefined && (t.part ?? 1) > 0) {
        e.strokeStyle = css(t.vers === this.bleu ? BLEU : ROUGE); e.lineWidth = GOMME * k; this.tirerTrait(e, t, X, Y, k);
        e.globalCompositeOperation = 'destination-out'; e.lineWidth = (GOMME - 0.9) * k; this.tirerTrait(e, t, X, Y, k); e.globalCompositeOperation = 'source-over';
      }
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(e.canvas, 0, 0); c.setTransform(m);
    }
    c.restore();
  }

  private voile?: CanvasRenderingContext2D;
  private calque(t: HTMLCanvasElement) {
    const c = (this.voile ??= document.createElement('canvas').getContext('2d')!);
    c.canvas.width = t.width; c.canvas.height = t.height;
    return c;
  }

  private tirerTrait(c: CanvasRenderingContext2D, t: Trait, X: number, Y: number, k: number) {
    const n = (t.p.length / 2 - 1) * (t.part ?? 1), f = Math.floor(n), P = (i: number): [number, number] => [X + t.p[2 * i] * k, Y + t.p[2 * i + 1] * k];
    c.beginPath(); c.moveTo(...P(0));
    for (let i = 1; i <= f; i++) { const [x, y] = P(i); if (i < f) { const [u, v] = P(i + 1); c.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2); } else c.lineTo(x, y); }
    const e = n - f;
    if (e > 0.01) { const a = P(f), z = P(f + 1); c.lineTo(a[0] + (z[0] - a[0]) * e, a[1] + (z[1] - a[1]) * e); }
    if (n < 0.01) c.lineTo(P(0)[0] + 0.01, P(0)[1]);
    c.stroke();
  }

  /** La bande : dix places, aussi larges que dix convictions. */
  private bande(c: CanvasRenderingContext2D) {
    const { x: X, y: Y, l: W, h: H } = this.cadre.bande, p = this.vu, papier = css(PAPIER);
    let S = 0, x = X;
    for (const v of p) S += Math.max(0, v);
    c.fillStyle = css(NOIR); c.fillRect(X, Y, W, H);
    for (let i = 0; i < 10; i++) {
      const w = (Math.max(0, p[i]) / S) * W, t = doux(0.09, 0.22, p[i]), u = this.teinte[i], f = mixer(mixer(NOIR, BLEU, u[0] * t), ROUGE, u[1] * t);
      c.fillStyle = css(f); c.fillRect(x, Y, w + 0.6, H);
      if (w > 1.2) {
        c.save(); c.beginPath(); c.rect(x, Y, w + 0.6, H); c.clip();
        c.strokeStyle = papier;
        if (w < 7) { c.globalAlpha = doux(1.2, 5, w); c.lineWidth = Math.max(0.6, w * 0.3); c.beginPath(); c.moveTo(x + w / 2, Y + H * 0.045); c.lineTo(x + w / 2, Y + H * 0.955); c.stroke(); } else chiffre(c, i, x, Y, w, H);
        c.restore();
      }
      x += w;
    }
  }

  async photo(): Promise<Blob | null> {
    const f = document.createElement('canvas'), { width, height } = this.canvas, k = 2400 / Math.max(width, height), x = f.getContext('2d')!;
    f.width = Math.round(width * k); f.height = Math.round(height * k);
    x.fillStyle = css(PAPIER); x.fillRect(0, 0, f.width, f.height);
    x.setTransform(this.d * k, 0, 0, this.d * k, 0, 0);
    this.feuille(x, 0); this.bande(x);
    return new Promise((ok) => f.toBlob(ok, 'image/png'));
  }

  /** En mots, pour qui ne voit pas la bande. */
  dire(): string { const o = [...this.q.keys()].sort((a, b) => this.q[b] - this.q[a]), m = (i: number) => `${i} à ${Math.round(this.q[i] * 100)} %`; return this.traits.length ? `${m(o[0])}, ${m(o[1])}` : 'Feuille vide'; }

  /* ——— La vie ——— */

  private cacher = () => { this.avant = 0; this.son.dormir(document.hidden); };
  jouer() { if (this.trame) return; this.avant = 0; const b = (t: number) => { this.trame = requestAnimationFrame(b); const ms = this.avant ? t - this.avant : 16; this.avant = t; this.image(Math.min(0.034, ms / 1000)); }; this.trame = requestAnimationFrame(b); }
  arreter() { cancelAnimationFrame(this.trame); this.trame = 0; }
}
