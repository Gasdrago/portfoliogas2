/** Outils de modelage des animaux : corps en sections, nageoires en voile, sans fichier à charger. */
import * as THREE from 'three';

export type V = [number, number, number];

export class Corps {
  p: number[] = []; v: number[] = []; i: number[] = [];
  /** aV : libre selon l'animal (partie, position dans la partie…). */
  pt(p: V, v: [number, number, number, number]) { this.p.push(...p); this.v.push(...v); return this.p.length / 3 - 1; }
  /** Surface à deux paramètres (0 à 1). `boucle` : le premier paramètre se referme. */
  voile(nu: number, nv: number, f: (u: number, w: number) => V, v: (u: number, w: number) => [number, number, number, number], boucle = false, retourne = false) {
    const m = boucle ? nu : nu + 1, o = this.p.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < m; i++) this.pt(f(i / nu, j / nv), v(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = o + j * m + i, b = o + j * m + ((i + 1) % m), c = a + m, d = b + m;
      if (retourne) this.i.push(a, c, b, b, c, d);
      else this.i.push(a, b, c, b, d, c);
    }
  }
  tri(a: number, b: number, c: number) { this.i.push(a, b, c); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('aV', new THREE.Float32BufferAttribute(this.v, 4));
    g.setIndex(this.i);
    g.computeVertexNormals();
    return g;
  }
}

/** Lit une courbe donnée par points, en douceur. */
export const courbe = (pts: [number, number][]) => (x: number) => {
  let k = 0;
  while (k < pts.length - 2 && x > pts[k + 1][0]) k++;
  const [x0, a] = pts[k], [x1, b] = pts[k + 1], l = pts[Math.max(0, k - 1)], n = pts[Math.min(pts.length - 1, k + 2)];
  const t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0))), h = x1 - x0;
  const ma = k ? ((b - l[1]) / (x1 - l[0])) * h : b - a, mb = k < pts.length - 2 ? ((n[1] - a) / (n[0] - x0)) * h : b - a;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * ma + (3 * t2 - 2 * t3) * b + (t3 - t2) * mb;
};
