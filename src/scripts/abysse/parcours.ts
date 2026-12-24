/** Le courant : une seule ligne qui descend de la surface et relie les treize merveilles, en passant par chaque œil. */
import * as THREE from 'three';
import { ARRIVEES, CHEMINS } from './chemins';
import { SITES, abord, devant, fondDe, sortie } from './plan';
import type { Merveille } from './types';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PAR = 40;
/** Pas des tables lues à chaque image, en mètres. */
const PAS = 0.5;
/** Rotation du regard à l'allure de croisière, en radians par seconde. */
const TOUR = 0.34;
/** Recul du seuil, derrière le premier œil. */
export const SEUIL = 30;

export class Parcours {
  longueur: number;
  /** Abscisse de chaque œil, dans l'ordre du plan. */
  oeils: number[] = [];
  private courbe: THREE.CatmullRomCurve3;
  private dirs: THREE.Vector3[] = [];
  private cumul: number[];
  private tP: THREE.Vector3[] = [];
  private tD: THREE.Vector3[] = [];
  private tV: number[] = [];

  constructor(donnees: Merveille[]) {
    const pts: THREE.Vector3[] = [];
    const rangs: number[] = [];
    const ajouter = (p: THREE.Vector3, vise: THREE.Vector3) => {
      pts.push(p);
      this.dirs.push(vise.clone().sub(p).normalize());
    };
    const haut = (x: number, z: number, h: number) => V(x, fondDe(x, z) + h, z);
    SITES.forEach((s, i) => {
      const m = donnees.find((d) => d.id === s.id);
      const oeil = m?.oeil ?? [0, 4, 50], regard = m?.regard ?? [0, 9, 0], emprise = m?.emprise ?? 26;
      const mat = new THREE.Matrix4().makeRotationY(s.cap).setPosition(s.x, s.y, s.z);
      const mondeDe = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(mat);
      const but = mondeDe(regard[0], regard[1], regard[2]);
      if (i === 0) {
        // Le seuil : d'un peu plus haut, face aux pyramides et à leurs lettres éparses.
        const [x, z] = devant(s, oeil[2] + SEUIL);
        ajouter(V(x, s.y + 14, z), but);
      } else if (ARRIVEES[s.id]) {
        const suite = ARRIVEES[s.id];
        suite.forEach((q, k) => {
          const p = mondeDe(q[0], q[1], q[2]), v = q.length === 6 ? q.slice(3) : suite[k + 1];
          p.y = Math.max(p.y, fondDe(p.x, p.z) + 2.4);
          ajouter(p, v ? mondeDe(v[0], v[1], v[2]) : but);
        });
      } else {
        // On arrive dans l'axe du regard, de plus loin et d'un peu plus haut.
        const l = Math.hypot(oeil[0] - regard[0], oeil[2] - regard[2]);
        const a = mondeDe(oeil[0] + ((oeil[0] - regard[0]) / l) * 24, 0, oeil[2] + ((oeil[2] - regard[2]) / l) * 24);
        a.y = Math.max(s.y + oeil[1] + 5, fondDe(a.x, a.z) + 5);
        ajouter(a, but);
      }
      rangs.push(pts.length);
      ajouter(mondeDe(oeil[0], oeil[1], oeil[2]), but);
      const n = SITES[i + 1];
      const c = sortie(i).cote;
      const chemin = CHEMINS[s.id];
      const suite = chemin ?? [[c * emprise * 0.72, oeil[1] + 5, oeil[2] * 0.52], [c * (emprise + 7), oeil[1] + 6, 1]];
      suite.forEach((q, k) => {
        const p = mondeDe(q[0], q[1], q[2]);
        p.y = Math.max(p.y, fondDe(p.x, p.z) + 2.4);
        const apres = suite[k + 1];
        // On frôle le monument des yeux, puis on regarde où l'on va.
        const loin = apres ? mondeDe(apres[0], apres[1], apres[2]) : n ? haut(...devant(n, (n.recul ?? 66) + 24), 7) : mondeDe(q[0] * 1.5, q[1] + 6, q[2] - 60);
        const coeur = mondeDe(0, Math.max(6, regard[1] * 0.8), 0);
        const d1 = coeur.sub(p).normalize(), d2 = loin.clone().sub(p).normalize();
        if (q.length === 6) { ajouter(p, mondeDe(q[3], q[4], q[5])); return; }
        pts.push(p);
        this.dirs.push(d1.multiplyScalar(chemin ? 0.15 : k ? 0.55 : 1).add(d2.multiplyScalar(chemin ? 1 : k ? 0.9 : 0.35)).normalize());
      });
      if (n) {
        const o = sortie(i), [bx, bz] = abord(n);
        const p = haut((o.x + bx) / 2, (o.z + bz) / 2, 5.2);
        ajouter(p, haut(...devant(n, (n.recul ?? 66) + 12), 6));
      }
    });
    this.courbe = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.courbe.arcLengthDivisions = (pts.length - 1) * PAR;
    this.cumul = this.courbe.getLengths(this.courbe.arcLengthDivisions);
    this.longueur = this.cumul[this.cumul.length - 1];
    // Les yeux tombent sur un pas des tables : on y lit la place et le regard exacts.
    this.oeils = rangs.map((r) => Math.round(this.cumul[r * PAR] / PAS) * PAS);
    this.tables();
    this.oeils.forEach((o, i) => {
      const q = Math.round(o / PAS), d = pts[rangs[i]].clone().sub(this.tP[q]);
      // Les quelques centimètres d'arrondi se répartissent sur la ligne.
      for (let k = -16; k <= 16; k++) this.tP[q + k]?.addScaledVector(d, Math.exp(-0.5 * (k / 6) ** 2));
      this.tD[q].copy(this.dirs[rangs[i]]);
    });
  }

  /** Un point de la courbe, à cette abscisse. */
  private point(s: number, pos: THREE.Vector3) {
    const c = this.cumul, but = THREE.MathUtils.clamp(s, 0, this.longueur);
    let a = 0, b = c.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (c[m] <= but) a = m;
      else b = m;
    }
    return this.courbe.getPoint((a + (but - c[a]) / Math.max(1e-6, c[b] - c[a])) / (c.length - 1), pos);
  }

  /**
   * La ligne, une fois pour toutes : la place, le regard et l'allure tous les demi-mètres.
   * Le regard suit une courbe lisse d'un repère au suivant, sans s'arrêter à chacun ; l'allure ralentit là où il tourne.
   */
  private tables() {
    const n = Math.ceil(this.longueur / PAS) + 1, S = this.dirs.map((_, i) => this.cumul[i * PAR]), D = this.dirs, k = D.length;
    const pente = D.map((_, i) => {
      const a = Math.max(0, i - 1), b = Math.min(k - 1, i + 1);
      return D[b].clone().sub(D[a]).multiplyScalar(1 / Math.max(0.1, S[b] - S[a]));
    });
    const vise: THREE.Vector3[] = [], brut: number[] = [];
    for (let q = 0, i = 0; q < n; q++) {
      const s = Math.min(this.longueur, q * PAS);
      while (i < k - 2 && s > S[i + 1]) i++;
      const h = Math.max(0.1, S[i + 1] - S[i]), t = THREE.MathUtils.clamp((s - S[i]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
      vise.push(V(0, 0, 0).addScaledVector(D[i], 2 * t3 - 3 * t2 + 1).addScaledVector(pente[i], (t3 - 2 * t2 + t) * h).addScaledVector(D[i + 1], 3 * t2 - 2 * t3).addScaledVector(pente[i + 1], (t3 - t2) * h).normalize());
      this.tP.push(this.point(s, V(0, 0, 0)));
    }
    /** Moyenne pondérée des voisins, sur `large` mètres. */
    const voisins = (q: number, large: number, lire: (i: number, w: number) => void) => {
      const R = Math.ceil((large * 2.6) / PAS);
      for (let d = -R; d <= R; d++) lire(Math.min(n - 1, Math.max(0, q + d)), Math.exp(-0.5 * ((d * PAS) / large) ** 2));
    };
    for (let q = 0; q < n; q++) {
      const d = V(0, 0, 0);
      voisins(q, 4.5, (i, w) => d.addScaledVector(vise[i], w));
      d.normalize();
      // À l'œil, le regard est exact : c'est lui qui recompose l'affiche.
      for (const o of this.oeils) { const e = Math.abs(q * PAS - o); if (e < 12) d.lerp(vise[Math.round(o / PAS)], Math.exp(-0.5 * (e / 3.2) ** 2)).normalize(); }
      this.tD.push(d);
    }
    for (let q = 0; q < n; q++) {
      const a = Math.max(0, q - 1), b = Math.min(n - 1, q + 1), tour = this.tD[a].angleTo(this.tD[b]) / ((b - a) * PAS);
      const loin = Math.min(...this.oeils.map((o) => Math.abs(q * PAS - o)));
      brut.push(Math.min(6 + 9 * THREE.MathUtils.smoothstep(loin, 14, 62), TOUR / Math.max(1e-4, tour)));
    }
    // On ralentit avant le virage, pas dedans.
    const R = Math.round(4 / PAS), bas = brut.map((_, q) => Math.log(Math.min(...brut.slice(Math.max(0, q - R), q + R + 1))));
    for (let q = 0; q < n; q++) { let t = 0, w = 0; voisins(q, 6, (i, p) => { t += bas[i] * p; w += p; }); this.tV.push(Math.exp(t / w)); }
  }

  lire(s: number, pos: THREE.Vector3, dir: THREE.Vector3) {
    const n = this.tP.length, u = THREE.MathUtils.clamp(s, 0, this.longueur) / PAS, i = Math.min(n - 2, Math.floor(u)), f = u - i;
    const f2 = f * f, f3 = f2 * f, a = -0.5 * f3 + f2 - 0.5 * f, b = 1.5 * f3 - 2.5 * f2 + 1, c = -1.5 * f3 + 2 * f2 + 0.5 * f, d = 0.5 * f3 - 0.5 * f2;
    const mettre = (v: THREE.Vector3, t: THREE.Vector3[]) => v.set(0, 0, 0).addScaledVector(t[Math.max(0, i - 1)], a).addScaledVector(t[i], b).addScaledVector(t[i + 1], c).addScaledVector(t[Math.min(n - 1, i + 2)], d);
    mettre(pos, this.tP);
    mettre(dir, this.tD).normalize();
  }

  /** Allure naturelle à cet endroit, en m/s : lente près des merveilles et dans les virages, ample au large. */
  allure(s: number) {
    const u = THREE.MathUtils.clamp(s, 0, this.longueur) / PAS, i = Math.min(this.tV.length - 2, Math.floor(u));
    return this.tV[i] + (this.tV[i + 1] - this.tV[i]) * (u - i);
  }

  /** Abscisse la plus proche d'un point libre, de préférence près de `autour`. */
  proche(p: THREE.Vector3, autour?: number): number {
    const q = V(0, 0, 0), d = V(0, 0, 0);
    let mieux = 0, min = 1e9;
    for (let s = 0; s <= this.longueur; s += 4) {
      this.lire(s, q, d);
      const e = q.distanceTo(p) + (autour === undefined ? 0 : Math.abs(s - autour) * 0.02);
      if (e < min) { min = e; mieux = s; }
    }
    return mieux;
  }

  /** Merveille dont l'œil est le plus près sur la ligne. */
  rang(s: number): number {
    let r = 0;
    this.oeils.forEach((o, i) => { if (Math.abs(o - s) < Math.abs(this.oeils[r] - s)) r = i; });
    return r;
  }
}
