/**
 * L'idée d'un fond marin où l'on nage dans le navigateur doit beaucoup à Abyssal Garden, de Noniv
 * (github.com/Noniv/abyssal-garden). Le moteur, les modèles et les sons d'ici sont écrits pour ce site.
 *
 * La visite : assemble le monde, la nage, le son, et prévient la page de ce qui se passe.
 */
import * as THREE from 'three';
import { MERVEILLES } from './merveilles';
import { Monde } from './monde';
import { Nage } from './nage';
import { Obstacles } from './obstacles';
import { Parcours } from './parcours';
import { SITES } from './plan';
import { semer } from './rochers';
import { signaler } from './signes';
import { Son } from './son';
import { QUALITES, type Merveille, type Qualite } from './types';
import { peupler } from './vie';

export interface Cadre { gauche: number; haut: number; largeur: number; hauteur: number }

const rad = THREE.MathUtils.degToRad;

export class Visite {
  monde: Monde;
  nage: Nage;
  parcours: Parcours;
  son = new Son();
  /** Merveille dont l'affiche est recomposée, ou -1. */
  alignee = -1;
  quandAligne?: (rang: number) => void;
  quandImage?: () => void;
  readonly nb = SITES.length;
  private obstacles: Obstacles;
  private bornes = new Map<string, { x: number; y: number }>();
  private demandes = new Set<string>();
  private marche = false;
  private avant = 0;
  private cumul = 0;
  private images = 0;
  private taille = '';
  private rang = -1;
  private stable = 0;
  private serre = 1;
  private signes: { value: number };

  constructor(private canvas: HTMLCanvasElement, readonly qualite: Qualite, calme: boolean) {
    this.monde = new Monde(canvas, qualite, MERVEILLES);
    this.monde.sol();
    this.obstacles = new Obstacles(semer(this.monde));
    this.parcours = new Parcours(MERVEILLES);
    this.nage = new Nage(canvas, this.monde.camera, this.parcours, this.obstacles);
    this.nage.calme = calme;
    this.monde.vies.push(peupler(this.monde));
    this.signes = signaler(this.monde, this.parcours.oeils.map((o) => { const p = new THREE.Vector3(); this.parcours.lire(o, p, new THREE.Vector3()); return p; }));
  }

  static qualite(): Qualite {
    const force = new URLSearchParams(location.search).get('q') as Qualite['nom'] | null;
    if (force && QUALITES[force]) return QUALITES[force];
    const doigt = matchMedia('(pointer: coarse)').matches;
    if (doigt && Math.min(screen.width, screen.height) < 700) return QUALITES.basse;
    if (doigt || (navigator.hardwareConcurrency ?? 8) <= 4) return QUALITES.moyenne;
    // Puce graphique intégrée : on part un cran plus bas plutôt que de saccader au début.
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    const puce = String(gl?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return /intel|uhd|iris|mali|adreno|swiftshader|llvmpipe/i.test(puce) ? QUALITES.moyenne : QUALITES.haute;
  }

  donnees(rang: number): Merveille | undefined { return MERVEILLES.find((m) => m.id === SITES[rang]?.id); }

  /** Charge les premières merveilles, puis dessine. */
  async ouvrir(rang = 0) {
    this.nage.fige = true;
    this.nage.aller(rang ? this.parcours.oeils[rang] - 26 : 0);
    this.nage.leve = 1;
    this.nage.avancer(0);
    await this.charger(rang);
    void this.voisines(rang);
    this.jouer();
  }

  private async charger(i: number) {
    const id = SITES[i]?.id;
    if (!id || this.demandes.has(id) || !this.donnees(i)) return;
    this.demandes.add(id);
    const p = await this.monde.charger(id);
    await this.obstacles.ajouter(id, p, this.marche);
    await this.monde.preparer();
  }

  private async voisines(i: number) {
    for (const k of [i, i + 1, i - 1, i + 2]) await this.charger(k);
    if (this.qualite.nom !== 'basse') return;
    SITES.forEach((s, k) => {
      if (Math.abs(k - i) <= 2 || !this.monde.poses.has(s.id)) return;
      this.monde.decharger(s.id);
      this.obstacles.oublier(s.id);
      this.demandes.delete(s.id);
    });
  }

  /** Se rendre à une merveille : la page masque l'écran le temps du saut. */
  async sauter(rang: number) {
    await this.charger(rang);
    this.nage.aller(this.parcours.oeils[rang] - 15);
    void this.voisines(rang);
  }

  jouer() {
    if (this.marche) return;
    this.marche = true;
    this.avant = performance.now();
    const boucle = (t: number) => {
      if (!this.marche) return;
      requestAnimationFrame(boucle);
      const dt = Math.min(0.05, Math.max(0, (t - this.avant) / 1000));
      this.mesurer(t - this.avant);
      this.avant = t;
      this.image(dt);
    };
    requestAnimationFrame(boucle);
  }

  arreter() { this.marche = false; }

  /** Une image. Séparé de la boucle pour les captures. */
  image(dt: number) {
    const l = this.canvas.clientWidth, h = this.canvas.clientHeight, d = Math.min(devicePixelRatio, 2);
    const cle = `${l}|${h}|${d}|${this.monde.echelle}`;
    if (cle !== this.taille) { this.taille = cle; this.monde.taille(l, h, d); }
    this.nage.avancer(dt);
    this.cadrer(l / h, dt);
    // Au seuil, l'eau est plus sombre sous le titre et rien ne passe devant.
    this.signes.value = 1 - this.nage.leve;
    this.monde.image.exposition = 1 - 0.3 * this.nage.leve;
    this.monde.rendre(dt);
    const r = this.parcours.rang(this.nage.mode === 'courant' ? this.nage.s : (this.nage.s = this.proche()));
    if (r !== this.rang) { this.rang = r; void this.voisines(r); }
    const p = this.monde.poses.get(SITES[r].id);
    const a = p && p.donnees.lettres.length ? p.aligne : 0;
    const juste = a > 0.9 ? r : a < 0.6 ? -1 : this.alignee;
    if (juste !== this.alignee) {
      this.alignee = juste;
      if (juste >= 0) this.son.reveler(juste);
      this.quandAligne?.(juste);
    }
    this.son.suivre(dt, this.monde.camera.position.y, this.nage.allure, r, a);
    this.quandImage?.();
  }

  private tour = 0;
  private proche(): number {
    // Coûteux : une fois toutes les 20 images suffit en nage libre.
    return this.tour++ % 20 ? this.nage.s : this.parcours.proche(this.monde.camera.position, this.nage.s);
  }

  /** Demi-ouvertures (tangentes) qu'il faut pour voir toutes les lettres depuis l'œil. */
  private borne(m: Merveille) {
    let b = this.bornes.get(m.id);
    if (!b) {
      const f = 1920 / Math.tan(rad(m.champ) / 2);
      b = { x: 0.05, y: 0.05 };
      for (const l of m.lettres) {
        const n = (l.d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
        for (let i = 0; i + 1 < n.length; i += 2) { b.x = Math.max(b.x, Math.abs(n[i] - 1920) / f); b.y = Math.max(b.y, Math.abs(n[i + 1] - 1080) / f); }
      }
      this.bornes.set(m.id, b);
    }
    return b;
  }

  /** Le champ s'ouvre ou se resserre pour que l'affiche tienne dans l'écran, quel que soit son format. */
  private cadrer(aspect: number, dt: number) {
    const cam = this.monde.camera;
    let v = Math.max(Math.tan(rad(29)), Math.min(Math.tan(rad(42)), Math.tan(rad(21)) / aspect));
    // Du seuil au premier œil, un cadre serré sur les pyramides : elles ne font que grandir.
    const avant = this.nage.mode === 'courant' && this.nage.s < this.parcours.oeils[0] ? 1 : 0;
    this.serre += (avant - this.serre) * (1 - Math.exp(-dt * 1.4));
    v += (Math.max(0.27, 0.32 / aspect) - v) * this.serre;
    const p = [...this.monde.poses.values()].reduce<{ d: number; m?: Merveille }>((q, x) => {
      const d = x.oeil.distanceTo(cam.position);
      return d < q.d ? { d, m: x.donnees } : q;
    }, { d: 1e9 });
    if (p.m && p.d < 24) {
      const h0 = Math.tan(rad(p.m.champ) / 2), v0 = (h0 * 9) / 16, b = this.borne(p.m);
      let c = aspect < 16 / 9 ? v0 : h0 / aspect;
      c = Math.max(c, (b.x * 1.1) / aspect, b.y * 1.14);
      const w = 1 - THREE.MathUtils.smoothstep(p.d, 0.4, 22);
      v = Math.exp(Math.log(v) * (1 - w) + Math.log(c) * w);
    }
    const fov = THREE.MathUtils.radToDeg(Math.atan(v) * 2);
    if (Math.abs(fov - cam.fov) > 1e-3) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  /** Où poser l'image de l'affiche pour qu'elle recouvre exactement la scène. */
  cadreAffiche(rang: number): Cadre {
    const m = this.donnees(rang)!, cam = this.monde.camera, l = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const w = (Math.tan(rad(m.champ) / 2) / (Math.tan(rad(cam.fov) / 2) * cam.aspect)) * l;
    return { gauche: (l - w) / 2, haut: (h - (w * 9) / 16) / 2, largeur: w, hauteur: (w * 9) / 16 };
  }

  /** Une machine qui peine reçoit moins de pixels, jamais une image saccadée. */
  private mesurer(ms: number) {
    if (ms > 250 || document.hidden) return;
    this.cumul += ms;
    if (++this.images < 45) return;
    const moy = this.cumul / this.images;
    this.cumul = this.images = 0;
    const m = this.monde;
    if (moy > 21.5 && m.echelle < 0.7 && m.densite > 0.4) { m.densite *= 0.75; this.stable = 0; }
    else if (moy > 21.5 && m.echelle > 0.5) { m.echelle = Math.max(0.5, m.echelle * (moy > 34 ? 0.75 : 0.87)); this.stable = 0; }
    else if (moy < 13 && m.echelle < 1 && ++this.stable > 8) { m.echelle = Math.min(1, m.echelle * 1.12); this.stable = -20; }
  }

  detruire() {
    this.arreter();
    this.nage.detruire();
    this.son.detruire();
    this.monde.detruire();
  }
}
