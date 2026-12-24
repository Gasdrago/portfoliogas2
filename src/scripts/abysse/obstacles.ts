/** On ne traverse ni la pierre ni le sable : les monuments sont réduits à une grille de cellules pleines. */
import * as THREE from 'three';
import { surLeLac } from './grotte';
import type { SitePose } from './monde';
import { MONDE, fondDe } from './plan';
import type { Bloc } from './rochers';

const C = 0.8;

interface Grille { inv: THREE.Matrix4; mat: THREE.Matrix4; min: THREE.Vector3; n: [number, number, number]; plein: Uint8Array; centre: THREE.Vector3; rayon: number }

export class Obstacles {
  private grilles = new Map<string, Grille>();
  private cases = new Map<number, Bloc[]>();

  constructor(blocs: Bloc[]) {
    for (const b of blocs) {
      if (b.r < 0.9) continue;
      const i0 = Math.floor((b.x - b.r - 1) / 16), i1 = Math.floor((b.x + b.r + 1) / 16), j0 = Math.floor((b.z - b.r - 1) / 16), j1 = Math.floor((b.z + b.r + 1) / 16);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const k = i * 1000 + j;
        this.cases.get(k)?.push(b) ?? this.cases.set(k, [b]);
      }
    }
  }

  private enCours = new Map<string, Promise<void>>();

  /** `doux` : le calcul s'étale sur plusieurs images, pour ne pas figer la nage. */
  ajouter(id: string, p: SitePose, doux = false): Promise<void> {
    if (this.grilles.has(id)) return Promise.resolve();
    let c = this.enCours.get(id);
    if (!c) this.enCours.set(id, c = this.remplir(id, p, doux));
    return c;
  }

  private async remplir(id: string, p: SitePose, doux: boolean) {
    // Laisse d'abord s'inscrire la demande : tout ce qui suit peut s'interrompre.
    await Promise.resolve();
    let debut = performance.now();
    p.groupe.updateMatrixWorld(true);
    const inv = p.groupe.matrixWorld.clone().invert();
    const boite = new THREE.Box3();
    const objets: { m: THREE.Mesh; l: THREE.Matrix4 }[] = [];
    p.groupe.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.layers.isEnabled(0)) return;
      m.geometry.computeBoundingBox();
      const im = m as THREE.InstancedMesh;
      // Une pièce répétée compte à chaque place où elle est posée.
      for (let i = 0; i < (im.isInstancedMesh ? im.count : 1); i++) {
        const l = inv.clone().multiply(m.matrixWorld);
        if (im.isInstancedMesh) l.multiply((im.getMatrixAt(i, M), M));
        boite.union(m.geometry.boundingBox!.clone().applyMatrix4(l));
        objets.push({ m, l });
      }
    });
    if (boite.isEmpty()) { this.enCours.delete(id); return; }
    const n = boite.getSize(new THREE.Vector3()).toArray().map((x) => Math.ceil(x / C) + 1) as [number, number, number];
    const plein = new Uint8Array(n[0] * n[1] * n[2]);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (const { m, l } of objets) {
      const pos = m.geometry.attributes.position, ix = m.geometry.index;
      const nb = ix ? ix.count : pos.count;
      for (let t = 0; t < nb; t += 3) {
        if (doux && t % 768 === 0 && performance.now() - debut > 4) {
          await new Promise(requestAnimationFrame);
          debut = performance.now();
        }
        a.fromBufferAttribute(pos, ix ? ix.getX(t) : t).applyMatrix4(l);
        b.fromBufferAttribute(pos, ix ? ix.getX(t + 1) : t + 1).applyMatrix4(l);
        c.fromBufferAttribute(pos, ix ? ix.getX(t + 2) : t + 2).applyMatrix4(l);
        const k = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), a.distanceTo(c)) / (C * 0.8));
        for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) {
          const p1 = u / k, p2 = v / k, p0 = 1 - p1 - p2;
          const x = Math.floor((a.x * p0 + b.x * p1 + c.x * p2 - boite.min.x) / C), y = Math.floor((a.y * p0 + b.y * p1 + c.y * p2 - boite.min.y) / C), z = Math.floor((a.z * p0 + b.z * p1 + c.z * p2 - boite.min.z) / C);
          plein[(y * n[2] + z) * n[0] + x] = 1;
        }
      }
    }
    // Déchargé entre-temps : on l'oublie.
    if (!this.enCours.delete(id)) return;
    this.grilles.set(id, {
      inv, mat: p.groupe.matrixWorld.clone(), min: boite.min.clone(), n, plein,
      centre: boite.getCenter(new THREE.Vector3()).applyMatrix4(p.groupe.matrixWorld), rayon: boite.getSize(new THREE.Vector3()).length() / 2,
    });
  }

  oublier(id: string) { this.grilles.delete(id); this.enCours.delete(id); }

  /** Écarte un point de ce qui l'entoure. Vrai si on a touché quelque chose. */
  pousser(p: THREE.Vector3, r = 0.7): boolean {
    let touche = false;
    for (const b of this.cases.get(Math.floor(p.x / 16) * 1000 + Math.floor(p.z / 16)) ?? []) {
      const dx = p.x - b.x, dy = p.y - b.y, dz = p.z - b.z, d = Math.hypot(dx, dy, dz) || 1;
      const m = b.r + r;
      if (d < m) { p.set(b.x + (dx / d) * m, b.y + (dy / d) * m, b.z + (dz / d) * m); touche = true; }
    }
    for (const g of this.grilles.values()) {
      if (p.distanceTo(g.centre) > g.rayon + r) continue;
      const q = L.copy(p).applyMatrix4(g.inv).sub(g.min);
      for (let tour = 0; tour < 4; tour++) {
        let pire = 0;
        P.set(0, 0, 0);
        const i0 = Math.floor((q.x - r) / C), i1 = Math.floor((q.x + r) / C), j0 = Math.floor((q.y - r) / C), j1 = Math.floor((q.y + r) / C), k0 = Math.floor((q.z - r) / C), k1 = Math.floor((q.z + r) / C);
        for (let j = Math.max(0, j0); j <= Math.min(g.n[1] - 1, j1); j++) for (let k = Math.max(0, k0); k <= Math.min(g.n[2] - 1, k1); k++) for (let i = Math.max(0, i0); i <= Math.min(g.n[0] - 1, i1); i++) {
          if (!g.plein[(j * g.n[2] + k) * g.n[0] + i]) continue;
          const dx = q.x - THREE.MathUtils.clamp(q.x, i * C, (i + 1) * C), dy = q.y - THREE.MathUtils.clamp(q.y, j * C, (j + 1) * C), dz = q.z - THREE.MathUtils.clamp(q.z, k * C, (k + 1) * C);
          const d = Math.hypot(dx, dy, dz);
          if (d >= r) continue;
          const e = r - d;
          if (e > pire) {
            pire = e;
            if (d > 1e-4) P.set(dx / d, dy / d, dz / d).multiplyScalar(e);
            else P.set(q.x - (i + 0.5) * C, q.y - (j + 0.5) * C + 0.01, q.z - (k + 0.5) * C).normalize().multiplyScalar(C);
          }
        }
        if (!pire) break;
        touche = true;
        q.add(P);
      }
      p.copy(q.add(g.min).applyMatrix4(g.mat));
    }
    const bas = fondDe(p.x, p.z) + 1.1;
    if (p.y < bas) { p.y = bas; touche = true; }
    // Sur le lac seulement, on sort la tête de l'eau.
    p.y = Math.min(p.y, surLeLac(p.x, p.z, 1) ? 1.5 : -0.8);
    p.x = THREE.MathUtils.clamp(p.x, MONDE.x0 + 12, MONDE.x1 - 12);
    p.z = THREE.MathUtils.clamp(p.z, MONDE.z0 + 12, MONDE.z1 - 12);
    return touche;
  }
}
const L = new THREE.Vector3();
const P = new THREE.Vector3();
const M = new THREE.Matrix4();
