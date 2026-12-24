/**
 * La nage. Deux façons d'avancer, sans réglage à choisir :
 * suivre le courant (molette, glisser vers le haut) ou nager où l'on veut (clavier, appui maintenu).
 */
import * as THREE from 'three';
import type { Obstacles } from './obstacles';
import type { Parcours } from './parcours';

const TOUCHES: Record<string, [number, number, number]> = {
  KeyW: [0, 0, 1], ArrowUp: [0, 0, 1], KeyS: [0, 0, -1], ArrowDown: [0, 0, -1],
  KeyA: [-1, 0, 0], ArrowLeft: [-1, 0, 0], KeyD: [1, 0, 0], ArrowRight: [1, 0, 0],
  Space: [0, 1, 0], KeyE: [0, 1, 0], KeyC: [0, -1, 0], KeyQ: [0, -1, 0],
};
const adouci = THREE.MathUtils.smoothstep;
const borne = THREE.MathUtils.clamp;

export class Nage {
  mode: 'courant' | 'libre' = 'courant';
  /** Abscisse sur le courant ; vitesse, en part de l'allure naturelle du lieu. */
  s = 0;
  v = 0;
  /** Élan demandé : la vitesse le rejoint en douceur. */
  private elan = 0;
  /** Œil que l'on vient de quitter : il ne retient plus. */
  private quitte = -1;
  /** Vitesse réelle de la caméra, en m/s : pour le son. */
  allure = 0;
  /** Coupe toute commande (menu ouvert, affiche affichée). */
  fige = false;
  /** Regard levé vers la surface, avant la plongée (1), qui redescend tout seul une fois parti. */
  leve = 0;
  /** Pas de dérive ni de balancement. */
  calme = false;
  /** Appelé au premier geste. */
  geste?: (genre: 'courant' | 'libre' | 'regard') => void;
  private pos = new THREE.Vector3();
  private vit = new THREE.Vector3();
  private lacet = 0;
  private tangage = 0;
  private dl = 0;
  private dt = 0;
  private sens = 1;
  private repos = 9;
  private retour = 1;
  private depart = new THREE.Vector3();
  private duree = 1;
  private touches = new Set<string>();
  private tenu = false;
  private temps = 0;
  private avant = new THREE.Vector3();
  private souris = new THREE.Vector2();
  private sourisL = new THREE.Vector2();
  private fin = new AbortController();

  constructor(private el: HTMLElement, private camera: THREE.PerspectiveCamera, private parcours: Parcours, private obstacles: Obstacles) {
    const o = { signal: this.fin.signal };
    addEventListener('keydown', (e) => {
      if (this.fige || e.metaKey || e.ctrlKey || e.altKey || !TOUCHES[e.code]) return;
      // Espace et flèches gardent leur rôle sur un bouton.
      if (e.code === 'Space' && (e.target as HTMLElement).closest?.('button,a,input')) return;
      e.preventDefault();
      this.touches.add(e.code);
      this.liberer();
    }, o);
    addEventListener('keyup', (e) => this.touches.delete(e.code), o);
    addEventListener('blur', () => { this.touches.clear(); this.tenu = false; }, o);
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.fige) return;
      const d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
      this.pousser(borne(d, -240, 240) * 0.052);
    }, { ...o, passive: false });
    this.pointeurs(o);
  }

  private pointeurs(o: { signal: AbortSignal }) {
    const el = this.el;
    let id = -1, x = 0, y = 0, x0 = 0, y0 = 0, t = 0, axe: '' | 'regard' | 'courant' = '';
    let minuterie = 0;
    el.addEventListener('pointerdown', (e) => {
      if (this.fige || id !== -1 || (e.pointerType === 'mouse' && e.button !== 0)) return;
      id = e.pointerId;
      el.setPointerCapture(id);
      x = x0 = e.clientX; y = y0 = e.clientY; t = performance.now(); axe = '';
      el.dataset.prise = '';
      minuterie = window.setTimeout(() => {
        if (id === -1 || axe) return;
        this.tenu = true;
        axe = 'regard';
        this.liberer();
      }, 260);
    }, o);
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.souris.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
      if (e.pointerId !== id) return;
      const dx = e.clientX - x, dy = e.clientY - y;
      if (!axe) {
        const mx = e.clientX - x0, my = e.clientY - y0;
        if (Math.hypot(mx, my) < 7) return;
        clearTimeout(minuterie);
        axe = e.pointerType !== 'mouse' && Math.abs(my) > Math.abs(mx) ? 'courant' : 'regard';
      }
      x = e.clientX; y = e.clientY;
      if (axe === 'courant') {
        const pas = Math.max(8, performance.now() - t);
        t = performance.now();
        this.pousser((-dy / innerHeight) * 42 * Math.min(2, 16 / pas + 0.6));
      } else {
        const k = (this.camera.fov / innerHeight) * (Math.PI / 180) * 1.25;
        this.regarder(dx * k, dy * k);
      }
    }, o);
    const lacher = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      clearTimeout(minuterie);
      id = -1;
      this.tenu = false;
      delete el.dataset.prise;
    };
    el.addEventListener('pointerup', lacher, o);
    el.addEventListener('pointercancel', lacher, o);
  }

  /** Impulsion dans le courant. Les gestes s'ajoutent à l'élan, jamais directement à la vitesse : rien ne saute. */
  pousser(v: number) {
    if (this.mode === 'libre') this.rejoindre();
    const k = v / 10;
    // Repartir dans l'autre sens annule l'élan d'avant.
    this.elan = borne(this.elan * k < 0 ? k : this.elan + k, -2.6, 2.6);
    this.sens = v >= 0 ? 1 : -1;
    // Un seul cran suffit pour repartir vers la suite.
    const o = this.parcours.rang(this.s);
    if (Math.abs(this.elan) > 0.3 && Math.abs(this.parcours.oeils[o] - this.s) < 2.6) this.quitte = o;
    this.repos = 0;
    this.geste?.('courant');
  }

  private regarder(x: number, y: number) {
    if (this.mode === 'libre') {
      this.lacet += x;
      this.tangage = borne(this.tangage + y, -1.35, 1.35);
    } else {
      this.dl = borne(this.dl + x, -2.4, 2.4);
      this.dt = borne(this.dt + y, -1.1, 1.1);
    }
    this.repos = 0;
    this.geste?.('regard');
  }

  private liberer() {
    this.geste?.('libre');
    if (this.mode === 'libre') return;
    this.mode = 'libre';
    this.pos.copy(this.camera.position);
    const d = this.camera.getWorldDirection(D);
    this.lacet = Math.atan2(-d.x, -d.z);
    this.tangage = Math.asin(borne(d.y, -1, 1));
    this.vit.copy(this.avant).multiplyScalar(this.v * this.parcours.allure(this.s) * 0.6);
    this.elan = 0;
    this.dl = this.dt = 0;
  }

  private rejoindre() {
    this.mode = 'courant';
    this.s = this.parcours.proche(this.pos, this.s);
    this.v = this.elan = 0;
    this.parcours.lire(this.s, P, D);
    this.depart.copy(this.pos);
    this.duree = borne(P.distanceTo(this.pos) / 16, 1.1, 5);
    this.retour = 0;
    // Le regard part d'où il est.
    const l = Math.atan2(-D.x, -D.z);
    this.dl = Math.atan2(Math.sin(this.lacet - l), Math.cos(this.lacet - l));
    this.dt = this.tangage - Math.asin(D.y);
  }

  /** Se poser quelque part sur le courant. */
  aller(s: number) {
    this.mode = 'courant';
    this.s = s;
    this.v = this.elan = 0;
    this.retour = 1;
    this.dl = this.dt = this.leve = 0;
    this.repos = 9;
    this.sens = 1;
  }

  /** `presence` : 0 loin de tout œil, 1 exactement dessus. */
  avancer(dt: number) {
    this.temps += dt;
    this.repos += dt;
    const cam = this.camera;
    A.copy(cam.position);
    this.sourisL.lerp(this.souris, 1 - Math.exp(-dt * 3));
    if (this.mode === 'courant') this.suivre(dt);
    else this.nager(dt);
    if (dt > 0) this.allure += (Math.min(30, A.distanceTo(cam.position) / dt) - this.allure) * Math.min(1, dt * 4);
  }

  private suivre(dt: number) {
    const p = this.parcours;
    const rang = p.rang(this.s), o = p.oeils[rang];
    const e = o - this.s;
    if (Math.abs(e) > 6) this.quitte = -1;
    if (!this.fige) {
      const m = p.allure(this.s), geste = this.repos < 0.28, d = Math.abs(e);
      // Sans geste, le courant porte de lui-même jusqu'à la merveille suivante.
      const derive = this.calme ? 0 : 0.5 * this.sens;
      this.elan += (derive - this.elan) * (1 - Math.exp(-dt * (geste ? 0.5 : 1.5)));
      let but = this.elan;
      const vers = e * this.sens > 0;
      if (geste) {
        // On passe devant sans s'arrêter : l'eau ralentit à peine.
        const max = (7 + d * 0.9) / m;
        if (d < 40) but = borne(but, -max, max);
      } else if (this.quitte !== rang && (vers ? d < 60 : d < 2.6 && Math.abs(this.v * m) < 6)) {
        // On laisse venir : l'élan s'éteint exactement là où l'affiche se recompose.
        const max = Math.min(Math.sqrt(13 * d), 1.25 * d) / m;
        but = vers ? borne(but, -max, max) : (1.25 * e) / m;
        if (d < 2.6) this.elan = but;
      }
      this.v += (but - this.v) * (1 - Math.exp(-dt / 0.2));
      this.s = borne(this.s + this.v * m * dt, 0, p.longueur);
    }
    if (!this.fige) this.leve *= Math.exp(-dt * 0.75);
    p.lire(this.s, P, D);
    const loin = adouci(Math.abs(o - this.s), 1, 14);
    if (!this.calme) {
      P.y += Math.sin(this.temps * 0.55) * 0.22 * loin;
      P.x += Math.sin(this.temps * 0.38 + 1) * 0.16 * loin;
    }
    if (this.retour < 1) {
      this.retour = Math.min(1, this.retour + dt / this.duree);
      const k = this.retour;
      P.lerpVectors(this.depart, P, k * k * k * (k * (k * 6 - 15) + 10));
    }
    // Le regard revient de lui-même quand on lâche.
    if (this.repos > 0.6) {
      const f = Math.exp(-dt * (this.repos > 2.5 || Math.abs(this.v) > 0.45 ? 1.3 : 0.25));
      this.dl *= f;
      this.dt *= f;
    }
    this.avant.copy(P).sub(this.camera.position).normalize();
    this.camera.position.copy(P);
    const l = Math.atan2(-D.x, -D.z) + this.dl - this.sourisL.x * 0.07 * loin;
    const t = borne(Math.asin(borne(D.y, -1, 1)) + this.dt + this.leve * 0.06 - this.sourisL.y * 0.045 * loin, -1.4, 1.4);
    this.camera.rotation.set(t, l, this.calme ? 0 : Math.sin(this.temps * 0.4) * 0.008 * loin, 'YXZ');
    this.pos.copy(P);
  }

  private nager(dt: number) {
    const c = this.camera;
    let x = 0, y = 0, z = this.tenu ? 1 : 0;
    for (const k of this.touches) { const q = TOUCHES[k]; x += q[0]; y += q[1]; z += q[2]; }
    c.rotation.set(this.tangage, this.lacet, 0, 'YXZ');
    D.set(borne(x, -1, 1), 0, -borne(z, -1, 1)).applyQuaternion(c.quaternion);
    D.y += borne(y, -1, 1);
    if (this.fige) D.set(0, 0, 0);
    const actif = D.lengthSq() > 0.01;
    if (actif) { D.normalize(); this.repos = 0; }
    this.vit.addScaledVector(D, 21 * dt).multiplyScalar(Math.exp(-dt * 1.75));
    // Près d'un œil, l'eau ramène doucement à l'endroit exact.
    const p = this.parcours;
    let pres = 1e9;
    for (let i = 0; i < p.oeils.length; i++) {
      p.lire(p.oeils[i], P, D);
      const d = P.distanceTo(this.pos);
      if (d < pres) {
        pres = d;
        if (d < 6 && !actif) {
          this.vit.addScaledVector(P.sub(this.pos), dt * 2.6).multiplyScalar(Math.exp(-dt * 1.6));
          const k = 1 - Math.exp(-dt * 1.4 * (this.repos > 0.4 ? 1 : 0));
          const l = Math.atan2(-D.x, -D.z);
          this.lacet += Math.atan2(Math.sin(l - this.lacet), Math.cos(l - this.lacet)) * k;
          this.tangage += (Math.asin(D.y) - this.tangage) * k;
        }
      }
    }
    this.pos.addScaledVector(this.vit, dt);
    A2.copy(this.pos);
    if (this.obstacles.pousser(this.pos)) {
      // On glisse le long de ce qu'on touche.
      A2.subVectors(this.pos, A2);
      if (A2.lengthSq() > 1e-8) { A2.normalize(); const v = this.vit.dot(A2); if (v < 0) this.vit.addScaledVector(A2, -v); }
    }
    c.position.copy(this.pos);
    if (!this.calme) c.position.y += Math.sin(this.temps * 0.55) * 0.12 * adouci(pres, 2, 12);
  }

  detruire() { this.fin.abort(); }
}
const A = new THREE.Vector3();
const A2 = new THREE.Vector3();
const P = new THREE.Vector3();
const D = new THREE.Vector3();
