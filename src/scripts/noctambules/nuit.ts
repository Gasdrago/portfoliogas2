/**
 * Une nuit avec les robots : la lampe qu'on promène, le robot qu'on prend en main, la lampe qu'on éteint.
 * La page s'occupe des mots et des boutons ; ici, la main, l'œil et le temps.
 */
import * as THREE from 'three';
import { CABLAGE, caractere, COTES, Troupe, type Caractere, type Robot } from './robots';
import { Scene } from './scene';
import { Son } from './son';

interface Regard { x: number; y: number; z: number; az: number; el: number; dist: number; dx: number; dy: number }
type Mode = 'seuil' | 'lampe' | 'atelier' | 'eteinte';

const MELANGE: Caractere[] = ['fidele', 'fidele', 'fonceur', 'fidele', 'peureux', 'fidele', 'fidele', 'curieux', 'fidele', 'fidele', 'fonceur', 'fidele', 'peureux', 'fidele'];
/** Départ : les robots attendent, endormis, autour d'une lampe éteinte. */
const PLACES: [number, number, number][] = [[-1.5, -1.2, 0.5], [1.42, -1.5, 2.2], [0.1, -2.3, 1.45], [-2.9, 0.25, 0.1], [2.95, 0.5, 3.4], [-1.55, 1.7, -0.6], [1.45, 1.75, -2], [-3.9, -1.9, 0.6], [4.3, -1.5, 2.4], [-5.2, 0.4, 0], [-4.1, 1.95, -0.3], [4.2, 1.9, -2.7], [-3.2, -2.9, 0.8], [3.1, -3, 2.3]];
const PLACES_ETROIT: [number, number, number][] = [[-1.2, -0.35, 0.4], [1.3, -0.75, 2.4], [1.45, -2.1, 2.2], [1.4, 0.75, -2.9], [-1.45, 1.05, -0.3], [0.25, 1.95, -1.5], [-1.3, 2.5, -0.8], [1.5, 2.3, -2.4], [-2.9, 0.2, 0]];

const ecart = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const doux = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

export class Nuit {
  troupe: Troupe;
  scene: Scene;
  son = new Son();
  mode: Mode = 'seuil';
  tenu = -1;
  vise = -1;
  quandMode?: (m: Mode) => void;
  quandTenu?: (r: Robot) => void;
  quandImage?: () => void;
  quandVise?: (i: number) => void;
  quandGeste?: (g: 'lampe' | 'prise') => void;
  private etroit: boolean;
  private regard: Regard;
  private depart: Regard;
  private trajet = 1;
  private dureeTrajet = 1.8;
  private but = new THREE.Vector2(0, 0);
  private vz = 0;
  private vp = new THREE.Vector2();
  private allumee = 0;
  private chaleur = 0;
  private pointeur?: { x: number; y: number };
  private appui?: { x: number; y: number; t: number; robot: number; fiche: number; bouge: boolean };
  private fiche = 0;
  private marche = false;
  private avant = 0;
  private cumul = 0;
  private images = 0;
  private stable = 0;
  private rayon = new THREE.Raycaster();
  private fin = new AbortController();
  private aspect = 0;

  constructor(private canvas: HTMLCanvasElement, private calme: boolean) {
    this.etroit = canvas.clientWidth < canvas.clientHeight * 0.85;
    const petit = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700;
    const places = this.etroit ? PLACES_ETROIT : PLACES;
    this.troupe = new Troupe(MELANGE.slice(0, places.length));
    this.troupe.robots.forEach((r, i) => { [r.x, r.y, r.a] = places[i]; });
    this.troupe.lampe.force = 0;
    this.scene = new Scene(canvas, this.troupe, petit ? 0.55 : 1);
    this.regard = this.viser();
    this.depart = { ...this.regard };
    this.troupe.quandChoc = (f, x, y) => this.son.choc(f, this.cote(x, y));
    this.ecouter();
  }

  // ---- L'œil --------------------------------------------------------------------------------

  /** Où l'œil veut être, selon ce qu'on fait. */
  private viser(): Regard {
    const a = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight), t = Math.tan(THREE.MathUtils.degToRad(this.scene.camera.fov / 2));
    // Distance pour qu'une largeur et une hauteur données tiennent dans l'écran.
    const pour = (l: number, h: number) => Math.max(l / (t * a), h / t) / 2;
    const r = this.troupe.robots[this.tenu];
    if (this.mode === 'atelier' && r) {
      const large = a > 1.05;
      // Sur un petit écran, les réglages prennent de la place : il recule et monte d'autant.
      const gene = Math.max(0, 290 / this.canvas.clientHeight - 0.3);
      return { x: r.x + Math.cos(r.a) * 0.4, y: r.y + Math.sin(r.a) * 0.4, z: 0.2, az: r.a, el: 0.95, dist: large ? pour(3.6, 2.1) : pour(1.75, 3.4 * (1 + gene)), dx: large ? -0.16 : 0, dy: large ? 0 : 0.17 + gene * 0.2 };
    }
    if (this.mode === 'eteinte') return { x: 0, y: 0.1, z: 0, az: Math.PI / 2, el: 1.14, dist: a > 1 ? pour(10.4, 6.6) : pour(4.9, 8.6), dx: 0, dy: 0 };
    if (this.mode === 'seuil') return { x: 0, y: a > 1 ? 1.25 : 0.15 + Math.max(0, a - 0.58) * 4, z: 0, az: Math.PI / 2, el: 0.66, dist: a > 1 ? pour(7.6, 3.9) : pour(4, 6.2), dx: 0, dy: 0 };
    return { x: 0, y: 0.15, z: 0, az: Math.PI / 2, el: 0.8, dist: a > 1 ? pour(9, 4.9) : pour(4.5, 7), dx: 0, dy: 0 };
  }

  private partir(duree: number) {
    this.depart = { ...this.regard };
    this.trajet = this.calme ? 1 : 0;
    this.dureeTrajet = duree;
  }

  private regarder(dt: number) {
    const c = this.scene.camera, l = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (l / h !== this.aspect) { this.aspect = l / h; c.aspect = this.aspect; }
    this.trajet = Math.min(1, this.trajet + dt / this.dureeTrajet);
    const b = this.viser(), a = this.depart, k = doux(this.trajet), m = (x: number, y: number) => x + (y - x) * k;
    const g = (this.regard = { x: m(a.x, b.x), y: m(a.y, b.y), z: m(a.z, b.z), az: a.az + ecart(a.az, b.az) * k, el: m(a.el, b.el), dist: m(a.dist, b.dist), dx: m(a.dx, b.dx), dy: m(a.dy, b.dy) });
    c.position.set(g.x - Math.cos(g.az) * Math.cos(g.el) * g.dist, g.y - Math.sin(g.az) * Math.cos(g.el) * g.dist, g.z + Math.sin(g.el) * g.dist);
    c.lookAt(g.x, g.y, g.z);
    if (g.dx || g.dy) c.setViewOffset(l, h, g.dx * l, g.dy * h, l, h); else c.clearViewOffset();
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    if (this.mode === 'atelier') { const m = this.auSol(0, -0.05); if (m) Object.assign(this.troupe.vide, { x: m.x, y: m.y }); }
    else if (this.trajet >= 1) this.borner();
  }

  /** Le terrain, c'est ce qu'on voit, et un peu de noir autour. */
  private borner() {
    const bas = this.auSol(0, -1), haut = this.auSol(0, 1), d = this.auSol(1, -0.1);
    if (!bas || !haut || !d) return;
    const marge = this.mode === 'eteinte' ? -0.5 : 0.25;
    this.troupe.bords = { cx: 0, cy: (bas.y + haut.y) / 2, x: Math.abs(d.x) + marge, y: (haut.y - bas.y) / 2 + marge };
    // La lampe revient toujours dans l'image.
    if (this.mode === 'lampe') this.contenir();
  }

  private auSol(nx: number, ny: number, z = 0): THREE.Vector3 | null {
    this.rayon.setFromCamera(new THREE.Vector2(nx, ny), this.scene.camera);
    return this.rayon.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), new THREE.Vector3());
  }

  private sol(x: number, y: number, z = 0) {
    const b = this.canvas.getBoundingClientRect();
    return this.auSol(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2, z);
  }

  private ecran(v: THREE.Vector3) {
    v.project(this.scene.camera);
    return { x: ((v.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - v.y) / 2) * this.canvas.clientHeight };
  }

  private cote(x: number, y: number) { return THREE.MathUtils.clamp(new THREE.Vector3(x, y, 0.2).project(this.scene.camera).x, -1, 1); }

  // ---- La main ------------------------------------------------------------------------------

  private trouver(x: number, y: number, large = 1): number {
    const p = this.sol(x, y, 0.2);
    if (!p) return -1;
    let n = -1, d = 0.56 * large;
    // Celui qu'on désigne déjà se garde un peu plus facilement.
    const v = this.troupe.robots[this.vise];
    if (v && Math.hypot(v.x - p.x, v.y - p.y) < 0.8 * large) { n = this.vise; d = 0.3; }
    this.troupe.robots.forEach((r, i) => { const e = Math.hypot(r.x - p.x, r.y - p.y); if (e < d) { d = e; n = i; } });
    return n;
  }

  /** Les deux fiches, côté moteur, dans le repère du robot tenu. s : +1 le câble rouge, -1 le bleu. */
  private borne(s: number): [number, number] { return [-0.2, s * 0.24 * (1 - 2 * this.scene.vues[this.tenu].croise)]; }

  private local(x: number, y: number): [number, number] | null {
    const r = this.troupe.robots[this.tenu], p = this.sol(x, y, 0.33 + (this.scene.vues[this.tenu]?.z ?? 0));
    if (!r || !p) return null;
    const dx = p.x - r.x, dy = p.y - r.y, c = Math.cos(r.a), s = Math.sin(r.a);
    return [dx * c + dy * s, dy * c - dx * s];
  }

  private ecouter() {
    const o = { signal: this.fin.signal }, c = this.canvas;
    c.addEventListener('pointermove', (e) => {
      this.pointeur = { x: e.clientX, y: e.clientY };
      if (this.appui && Math.hypot(e.clientX - this.appui.x, e.clientY - this.appui.y) > (e.pointerType === 'mouse' ? 5 : 10)) this.appui.bouge = true;
      if (this.fiche) return;
      if (e.pointerType === 'mouse') { this.survoler(e.clientX, e.clientY); this.promener(e.clientX, e.clientY); }
      else if (this.appui?.bouge) this.promener(e.clientX, e.clientY - 54);
    }, o);
    c.addEventListener('pointerdown', (e) => {
      if (e.button || this.mode === 'seuil') return;
      c.setPointerCapture(e.pointerId);
      const robot = this.trouver(e.clientX, e.clientY, e.pointerType === 'mouse' ? 1 : 1.25);
      let fiche = 0;
      if (this.mode === 'atelier') {
        const p = this.local(e.clientX, e.clientY);
        if (p) for (const s of [1, -1]) { const b = this.borne(s); if (Math.hypot(p[0] - b[0], p[1] - b[1]) < (e.pointerType === 'mouse' ? 0.15 : 0.2)) fiche = s; }
      }
      this.appui = { x: e.clientX, y: e.clientY, t: performance.now(), robot, fiche, bouge: false };
      this.pointeur = { x: e.clientX, y: e.clientY };
      this.fiche = fiche;
      if (robot < 0 && e.pointerType !== 'mouse') this.promener(e.clientX, e.clientY - 54);
    }, o);
    const lever = (e: PointerEvent) => {
      const a = this.appui;
      this.appui = undefined;
      this.fiche = 0;
      if (!a || e.type === 'pointercancel' || a.bouge) return;
      if (this.mode === 'atelier') {
        if (a.robot === this.tenu) this.croiser();
        else if (a.robot >= 0) this.prendre(a.robot);
      } else if (a.robot >= 0) this.prendre(a.robot);
    };
    c.addEventListener('pointerup', lever, o);
    c.addEventListener('pointercancel', lever, o);
    c.addEventListener('pointerleave', () => { if (!this.appui) this.montrer(-1); }, o);
    c.addEventListener('keydown', (e) => {
      const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[e.key];
      if (!d || this.mode === 'seuil' || this.mode === 'eteinte') return;
      e.preventDefault();
      const az = this.regard.az, x = d[0] * 0.45, y = d[1] * 0.45;
      this.but.x += Math.cos(az) * y + Math.sin(az) * x;
      this.but.y += Math.sin(az) * y - Math.cos(az) * x;
      this.contenir();
      this.quandGeste?.('lampe');
    }, o);
    addEventListener('resize', () => { if (this.mode !== 'atelier') this.trajet = 1; }, o);
    document.addEventListener('visibilitychange', () => this.son.dormir(document.hidden), o);
  }

  private survoler(x: number, y: number) {
    if (this.mode === 'seuil') return;
    const i = this.trouver(x, y);
    this.montrer(i === this.tenu ? -1 : i);
    this.canvas.style.cursor = i >= 0 ? 'pointer' : 'default';
  }

  /** Un robot désigné allume son feu. */
  montrer(i: number) { if (i !== this.vise) { this.vise = i; this.quandVise?.(i); } }

  private promener(x: number, y: number) {
    if (this.mode !== 'lampe' && this.mode !== 'atelier') return;
    const p = this.sol(x, y, 0.3);
    if (!p) return;
    this.but.set(p.x, p.y);
    const i = this.trouver(x, y);
    // La main va vers un robot : la lampe s'écarte pour la laisser faire.
    if (i >= 0) this.ecarter(this.troupe.robots[i], 0.84);
    this.contenir();
    this.quandGeste?.('lampe');
  }

  private ecarter(r: Robot, d: number) {
    const l = this.troupe.lampe;
    let dx = l.x - r.x, dy = l.y - r.y, n = Math.hypot(dx, dy);
    if (n < 0.05) { dx = 0; dy = 1; n = 1; }
    this.but.set(r.x + (dx / n) * d, r.y + (dy / n) * d);
  }

  private contenir() {
    const r = this.troupe.robots[this.tenu], b = this.troupe.bords;
    if (r) {
      const dx = this.but.x - r.x, dy = this.but.y - r.y, n = Math.hypot(dx, dy), d = THREE.MathUtils.clamp(n, 0.98, 1.65);
      // La lampe reste devant lui : c'est là qu'il regarde.
      const a = r.a + THREE.MathUtils.clamp(ecart(r.a, Math.atan2(dy, dx)), -1.35, 1);
      this.but.set(r.x + Math.cos(a) * d, r.y + Math.sin(a) * d);
    } else {
      this.but.x = THREE.MathUtils.clamp(this.but.x, b.cx - b.x + 0.6, b.cx + b.x - 0.6);
      this.but.y = THREE.MathUtils.clamp(this.but.y, b.cy - b.y + 0.7, b.cy + b.y - 0.9);
    }
  }

  /** Où se trouve un robot à l'écran, pour y accrocher son nom. */
  etiquette(i: number) { const r = this.troupe.robots[i]; return this.ecran(new THREE.Vector3(r.x, r.y, 0.45)); }

  // ---- Ce qu'on peut faire ------------------------------------------------------------------

  private passer(m: Mode, duree: number) { this.mode = m; this.partir(duree); this.quandMode?.(m); }

  allumer() {
    if (this.tenu >= 0) this.relacher();
    this.allumee = 1;
    this.son.interrupteur(true);
    this.passer('lampe', this.mode === 'seuil' ? 2.6 : 1.8);
  }

  eteindre() {
    if (this.tenu >= 0) this.relacher();
    this.allumee = 0;
    this.son.interrupteur(false);
    this.scene.oublierTraits();
    this.montrer(-1);
    this.passer('eteinte', 2.4);
  }

  prendre(i: number) {
    if (i < 0 || i === this.tenu || this.mode === 'seuil') return;
    if (this.tenu >= 0) this.troupe.robots[this.tenu].tenu = false;
    const r = this.troupe.robots[i];
    this.tenu = i;
    r.tenu = true;
    this.allumee = 1;
    this.montrer(-1);
    // La lampe vient se poser devant lui, un peu de côté : une roue tourne plus que l'autre.
    const cote = this.canvas.clientWidth > this.canvas.clientHeight ? 0.6 : -0.26;
    this.but.set(r.x + Math.cos(r.a + cote) * 1.25, r.y + Math.sin(r.a + cote) * 1.25);
    this.son.prise();
    this.passer('atelier', 1.35);
    this.quandTenu?.(r);
    this.quandGeste?.('prise');
  }

  croiser(oui?: boolean) {
    const r = this.troupe.robots[this.tenu];
    if (!r || oui === r.croise) return;
    r.croise = !r.croise;
    this.son.fiche();
    this.quandTenu?.(r);
  }

  freiner(oui: boolean) {
    const r = this.troupe.robots[this.tenu];
    if (!r || oui === r.freine) return;
    r.freine = oui;
    this.son.fiche(true);
    this.quandTenu?.(r);
  }

  relacher() {
    const r = this.troupe.robots[this.tenu];
    if (!r) return;
    r.tenu = false;
    this.tenu = -1;
    this.fiche = 0;
    if (this.mode === 'atelier') this.passer('lampe', 1.5);
  }

  /** Tous les autres reçoivent le même câblage, de proche en proche. */
  propager() {
    const r = this.troupe.robots[this.tenu];
    if (!r) return;
    const c = CABLAGE[caractere(r)];
    this.troupe.robots.forEach((q) => {
      if (q === r) return;
      setTimeout(() => { if (q.croise !== c.croise || q.freine !== c.freine) { Object.assign(q, c); this.son.fiche(true, this.cote(q.x, q.y)); } }, 260 + Math.hypot(q.x - r.x, q.y - r.y) * 130);
    });
    this.relacher();
  }

  /** L'image telle qu'on la voit, en grand. */
  async photo(): Promise<Blob | null> {
    const s = this.scene, avant = s.echelle, l = this.canvas.clientWidth, h = this.canvas.clientHeight;
    s.echelle = Math.min(4096 / Math.max(l, h), 3) / Math.min(devicePixelRatio || 1, 2);
    s.preparer();
    s.rendre(0);
    const b = await new Promise<Blob | null>((r) => this.canvas.toBlob(r, 'image/png'));
    s.echelle = avant;
    this.son.declic();
    return b;
  }

  // ---- Le temps -----------------------------------------------------------------------------

  private vivre(dt: number) {
    const { troupe: t, scene: s } = this, l = t.lampe, dort = this.mode === 'seuil';
    // La lampe : un ressort vers la main, et un saut par-dessus ceux qui gênent.
    const k = 70, am = 2 * Math.sqrt(k), vmax = 7;
    l.vx += ((this.but.x - l.x) * k - l.vx * am) * dt; l.vy += ((this.but.y - l.y) * k - l.vy * am) * dt;
    const v = Math.hypot(l.vx, l.vy);
    if (v > vmax) { l.vx *= vmax / v; l.vy *= vmax / v; }
    l.x += l.vx * dt; l.y += l.vy * dt;
    let pres = 9;
    for (const r of t.robots) pres = Math.min(pres, Math.hypot(r.x - l.x - l.vx * 0.09, r.y - l.y - l.vy * 0.09), Math.hypot(r.x - l.x, r.y - l.y));
    const haut = 0.5 * (1 - THREE.MathUtils.smoothstep(pres, 0.5, v > 0.35 ? 0.86 : 0.7));
    this.vz += ((COTES.lampe.z + haut - s.lampeZ) * 190 - this.vz * 24) * dt;
    s.lampeZ = Math.max(COTES.lampe.z, s.lampeZ + this.vz * dt);
    t.leve = s.lampeZ - COTES.lampe.z;
    // Elle se penche quand on la traîne.
    const px = l.vx * 0.028, py = l.vy * 0.028;
    this.vp.x += ((px - s.penche.x) * 120 - this.vp.x * 11) * dt; this.vp.y += ((py - s.penche.y) * 120 - this.vp.y * 11) * dt;
    s.penche.x += this.vp.x * dt; s.penche.y += this.vp.y * dt;

    this.chaleur += (this.allumee - this.chaleur) * (1 - Math.exp(-dt * (this.allumee ? 7 : 11)));
    l.force = this.chaleur < 0.003 ? 0 : this.chaleur;
    const nuit = this.mode === 'eteinte' ? 1 : 0;
    t.feux += (nuit - t.feux) * (1 - Math.exp(-dt * (nuit ? 1.6 : 6)));
    if (t.feux < 0.004) t.feux = 0;
    s.forceTraits = t.feux;
    s.eclat += ((this.tenu >= 0 ? 0.46 : 1) - s.eclat) * (1 - Math.exp(-dt * 3));
    s.nuit += ((dort ? 1.6 : nuit ? 0.5 : 0.8) - s.nuit) * (1 - Math.exp(-dt * 1.5));
    t.vide.r += ((this.tenu >= 0 ? 2.75 : 0) - t.vide.r) * (1 - Math.exp(-dt * 3));
    if (t.vide.r < 0.05 && this.tenu < 0) t.vide.r = 0;
    t.allure += ((this.tenu >= 0 ? 0.3 : 1) - t.allure) * (1 - Math.exp(-dt * 4));

    s.vues.forEach((q, i) => {
      const tenu = i === this.tenu, f = 1 - Math.exp(-dt * 9);
      q.z += ((tenu ? 0.11 : i === this.vise ? 0.02 : 0) - q.z) * f;
      t.robots[i].attend += ((i === this.vise ? 1 : 0) - t.robots[i].attend) * f;
      q.signal += ((tenu ? 1 : 0) - q.signal) * f;
      q.designe += ((i === this.vise || (tenu && this.trajet > 0.5) ? 1 : 0) - q.designe) * f;
      if (tenu && this.fiche && this.pointeur && this.appui?.bouge) {
        const p = this.local(this.pointeur.x, this.pointeur.y);
        if (p) {
          const but = this.fiche * (t.robots[i].croise ? -1 : 1);
          // La fiche passe de l'autre côté : l'autre câble lui cède la place.
          if (p[1] * but < -0.05 && Math.abs(p[1]) < 0.5) this.croiser();
          const b = this.borne(this.fiche);
          q.prise = [THREE.MathUtils.clamp(p[0], -0.45, 0.25) - b[0], THREE.MathUtils.clamp(p[1], -0.5, 0.5) - b[1], this.fiche];
        }
      } else { q.prise[0] *= Math.exp(-dt * 16); q.prise[1] *= Math.exp(-dt * 16); if (Math.hypot(q.prise[0], q.prise[1]) < 0.002) q.prise[2] = 0; }
    });
    if (!dort) t.avancer(dt);
  }

  jouer() {
    if (this.marche) return;
    this.marche = true;
    this.avant = performance.now();
    const boucle = (t: number) => {
      if (!this.marche) return;
      requestAnimationFrame(boucle);
      const ms = t - this.avant;
      this.avant = t;
      this.mesurer(ms);
      this.image(Math.min(0.05, Math.max(0, ms / 1000)));
    };
    requestAnimationFrame(boucle);
  }

  arreter() { this.marche = false; }

  /** Une image. Séparé de la boucle pour les captures. */
  image(dt: number) {
    // Le ressort de la lampe veut des pas courts.
    const n = Math.max(1, Math.ceil(dt / 0.012));
    for (let i = 0; i < n; i++) this.vivre(dt / n);
    this.scene.preparer();
    this.regarder(dt);
    this.scene.rendre(dt);
    this.son.suivre(this.troupe, this.tenu, (x, y) => this.cote(x, y));
    this.quandImage?.();
  }

  private mesurer(ms: number) {
    if (ms > 250 || document.hidden) return;
    this.cumul += ms;
    if (++this.images < 45) return;
    const moy = this.cumul / this.images, s = this.scene;
    this.cumul = this.images = 0;
    if (moy > 21 && s.echelle > 0.5) { s.echelle = Math.max(0.5, s.echelle * (moy > 34 ? 0.75 : 0.87)); this.stable = 0; }
    else if (moy < 13 && s.echelle < 1 && ++this.stable > 8) { s.echelle = Math.min(1, s.echelle * 1.12); this.stable = -20; }
  }

  detruire() { this.arreter(); this.fin.abort(); this.son.detruire(); this.scene.detruire(); }
}
export { caractere };
export type { Mode };
