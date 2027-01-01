/**
 * Les robots : deux capteurs de lumière, deux moteurs, deux câbles, et rien d'autre.
 * Aucun « suis la lampe » n'est écrit ici ; le caractère naît du câblage, comme chez les véhicules
 * de Valentino Braitenberg (Vehicles, 1984).
 */

/** Cotes du robot, partagées avec le dessin. */
export const COTES = {
  rayon: 0.46,
  /** Encombrement, roues comprises. */
  corps: 0.56,
  voie: 0.95,
  roue: 0.15,
  /** Capteurs : distance au centre, angle, hauteur. */
  capteur: { d: 0.445, angle: (27 * Math.PI) / 180, z: 0.325 },
  /** Feu arrière. */
  feu: { d: 0.47, z: 0.17 },
  lampe: { rayon: 0.2, z: 0.62, pied: 0.2 },
} as const;

export type Caractere = 'fidele' | 'curieux' | 'fonceur' | 'peureux';

export interface Robot {
  x: number; y: number; a: number;
  /** Câbles croisés ? */
  croise: boolean;
  /** La lumière freine les moteurs, ou les lance ? */
  freine: boolean;
  /** Ce que lisent les capteurs, gauche puis droite, de 0 à 1. */
  lu: [number, number];
  /** Vitesse des roues, gauche puis droite. */
  roues: [number, number];
  /** Angle des roues, pour les voir tourner. */
  tours: [number, number];
  /** Élan reçu d'un choc. */
  ex: number; ey: number;
  /** Petit défaut de construction : deux robots ne sont jamais tout à fait pareils. */
  biais: number;
  vif: number;
  graine: number;
  /** Tenu en main : il ne roule plus, ses roues tournent dans le vide. */
  tenu: boolean;
  /** Désigné par la main : il ralentit, le temps qu'on le prenne. */
  attend: number;
}

export interface Lampe { x: number; y: number; vx: number; vy: number; force: number }

export const caractere = (r: Pick<Robot, 'croise' | 'freine'>): Caractere =>
  r.freine ? (r.croise ? 'curieux' : 'fidele') : r.croise ? 'fonceur' : 'peureux';

export const CABLAGE: Record<Caractere, { croise: boolean; freine: boolean }> = {
  fidele: { croise: false, freine: true },
  curieux: { croise: true, freine: true },
  fonceur: { croise: true, freine: false },
  peureux: { croise: false, freine: false },
};

const PAS = 1 / 120;
/** Écart entre le regard de chaque capteur et l'axe du robot. */
const REGARD = 0.9;

export class Troupe {
  robots: Robot[] = [];
  lampe: Lampe = { x: 0, y: 0, vx: 0, vy: 0, force: 1 };
  /** Les feux arrière, allumés quand la lampe est éteinte (0 à 1). */
  feux = 0;
  /** Demi-dimensions du terrain visible ; au-delà, dans le noir, ils font demi-tour. */
  bords = { x: 6, y: 4, cx: 0, cy: 0 };
  quandChoc?: (force: number, x: number, y: number) => void;
  temps = 0;
  /** Ralentit ceux qui roulent pendant qu'on en tient un. */
  allure = 1;
  /** La place nette autour de celui qu'on tient : les autres s'écartent de ce cercle. */
  vide = { x: 0, y: 0, r: 0 };
  /** Hauteur de la lampe au-dessus du sol : soulevée, elle passe par-dessus les robots. */
  leve = 0;
  private reste = 0;

  constructor(caracteres: Caractere[], hasard: () => number = Math.random) {
    for (const c of caracteres) {
      this.robots.push({
        x: 0, y: 0, a: hasard() * Math.PI * 2, ...CABLAGE[c], lu: [0, 0], roues: [0, 0], tours: [0, 0], ex: 0, ey: 0,
        biais: (hasard() - 0.5) * 0.07, vif: 0.88 + hasard() * 0.24, graine: hasard() * 100, tenu: false, attend: 0,
      });
    }
  }

  avancer(dt: number) {
    this.reste = Math.min(0.1, this.reste + dt);
    while (this.reste >= PAS) { this.reste -= PAS; this.pas(PAS); }
  }

  /** Part de la lumière qui passe entre une source et un capteur : les autres robots font de l'ombre. */
  private passage(sx: number, sy: number, x: number, y: number, moi: number, autre = -1) {
    let p = 1;
    const dx = x - sx, dy = y - sy, l2 = dx * dx + dy * dy || 1;
    for (let k = 0; k < this.robots.length; k++) {
      if (k === moi || k === autre) continue;
      const q = this.robots[k];
      const t = Math.max(0, Math.min(1, ((q.x - sx) * dx + (q.y - sy) * dy) / l2));
      const d = Math.hypot(q.x - sx - dx * t, q.y - sy - dy * t);
      if (d < 0.46) p *= 0.42 + 0.58 * Math.max(0, (d - 0.26) / 0.2);
    }
    return p;
  }

  private sentir(r: Robot, i: number) {
    const { d, angle } = COTES.capteur;
    for (let c = 0; c < 2; c++) {
      const g = r.a + (c ? -angle : angle);
      const px = r.x + Math.cos(g) * d, py = r.y + Math.sin(g) * d;
      // La lentille regarde plus de côté que le tube : chaque capteur a son champ, et presque rien n'échappe aux deux.
      const o = r.a + (c ? -REGARD : REGARD), ux = Math.cos(o), uy = Math.sin(o);
      let e = 0.004;
      const eclairer = (sx: number, sy: number, force: number, autre: number) => {
        const dx = sx - px, dy = sy - py, l = Math.hypot(dx, dy) || 1e-3;
        const face = Math.max(0, ((dx * ux + dy * uy) / l + 0.6) / 1.6);
        // Un peu de lumière rebondit sur le sol et arrive de partout.
        e += (force * (face * 0.95 + 0.05) * this.passage(sx, sy, px, py, i, autre)) / (l * l + 0.25);
      };
      if (this.lampe.force > 0.01) eclairer(this.lampe.x, this.lampe.y, 5.2 * this.lampe.force, -1);
      if (this.feux > 0.01) {
        for (let k = 0; k < this.robots.length; k++) {
          const q = this.robots[k];
          if (k === i) continue;
          const sx = q.x - Math.cos(q.a) * COTES.feu.d, sy = q.y - Math.sin(q.a) * COTES.feu.d;
          const dx = px - sx, dy = py - sy, l = Math.hypot(dx, dy) || 1e-3;
          const dos = Math.max(0, (-(dx * Math.cos(q.a) + dy * Math.sin(q.a)) / l + 0.5) / 1.5);
          if (l < 7) eclairer(sx, sy, 5.2 * this.feux * dos, k);
        }
      }
      r.lu[c] = e / (e + 2);
    }
  }

  private pas(h: number) {
    this.temps += h * this.allure;
    const { robots, lampe, bords } = this, n = robots.length;
    for (let i = 0; i < n; i++) {
      const r = robots[i];
      this.sentir(r, i);
      const somme = (r.lu[0] + r.lu[1]) / 2;
      for (let m = 0; m < 2; m++) {
        const u = r.lu[r.croise ? 1 - m : m];
        let v = r.freine ? 2.9 * Math.max(0, 1 - u * 1.95) : 0.2 + 4.6 * u;
        v *= r.vif * (1 + (m ? r.biais : -r.biais));
        // Un moteur met un instant à obéir.
        r.roues[m] += (v - r.roues[m]) * (1 - Math.exp(-h / 0.09));
        r.tours[m] += (r.roues[m] * h) / COTES.roue;
      }
      if (r.tenu) { r.ex = r.ey = 0; continue; }
      const g = h * this.allure * (1 - 0.88 * r.attend);
      let v = (r.roues[0] + r.roues[1]) / 2, w = (r.roues[1] - r.roues[0]) / COTES.voie;
      // Le sol n'est jamais parfait : un léger flottement, surtout dans le noir.
      w += Math.sin(this.temps * 0.7 + r.graine) * Math.sin(this.temps * 0.31 + r.graine * 2.3) * 0.5 * (1 - somme);
      const bx = (r.x - bords.cx) / bords.x, by = (r.y - bords.cy) / bords.y, hors = Math.max(Math.abs(bx), Math.abs(by)) - 1;
      if (hors > 0) {
        const cap = Math.atan2(bords.cy - r.y, bords.cx - r.x), ecart = Math.atan2(Math.sin(cap - r.a), Math.cos(cap - r.a));
        const k = Math.min(1, hors * 5);
        w += (ecart * 2.2 - w) * k;
        v += (0.9 - v) * k;
      }
      r.a += w * g;
      r.x += (Math.cos(r.a) * v + r.ex) * g;
      r.y += (Math.sin(r.a) * v + r.ey) * g;
      if (this.vide.r > 0) {
        const dx = r.x - this.vide.x, dy = r.y - this.vide.y, d = Math.hypot(dx, dy) || 1e-3, f = Math.min(h * 2.6, this.vide.r - d);
        if (f > 0) { r.x += (dx / d) * f; r.y += (dy / d) * f; }
      }
      const f = Math.exp(-g * 5);
      r.ex *= f; r.ey *= f;
    }
    // Les chocs : entre eux, puis contre la lampe.
    for (let i = 0; i < n; i++) {
      const r = robots[i];
      for (let k = i + 1; k < n; k++) {
        const q = robots[k];
        const dx = q.x - r.x, dy = q.y - r.y, d = Math.hypot(dx, dy) || 1e-3, e = COTES.corps * 2 - d;
        if (e <= 0) continue;
        const nx = dx / d, ny = dy / d, choc = this.vers(r, nx, ny) - this.vers(q, nx, ny);
        // Celui qu'on tient ne bouge pas.
        const pr = r.tenu ? 0 : q.tenu ? 1 : 0.5, pq = q.tenu ? 0 : r.tenu ? 1 : 0.5;
        r.x -= nx * e * pr; r.y -= ny * e * pr; q.x += nx * e * pq; q.y += ny * e * pq;
        if (choc > 0.35) {
          const j = choc * 0.55;
          r.ex -= nx * j; r.ey -= ny * j; q.ex += nx * j; q.ey += ny * j;
          this.quandChoc?.(choc, (r.x + q.x) / 2, (r.y + q.y) / 2);
        }
      }
      if (r.tenu || this.leve > 0.06) continue;
      const dx = r.x - lampe.x, dy = r.y - lampe.y, d = Math.hypot(dx, dy) || 1e-3, e = COTES.corps + COTES.lampe.pied - d;
      if (e <= 0) continue;
      const nx = dx / d, ny = dy / d, choc = -this.vers(r, nx, ny);
      // Posée au milieu d'eux, la lampe les écarte sans les bousculer.
      const doux = Math.min(e, 0.004 + h * 1.6);
      r.x += nx * doux; r.y += ny * doux;
      if (choc > 0.5) {
        // Il rebondit, et repart un peu de travers.
        const t = 0.6 * Math.sign(r.biais);
        r.ex += choc * (nx * 1.7 - ny * t); r.ey += choc * (ny * 1.7 + nx * t);
        this.quandChoc?.(choc * 1.4, r.x - nx * COTES.corps, r.y - ny * COTES.corps);
      }
    }
  }

  private vers(r: Robot, nx: number, ny: number) {
    const v = (r.roues[0] + r.roues[1]) / 2;
    return (Math.cos(r.a) * v + r.ex) * nx + (Math.sin(r.a) * v + r.ey) * ny;
  }
}
