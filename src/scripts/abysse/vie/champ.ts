/**
 * Une espèce, semée par cellules. Les plants visibles sont recopiés, du plus proche au plus lointain, dans un tampon
 * réservé d'avance : un seul appel de dessin par niveau de détail, quel que soit le nombre de cellules.
 * Au loin, l'espèce se raréfie : chaque plant a un rang, et le shader le fait rétrécir avant qu'on le retire.
 */
import * as THREE from 'three';

/** Nombres par plant : iA (pied, rotation), iB (taille, rang, variante, phase), iC (normale du sol, libre). */
export const F = 12;

export interface Portee {
  /** Jusque-là, tout est dessiné. */
  plein: number;
  /** Au-delà, plus rien. */
  fin: number;
  /** Part restante juste avant de disparaître. */
  reste: number;
}
/** À garder identique à `part()` dans lumiere.ts. */
const part = (p: Portee, d: number) => {
  const a = Math.min(1, Math.max(0, (d - p.plein) / (p.fin * 0.8 - p.plein)));
  const b = Math.min(1, Math.max(0, (d - p.fin * 0.8) / (p.fin * 0.2)));
  return (1 + (p.reste - 1) * Math.sqrt(a)) * (1 - b);
};

export interface Lot { t: Float32Array; n: number }

export class Champ {
  readonly mailles: THREE.Mesh[] = [];
  private tampons: THREE.InstancedInterleavedBuffer[] = [];
  private n: number[] = [];

  /** `jusque` : distance où chaque niveau de détail laisse la place au suivant. `dense` : part gardée partout, selon la machine. */
  constructor(scene: THREE.Scene, geos: THREE.BufferGeometry[], private jusque: number[], private mat: THREE.ShaderMaterial, private portee: Portee, private max: number[], private rayon: number, private haut: number, private dense = 1) {
    this.plein = dense;
    this.places = max;
    mat.uniforms.uPart.value = dense;
    geos.forEach((geo, i) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = geo.index;
      for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
      const b = new THREE.InstancedInterleavedBuffer(new Float32Array(max[i] * F), F);
      b.setUsage(THREE.DynamicDrawUsage);
      ['iA', 'iB', 'iC'].forEach((k, j) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, j * 4)));
      g.instanceCount = 0;
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.visible = false;
      scene.add(m);
      this.mailles.push(m);
      this.tampons.push(b);
      this.n.push(0);
    });
  }

  private plein: number;
  private places: number[];
  /** Éclaircit l'espèce quand la machine peine : les derniers rangs rentrent dans le sol. */
  eclaircir(k: number) { this.dense = this.mat.uniforms.uPart.value = this.plein * k; this.max = this.places.map((n) => Math.ceil(n * k)); }

  debut() { this.n.fill(0); }

  /** Ajoute les plants d'une cellule que la caméra peut voir. */
  ajouter(l: Lot, c: THREE.Vector3, plans: THREE.Plane[], marge: number) {
    const { t, n } = l, { jusque, max, portee, dense } = this, dernier = jusque.length;
    for (let k = 0, o = 0; k < n; k++, o += F) {
      const x = t[o], y = t[o + 1], z = t[o + 2], e = t[o + 4];
      const d = Math.hypot(x - c.x, z - c.z);
      if (t[o + 5] >= part(portee, d - marge) * dense) continue;
      const cy = y + this.haut * e * 0.5, r = this.rayon * e + Math.abs(this.haut) * e * 0.5 + marge;
      let vu = true;
      for (let q = 0; q < 4 && vu; q++) {
        const p = plans[q].normal;
        vu = p.x * x + p.y * cy + p.z * z + plans[q].constant > -r;
      }
      if (!vu) continue;
      const reel = Math.hypot(d, Math.max(0, c.y - y - this.haut * e));
      let i = 0;
      // Niveau trop loin, ou déjà plein : le suivant prend le relais, rien ne disparaît au premier plan.
      while (i < dernier && (reel > jusque[i] || this.n[i] >= max[i])) i++;
      if (this.n[i] >= max[i]) continue;
      const a = this.tampons[i].array as Float32Array;
      let w = this.n[i]++ * F;
      for (let q = 0; q < F; q++) a[w++] = t[o + q];
    }
  }

  fin() {
    this.mailles.forEach((m, i) => {
      const n = this.n[i], b = this.tampons[i];
      m.visible = n > 0;
      (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
      if (!n) return;
      b.clearUpdateRanges();
      b.addUpdateRange(0, n * F);
      b.needsUpdate = true;
    });
  }

  get total() { return this.n; }
}
