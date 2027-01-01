/**
 * Sous tension : un mot en verre qu'on pince et qu'on tire.
 * La page s'occupe des boutons ; ici, les lettres, la main et le temps.
 */
import { gonfler, lire, pousser, resoudre, type Facteur } from './structure';
import type { Charge } from './allegement';
import { CARTE, creuser, FIN, tailler, type Allege, type Etape, type Prete, type Taille } from './travail';
import Travail from './travail?worker&inline';
import { Verre, type Plaque } from './verre';
import { Son } from './son';

/** Hauteur d'une capitale, en cases de calcul. */
const MARGE = 8;
/** Ordres de frange par unité de déformation : règle la vivacité des couleurs. */
const KAPPA = 120;
const ORDRE_MAX = 5.2;
const LARGEURS = ['extra-condensed', 'condensed', 'semi-condensed', 'normal', 'expanded'] as const;
const GRAISSE = 800;
/** Blanc ajouté entre les lettres et entre les lignes, en hauteurs de capitale. */
const APPROCHE = 0.035;
const INTERLIGNE = 0.14;

type Champ = Float32Array;
interface Ressort { c: [number, number, number]; v: [number, number, number]; but: [number, number, number] }
export interface Prise extends Ressort { id: number; x: number; y: number; tenu: boolean; age: number; champs: [Champ, Champ, Champ]; C: number[]; pic: number[]; F: [number, number] }

export interface Lettre {
  signe: string;
  cle: number;
  l: number;
  h: number;
  x: number;
  y: number;
  plaque: Plaque;
  rho: Float32Array;
  /** Matière restante une fois la lettre allégée. */
  carteNue: Float32Array;
  carte: Float32Array;
  carteBut: Float32Array | null;
  facteur: Facteur | null;
  trempe: Champ;
  ordre: Int32Array;
  /** La lettre pleine, pour lui rendre sa matière. */
  entiere: { rho: Float32Array; facteur: Facteur; ordre: Int32Array } | null;
  prises: Prise[];
  somme: Champ;
  sale: boolean;
  derniere: Charge | null;
  masse: number;
  arrivee: number;
}

/** Du centre des cases pleines vers le vide : l'image a besoin d'un champ continu au bord. */
function prolonger(l: number, h: number, rho: Float32Array): Int32Array {
  const vu = new Uint8Array(l * h), o: number[] = [];
  let front: number[] = [];
  for (let i = 0; i < l * h; i++) if (rho[i] > 0.35) { vu[i] = 1; front.push(i); }
  while (front.length) {
    const suite: number[] = [];
    for (const i of front) { const x = i % l, y = (i / l) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= l || Y >= h) continue; const j = Y * l + X; if (!vu[j]) { vu[j] = 2; suite.push(j); } } }
    for (const j of suite) { o.push(j); }
    for (const j of suite) vu[j] = 1;
    front = suite;
  }
  return Int32Array.from(o);
}

/** Lisse un peu le champ dans la matière, puis l'étend dehors. */
function preparer(l: number, h: number, rho: Float32Array, ordre: Int32Array, c: Champ): Champ {
  const pl = (i: number) => (rho[i] > 0.35 ? rho[i] : 0), o = new Float32Array(c.length), N = [[0, 0, 4], [1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 1], [1, -1, 1], [-1, 1, 1], [-1, -1, 1]];
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const i = y * l + x;
    if (!pl(i)) continue;
    let p = 0, a = 0, b = 0;
    for (const [dx, dy, w] of N) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= l || Y >= h) continue; const j = Y * l + X, q = pl(j) * w; p += q; a += q * c[j * 4]; b += q * c[j * 4 + 1]; }
    o[i * 4] = a / p; o[i * 4 + 1] = b / p; o[i * 4 + 2] = c[i * 4 + 2]; o[i * 4 + 3] = c[i * 4 + 3];
  }
  const fait = new Uint8Array(l * h);
  for (let i = 0; i < l * h; i++) fait[i] = pl(i) ? 1 : 0;
  for (const i of ordre) {
    const x = i % l, y = (i / l) | 0;
    let p = 0;
    for (const [dx, dy, w] of N) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= l || Y >= h) continue; const j = Y * l + X; if (!fait[j]) continue; p += w; for (let k = 0; k < 4; k++) o[i * 4 + k] += w * o[j * 4 + k]; }
    if (p) { for (let k = 0; k < 4; k++) o[i * 4 + k] /= p; fait[i] = 1; }
  }
  return o;
}

const pic = (c: Champ) => { let m = 0; for (let i = 0; i < c.length; i += 4) m = Math.max(m, c[i] * c[i] + c[i + 1] * c[i + 1]); return Math.sqrt(m); };
const borner = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Tension {
  verre: Verre;
  son = new Son();
  mot = '';
  lettres: Lettre[] = [];
  N: number;
  echelle = 1;
  resolution = 1;
  temps = 0;
  /** Où l'on regarde : bouge un peu avec la souris. */
  regard = { x: 0, y: 0, vx: 0, vy: 0 };
  filtreBut = 1;
  private filtreAvant = 1;
  allegee = false;
  enTravail = 0;
  demo = true;
  repos = 0;
  quandPret?: () => void;
  quandMasse?: (m: number, fini: boolean) => void;
  quandGeste?: (g: string) => void;
  quandLettre?: (l: Lettre) => void;
  private fils: Worker[] = [];
  private attente = new Map<number, (m: Prete | Etape) => void>();
  private tour = 0;
  private cles = 0;
  private trame = 0;
  private avant = 0;
  private couts: number[] = [];
  private fantome: { l: Lettre; p: Prise; t: number; a: number } | null = null;
  private prochain = 1.2;

  constructor(readonly canvas: HTMLCanvasElement, readonly calme: boolean, readonly leger: boolean) {
    this.N = leger ? 64 : 84;
    this.verre = new Verre(canvas);
    this.verre.maille = 1 / this.N;
    this.verre.force = KAPPA;
    try {
      for (let i = 0; i < borner((navigator.hardwareConcurrency || 2) - 1, 1, leger ? 2 : 4); i++) {
        const f = new Travail();
        f.onmessage = (e: MessageEvent<Prete | Etape>) => this.attente.get(e.data.cle)?.(e.data);
        f.onerror = () => { this.fils = []; };
        this.fils.push(f);
      }
    } catch { this.fils = []; }
    canvas.addEventListener('pointerdown', this.appuyer);
    canvas.addEventListener('pointermove', this.bouger);
    for (const e of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(e, this.lacher);
    addEventListener('resize', this.cadrer);
    document.addEventListener('visibilitychange', this.cacher);
  }

  private cacher = () => { this.son.dormir(document.hidden); this.avant = 0; };

  /** Confie un travail au fil le moins chargé, ou le fait sur place si le navigateur refuse les fils. */
  private async confier(t: Taille | Allege, dire: (m: Prete | Etape) => void) {
    if (this.fils.length) {
      this.attente.set(t.cle, dire);
      this.fils[this.tour++ % this.fils.length].postMessage(t, t.type === 'tailler' ? [t.dessin.buffer as ArrayBuffer] : []);
      return;
    }
    await new Promise((r) => setTimeout(r, 0));
    if (t.type === 'tailler') dire(tailler(t)); else creuser(t, dire);
  }

  /** Choisit les lignes et la chasse qui remplissent le mieux l'écran ; chaque ligne s'étire jusqu'à la même largeur. */
  private composer(mot: string, lw: number, lh: number, x: CanvasRenderingContext2D) {
    const blocs = mot.trim().replace(/\s+([!?.,’'])/g, '$1').split(/\s+/).filter(Boolean);
    const couper = (m: string, k: number) => { const r: string[] = [], n = [...m]; for (let i = 0, p = 0; i < k; i++) { const q = Math.round(((i + 1) * n.length) / k); r.push(n.slice(p, q).join('')); p = q; } return r.filter(Boolean); };
    const essais: string[][] = [[blocs.join(' ')], blocs];
    for (const a of [1, 2, 3]) for (const b of [1, 2, 3]) essais.push(blocs.flatMap((m, i) => couper(m, i ? b : a)));
    if (mot === 'SOUS TENSION') essais.push(['SOUS', 'TEN', 'SION']);
    const mesure = (t: string, largeur: string) => { x.font = `${GRAISSE} ${largeur} 100px "Archivo Variable"`; return x.measureText(t).width / x.measureText('H').actualBoundingBoxAscent + ([...t].length - 1) * APPROCHE; };
    let mieux = { note: 0, lignes: [{ t: mot, largeur: 'normal' as string, l: 1, jeu: APPROCHE, haut: 0, bas: 0 }], L: 1, H: 1 };
    for (const lignes of essais) for (const base of LARGEURS) {
      const L = Math.max(...lignes.map((t) => mesure(t, base)));
      const r = lignes.map((t) => {
        let largeur: string = base, l = mesure(t, base);
        for (const g of LARGEURS) { const m = mesure(t, g); if (m <= L * 1.001 && m > l) { l = m; largeur = g; } }
        const n = [...t].length, jeu = APPROCHE + (n > 1 ? Math.min(0.1, (L - l) / (n - 1)) : 0);
        x.font = `${GRAISSE} ${largeur} 100px "Archivo Variable"`;
        const m = x.measureText(t), cap = x.measureText('H').actualBoundingBoxAscent;
        return { t, largeur, l: l + (jeu - APPROCHE) * (n - 1), jeu, haut: Math.max(0, m.actualBoundingBoxAscent / cap - 1.04), bas: Math.max(0, m.actualBoundingBoxDescent / cap - 0.04) };
      });
      const H = lignes.length + (lignes.length - 1) * INTERLIGNE + r.reduce((a, b) => a + b.haut + b.bas, 0), e = Math.min(lw / L, lh / H), coupes = Math.max(0, lignes.length - blocs.length);
      const note = e * e * r.reduce((a, b) => a + b.l, 0) * 0.78 ** coupes * (base === 'expanded' ? 0.94 : 1);
      if (note > mieux.note) mieux = { note, lignes: r, L, H };
    }
    return mieux;
  }

  /** Écrit un mot : chaque lettre apparaît dès que son calcul est prêt. */
  async ecrire(mot: string) {
    this.mot = mot;
    this.allegee = false; this.enTravail = 0;
    for (const a of this.lettres) { this.verre.oublier(a.plaque.carte); this.verre.oublier(a.plaque.champ); this.attente.delete(a.cle); }
    this.lettres = []; this.fantome = null;
    await document.fonts.load(`${GRAISSE} 40px "Archivo Variable"`, mot).catch(() => 0);
    const toile = document.createElement('canvas'), x = toile.getContext('2d', { willReadFrequently: true })!;
    const z = this.zone(), c = this.composer(mot, z.l, z.h, x), cap = this.N * FIN, H = c.H;
    this.cadre = { l: c.L, h: H };
    let rang = 0, pied = H / 2 + INTERLIGNE;
    const travaux: Taille[] = [];
    c.lignes.forEach((ligne) => {
      pied -= INTERLIGNE + ligne.haut + 1;
      const signes = [...ligne.t], base = pied, x0 = c.lignes.length > 1 ? -c.L / 2 : -ligne.l / 2;
      x.font = `${GRAISSE} ${ligne.largeur} 100px "Archivo Variable"`;
      const k = x.measureText('H').actualBoundingBoxAscent / 100, police = () => { x.font = `${GRAISSE} ${ligne.largeur} ${cap / k}px "Archivo Variable"`; x.textBaseline = 'alphabetic'; };
      signes.forEach((signe, i) => {
        if (!signe.trim()) return;
        police();
        const m = x.measureText(signe), stylo = x0 + (x.measureText(signes.slice(0, i + 1).join('')).width - m.width) / cap + i * ligne.jeu;
        const g = Math.ceil(m.actualBoundingBoxLeft), a = Math.ceil(m.actualBoundingBoxAscent), l = Math.ceil((m.actualBoundingBoxRight + g) / FIN) + 2 * MARGE, h = Math.ceil((a + Math.max(0, m.actualBoundingBoxDescent)) / FIN) + 2 * MARGE;
        if (!(l > 2 * MARGE && h > 2 * MARGE)) return;
        toile.width = l * FIN; toile.height = h * FIN;
        police();
        x.fillText(signe, MARGE * FIN + g, MARGE * FIN + a);
        const px = x.getImageData(0, 0, toile.width, toile.height).data, dessin = new Uint8ClampedArray(px.length / 4);
        for (let q = 0; q < dessin.length; q++) dessin[q] = px[q * 4 + 3];
        const cle = ++this.cles, N = this.N, X = stylo - g / cap - MARGE / N, Y = base + a / cap + MARGE / N;
        const vide = new Float32Array(l * h * 4);
        const L: Lettre = {
          signe, cle, l, h, x: X, y: Y, rho: new Float32Array(0), carteNue: new Float32Array(0), carte: new Float32Array(0), carteBut: null, facteur: null, trempe: vide, ordre: new Int32Array(0), entiere: null, prises: [], somme: new Float32Array(l * h * 4), sale: true, derniere: null, masse: 1, arrivee: -1 - rang++ * 0.07,
          plaque: { carte: this.verre.carte(l * CARTE, h * CARTE, new Float32Array(l * h * CARTE * CARTE).fill(1)), champ: this.verre.champ(l, h, vide), x: X, y: Y, l: l / N, h: h / N, montre: 0, vise: 0, ampleur: 1 },
        };
        this.lettres.push(L);
        travaux.push({ type: 'tailler', cle, l, h, dessin });
      });
      pied -= ligne.bas;
    });
    this.cadrer();
    await Promise.all(travaux.map((t) => new Promise<void>((ok) => {
      const L = this.lettres.find((a) => a.cle === t.cle)!;
      void this.confier(t, (m) => {
        if (m.type !== 'prete' || !this.lettres.includes(L)) return ok();
        L.facteur = m.facteur; L.rho = m.rho; L.carte = m.carte; L.carteNue = m.carte.slice();
        L.ordre = prolonger(L.l, L.h, L.rho);
        L.entiere = { rho: L.rho, facteur: m.facteur, ordre: L.ordre };
        L.trempe = preparer(L.l, L.h, L.rho, L.ordre, m.trempe);
        const p = 0.11 / (KAPPA * pic(L.trempe));
        for (let i = 0; i < L.trempe.length; i++) L.trempe[i] *= i % 4 < 2 ? p : 0;
        this.verre.remplir(L.plaque.carte, L.l * CARTE, L.h * CARTE, L.carte, this.verre.gl.RED);
        L.sale = true;
        L.arrivee += this.temps + 1;
        ok();
      });
    })));
    this.quandPret?.();
  }

  private cadre = { l: 1, h: 1 };
  /** Place libre pour le mot, en pixels. */
  marges = { haut: 84, bas: 108, cote: 24 };
  private zone() { return { l: Math.max(120, innerWidth - 2 * this.marges.cote), h: Math.max(120, innerHeight - this.marges.haut - this.marges.bas) }; }

  cadrer = () => {
    const z = this.zone(), ech = Math.min(z.l / this.cadre.l, z.h / this.cadre.h), dpr = Math.min(devicePixelRatio || 1, 2) * this.resolution;
    this.echelle = ech;
    this.verre.taille(Math.round(innerWidth * dpr), Math.round(innerHeight * dpr));
    this.verre.vue = [innerWidth / ech, innerHeight / ech];
    this.verre.centre = [0, (this.marges.haut - this.marges.bas) / 2 / ech];
    // Un mot court reste calé à gauche comme une affiche ; un mot seul est centré.
    if (!this.trame) this.image(0);
  };

  versScene(x: number, y: number): [number, number] { return [(x - innerWidth / 2) / this.echelle + this.verre.centre[0], (innerHeight / 2 - y) / this.echelle + this.verre.centre[1]]; }

  /** Le rectangle d'une lettre à l'écran. */
  cadreDe(L: Lettre) {
    const e = this.echelle, m = MARGE / this.N, [cx, cy] = this.verre.centre;
    return { x: (L.x + m - cx) * e + innerWidth / 2, y: innerHeight / 2 - (L.y - m - cy) * e, l: (L.l / this.N - 2 * m) * e, h: (L.h / this.N - 2 * m) * e };
  }

  /** Une image nette du mot tel qu'il est, à la taille d'un écran de 2 400 pixels. */
  async photo(): Promise<Blob | null> {
    const v = this.verre, { width, height } = this.canvas, k = 2400 / Math.max(width, height);
    v.taille(Math.round(width * k), Math.round(height * k));
    this.image(0);
    const b = new Promise<Blob | null>((ok) => this.canvas.toBlob(ok, 'image/png'));
    v.taille(width, height);
    this.image(0);
    return b;
  }

  /** La lettre sous un point, avec un peu de marge pour le doigt. */
  trouver(x: number, y: number, marge = 1.5): { L: Lettre; cx: number; cy: number } | null {
    let m: { L: Lettre; cx: number; cy: number } | null = null, mieux = marge;
    for (const L of this.lettres) {
      if (!L.facteur) continue;
      const cx = (x - L.x) * this.N, cy = (L.y - y) * this.N;
      if (cx < 0 || cy < 0 || cx >= L.l || cy >= L.h) continue;
      const d = L.carteNue[Math.floor(cy * CARTE) * L.l * CARTE + Math.floor(cx * CARTE)];
      if (d < mieux) { mieux = d; m = { L, cx, cy }; }
    }
    return m;
  }

  /** Pose un doigt sur la matière : trois calculs, puis tout n'est qu'addition. */
  prendre(L: Lettre, cx: number, cy: number, id: number): Prise {
    const F = L.facteur!, r = this.N * 0.07, faire = (f: Float64Array) => preparer(L.l, L.h, L.rho, L.ordre, lire(F, resoudre(F, f)));
    // Le doigt reste dans la matière, même s'il se pose au bord.
    let px = cx, py = cy;
    for (let k = 0; k < 8; k++) { const q = (X: number, Y: number) => L.carteNue[borner(Math.floor(Y * CARTE), 0, L.h * CARTE - 1) * L.l * CARTE + borner(Math.floor(X * CARTE), 0, L.l * CARTE - 1)]; if (q(px, py) < -1.5) break; const gx = q(px + 1, py) - q(px - 1, py), gy = q(px, py + 1) - q(px, py - 1), n = Math.hypot(gx, gy) || 1; px -= (gx / n) * 0.7; py -= (gy / n) * 0.7; }
    const P = faire(gonfler(F, L.rho, (x, y) => { const d = ((x - px) ** 2 + (y - py) ** 2) / (r * r); return d < 1 ? (1 - d) ** 2 : 0; }));
    const X = faire(pousser(F, px, py, r, 1, 0)), Y = faire(pousser(F, px, py, r, 0, 1));
    const n = 1 / (KAPPA * pic(P) || 1);
    for (let i = 0; i < P.length; i++) P[i] *= n;
    const o = (Math.floor(py) * L.l + Math.floor(px)) * 4;
    const p: Prise = { id, x: px, y: py, tenu: true, age: 0, champs: [P, X, Y], C: [X[o + 2], Y[o + 2], X[o + 3], Y[o + 3]], pic: [pic(X), pic(Y)], F: [0, 0], c: [0, 0, 0], v: [0, 0, 0], but: [1.4, 0, 0] };
    L.prises = L.prises.filter((q) => q.tenu || Math.hypot(...q.c) > 1e-5).slice(-3);
    L.prises.push(p);
    return p;
  }

  /** Tire la prise vers un déplacement voulu, en cases ; la lettre résiste. */
  tirer(L: Lettre, p: Prise, dx: number, dy: number) {
    const m = this.N * 0.075, d = Math.hypot(dx, dy) || 1, s = (m * Math.tanh(d / m / 1.6)) / d;
    const [a, b, c, e] = p.C, det = a * e - b * c || 1;
    let fx = ((e * dx - b * dy) * s) / det, fy = ((a * dy - c * dx) * s) / det;
    const o = KAPPA * Math.hypot(fx * p.pic[0], fy * p.pic[1]);
    if (o > 1e-6) { const q = (ORDRE_MAX * Math.tanh(o / ORDRE_MAX)) / o; fx *= q; fy *= q; }
    p.F = [fx, fy]; p.but[1] = fx; p.but[2] = fy;
    L.derniere = { x: p.x, y: p.y, r: this.N * 0.07, fx, fy };
  }

  relacher(p: Prise) { p.tenu = false; p.but = [0, 0, 0]; }

  private mains = new Map<number, { L: Lettre; p: Prise; x: number; y: number }>();
  private appuyer = (e: PointerEvent) => {
    const [x, y] = this.versScene(e.clientX, e.clientY), t = this.trouver(x, y, e.pointerType === 'touch' ? 6 : 2);
    if (!t) return;
    this.arreterDemo();
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.prendre(t.L, t.cx, t.cy, e.pointerId);
    this.mains.set(e.pointerId, { L: t.L, p, x, y });
    this.son.appui(this.lettres.indexOf(t.L), this.lettres.length);
    this.canvas.style.cursor = 'grabbing';
  };
  private bouger = (e: PointerEvent) => {
    const [x, y] = this.versScene(e.clientX, e.clientY), m = this.mains.get(e.pointerId);
    if (e.pointerType !== 'touch') { this.regard.x = (e.clientX / innerWidth) * 2 - 1; this.regard.y = 1 - (e.clientY / innerHeight) * 2; }
    if (m) {
      const dx = (x - m.x) * this.N, dy = (m.y - y) * this.N;
      this.tirer(m.L, m.p, dx, dy);
      if (Math.hypot(dx, dy) > 3) this.quandGeste?.('tirer');
    } else if (e.pointerType !== 'touch') {
      const t = this.trouver(x, y);
      this.canvas.style.cursor = t ? 'grab' : '';
      for (const L of this.lettres) L.plaque.vise = t?.L === L ? 1 : 0;
    }
  };
  private lacher = (e: PointerEvent) => {
    const m = this.mains.get(e.pointerId);
    if (!m) return;
    this.mains.delete(e.pointerId);
    this.relacher(m.p);
    this.son.lacher(this.lettres.indexOf(m.L), this.lettres.length, Math.min(1, this.charge(m.L)));
    this.canvas.style.cursor = '';
  };

  /** Ce que la lettre endure, de 0 à 1. */
  charge(L: Lettre) { return L.prises.reduce((s, p) => s + KAPPA * Math.hypot(p.c[1] * p.pic[0], p.c[2] * p.pic[1]), 0) / ORDRE_MAX; }

  arreterDemo() { this.demo = false; this.repos = 0; if (this.fantome) { this.relacher(this.fantome.p); this.fantome = null; } }

  /** Tant que personne ne touche, une main invisible essaie les lettres. */
  private montrer(dt: number) {
    if (this.mains.size) { this.repos = 0; return; }
    if (!this.demo) { this.repos += dt; if (this.repos > 14 && !this.enTravail) this.demo = true; else return; }
    const f = this.fantome;
    if (f) {
      f.t += dt;
      const d = this.N * 0.16 * Math.sin(Math.min(1, f.t / 2.4) * Math.PI) ** 1.5;
      this.tirer(f.l, f.p, Math.cos(f.a) * d, Math.sin(f.a) * d);
      if (f.t > 2.4) { this.relacher(f.p); this.fantome = null; this.prochain = 0.5; }
    } else if ((this.prochain -= dt) < 0) {
      const pretes = this.lettres.filter((l) => l.facteur && l.plaque.montre >= 1);
      if (!pretes.length) { this.prochain = 0.3; return; }
      const l = pretes[Math.floor(Math.random() * pretes.length)], F = l.facteur!;
      // Un point du haut de la lettre, là où le bras de levier est le plus long.
      const hauts = Array.from(F.cases).filter((c) => l.rho[c] > 0.95 && l.carteNue[(Math.floor(c / l.l) * CARTE + 1) * l.l * CARTE + (c % l.l) * CARTE + 1] < -4).slice(0, 400);
      const c = hauts[Math.floor(Math.random() * hauts.length)] ?? F.cases[0];
      const p = this.prendre(l, (c % l.l) + 0.5, Math.floor(c / l.l) + 0.5, -1);
      p.but[0] = 0.5;
      this.fantome = { l, p, t: 0, a: Math.random() < 0.5 ? 0.35 : Math.PI - 0.35 };
    }
  }

  /** Retire la matière inutile, lettre après lettre, pour l'effort que chacune a reçu. */
  alleger() {
    if (this.enTravail || this.allegee) return;
    this.arreterDemo();
    const ls = this.lettres.filter((l) => l.facteur);
    this.enTravail = ls.length; this.allegee = true;
    for (const L of ls) {
      const d = L.derniere && Number.isFinite(L.derniere.fx + L.derniere.fy) ? L.derniere : null, r = this.N * 0.07, haut = this.sommet(L);
      const n = d ? Math.hypot(d.fx, d.fy) || 1 : 1;
      const u: Charge = d && n > 1e-9 ? { ...d, fx: d.fx / n, fy: d.fy / n } : { ...haut, r, fx: 0.8, fy: 0.6 };
      const charges: Charge[] = [u, { ...u, fx: -u.fy * 0.55, fy: u.fx * 0.55 }];
      void this.confier({ type: 'alleger', cle: L.cle, l: L.l, h: L.h, rho: L.entiere!.rho, carte: L.carteNue, charges, garder: 0.3, tours: this.leger ? 20 : 26 }, (m) => {
        if (m.type !== 'etape' || !this.lettres.includes(L) || !this.allegee) return;
        L.carteBut = m.carte; L.masse = m.masse;
        if (m.facteur && m.rho) { this.enTravail--; L.facteur = m.facteur; L.rho = m.rho; L.ordre = prolonger(L.l, L.h, m.rho); this.quandLettre?.(L); }
        this.quandMasse?.(this.lettres.reduce((s, a) => s + a.masse * (a.entiere?.facteur.cases.length ?? 0), 0) / this.lettres.reduce((s, a) => s + (a.entiere?.facteur.cases.length ?? 0), 0), !this.enTravail);
      });
    }
  }

  /** Rend à chaque lettre toute sa matière. */
  remplir() {
    this.allegee = false; this.enTravail = 0;
    for (const L of this.lettres) if (L.entiere) { L.carteBut = L.carteNue; L.masse = 1; L.rho = L.entiere.rho; L.facteur = L.entiere.facteur; L.ordre = L.entiere.ordre; }
    this.quandMasse?.(1, true);
  }

  /** Le milieu du plus long plat en haut de la lettre : là où l'on poserait le doigt. */
  sommet(L: Lettre) {
    const rho = L.entiere!.rho;
    const pleine = (j: number) => rho.subarray(j * L.l, (j + 1) * L.l).some((v) => v > 0.9);
    let y = 0;
    while (y < L.h && !pleine(y)) y++;
    // Un accent ne porte rien : on descend jusqu'à la lettre.
    for (let j = y; j < y + this.N * 0.35 && j < L.h; j++) if (!pleine(j)) { while (j < L.h && !pleine(j)) j++; if (j < L.h - MARGE - 4) y = j; break; }
    const r = Math.min(L.h - 1, y + 4);
    let long = 0, x = L.l / 2;
    for (let i = 0, d = -1; i <= L.l; i++) { const p = i < L.l && rho[r * L.l + i] > 0.9; if (p && d < 0) d = i; if (!p && d >= 0) { if (i - d > long) { long = i - d; x = (i + d) / 2; } d = -1; } }
    return { x, y: y + this.N * 0.07 };
  }

  image(dt: number) {
    this.temps += dt;
    if (dt) this.montrer(dt);
    const v = this.verre, k = 1 - Math.exp(-dt * 4);
    this.regard.vx += (this.regard.x - this.regard.vx) * k; this.regard.vy += (this.regard.y - this.regard.vy) * k;
    const D = Math.max(3.4, Math.max(...v.vue) * 0.95), t = this.calme ? 0 : this.temps;
    v.oeil = [v.centre[0] + (this.regard.vx * 0.3 + Math.sin(t * 0.23) * 0.07) * D * 0.5, v.centre[1] + (this.regard.vy * 0.2 + 0.16 + Math.sin(t * 0.31) * 0.03) * D * 0.5, D];
    v.filtre += (this.filtreBut - v.filtre) * (1 - Math.exp(-dt * 3.2));
    if (Math.abs(this.filtreBut - v.filtre) < 0.001) v.filtre = this.filtreBut;
    const repos = 2.1 - 1.1 * v.filtre, tourne = v.filtre !== this.filtreAvant;
    this.filtreAvant = v.filtre;
    let charge = 0;
    for (const L of this.lettres) {
      if (!L.facteur) continue;
      if (tourne) L.sale = true;
      L.plaque.montre = this.calme ? 1 : borner((this.temps - L.arrivee) / 0.6, 0, 1);
      let bouge = L.sale;
      for (const p of L.prises) {
        p.age += dt;
        if (p.tenu && p.id >= 0) p.but[0] = 1.5 + 1.3 * (1 - Math.exp(-p.age * 0.9));
        const w = p.tenu ? 15 : 14, z = p.tenu || this.calme ? 1 : 0.24, pas = Math.max(1, Math.ceil(dt / 0.008));
        for (let s = 0; s < pas; s++) for (let a = 0; a < 3; a++) { const h = dt / pas; p.v[a] += (w * w * (p.but[a] - p.c[a]) - 2 * z * w * p.v[a]) * h; p.c[a] += p.v[a] * h; }
        bouge = true;
      }
      const avant = L.prises.length;
      L.prises = L.prises.filter((p) => p.tenu || Math.abs(p.c[0]) > 0.004 || Math.hypot(p.c[1] * p.pic[0], p.c[2] * p.pic[1]) * KAPPA > 0.004 || Math.hypot(...p.v) > 0.05);
      if (bouge || L.prises.length !== avant) {
        const o = L.somme;
        // Filtres croisés, le verre au repos est noir : on laisse voir un peu plus sa trempe.
        for (let i = 0; i < o.length; i++) o[i] = L.trempe[i] * repos;
        for (const p of L.prises) for (let a = 0; a < 3; a++) { const q = p.c[a], f = p.champs[a]; if (q) for (let i = 0; i < o.length; i++) o[i] += q * f[i]; }
        v.remplir(L.plaque.champ, L.l, L.h, o, v.gl.RGBA);
        L.sale = false;
        charge = Math.max(charge, this.charge(L));
      }
      if (L.carteBut) {
        const g = 1 - Math.exp(-dt * 7), c = L.carte, b = L.carteBut;
        let e = 0;
        for (let i = 0; i < c.length; i++) { const d = b[i] - c[i]; c[i] += d * g; if (d > e) e = d; else if (-d > e) e = -d; }
        if (e < 0.02 && dt) { c.set(b); L.carteBut = null; }
        v.remplir(L.plaque.carte, L.l * CARTE, L.h * CARTE, c, v.gl.RED);
      }
    }
    if (this.mains.size) this.son.tendre(charge);
    v.dessiner(this.lettres.map((l) => l.plaque));
  }

  /** La finesse suit la machine : on la baisse si les images tardent, on la remonte si tout va bien. */
  private regler(ms: number) {
    this.couts.push(ms);
    if (this.couts.length < 50) return;
    const m = this.couts.sort((a, b) => a - b)[25];
    this.couts = [];
    const avant = this.resolution;
    if (m > 24) this.resolution = Math.max(0.45, this.resolution * 0.82);
    else if (m < 12.5 && this.resolution < 1) this.resolution = Math.min(1, this.resolution * 1.08);
    if (avant !== this.resolution) this.cadrer();
  }

  jouer() {
    if (this.trame) return;
    this.avant = 0;
    const b = (t: number) => {
      this.trame = requestAnimationFrame(b);
      const ms = this.avant ? t - this.avant : 16;
      this.avant = t;
      if (ms < 120) this.regler(ms);
      this.image(Math.min(0.05, ms / 1000));
    };
    this.trame = requestAnimationFrame(b);
  }
  arreter() { cancelAnimationFrame(this.trame); this.trame = 0; }

  detruire() {
    this.arreter();
    this.fils.forEach((f) => f.terminate());
    removeEventListener('resize', this.cadrer);
    document.removeEventListener('visibilitychange', this.cacher);
    this.son.couper();
  }
}
