/** Le courant : une seule ligne qui descend de la surface et relie les treize merveilles, en passant par chaque œil. */
import * as THREE from 'three';
import { ARRIVEES, CHEMINS } from './chemins';
import { SITES, abord, devant, fondDe, sortie } from './plan';
import type { Merveille } from './types';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PAR = 40;
/** Recul du seuil, derrière le premier œil. */
export const SEUIL = 30;

export class Parcours {
  longueur: number;
  /** Abscisse de chaque œil, dans l'ordre du plan. */
  oeils: number[] = [];
  private courbe: THREE.CatmullRomCurve3;
  private dirs: THREE.Vector3[] = [];
  private cumul: number[];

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
    this.oeils = rangs.map((r) => this.cumul[r * PAR]);
  }

  lire(s: number, pos: THREE.Vector3, dir: THREE.Vector3) {
    const c = this.cumul, but = THREE.MathUtils.clamp(s, 0, this.longueur);
    let a = 0, b = c.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (c[m] <= but) a = m;
      else b = m;
    }
    const t = (a + (but - c[a]) / Math.max(1e-6, c[b] - c[a])) / (c.length - 1);
    this.courbe.getPoint(t, pos);
    const n = this.dirs.length - 1, u = t * n, i = Math.min(n - 1, Math.floor(u)), f = u - i;
    const D = this.dirs, e = f * f * (3 - 2 * f);
    dir.copy(D[i]).lerp(D[i + 1], e).normalize();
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
