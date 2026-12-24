/** Le sol, découpé en dalles pour ne dessiner que ce qu'on voit. */
import * as THREE from 'three';
import { hauteur } from './plan';

export const terrain = (mat: THREE.Material, x0: number, z0: number, x1: number, z1: number, pas: number): THREE.Group => {
  const g = new THREE.Group();
  const nx = Math.round((x1 - x0) / pas), nz = Math.round((z1 - z0) / pas);
  // Une rangée de plus autour, pour des normales continues entre dalles.
  const h = new Float32Array((nx + 3) * (nz + 3));
  for (let j = -1; j <= nz + 1; j++) for (let i = -1; i <= nx + 1; i++) h[(j + 1) * (nx + 3) + i + 1] = hauteur(x0 + i * pas, z0 + j * pas);
  const H = (i: number, j: number) => h[(j + 1) * (nx + 3) + i + 1];
  const N = 48;
  for (let cj = 0; cj < nz; cj += N) for (let ci = 0; ci < nx; ci += N) {
    const a = Math.min(N, nx - ci), b = Math.min(N, nz - cj);
    const pos = new Float32Array((a + 1) * (b + 1) * 3), nor = new Float32Array(pos.length), col = new Float32Array((a + 1) * (b + 1) * 4);
    let k = 0;
    for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++, k++) {
      const x = ci + i, z = cj + j;
      pos.set([x0 + x * pas, H(x, z), z0 + z * pas], k * 3);
      const gx = H(x - 1, z) - H(x + 1, z), gz = H(x, z - 1) - H(x, z + 1), l = Math.hypot(gx, 2 * pas, gz);
      nor.set([gx / l, (2 * pas) / l, gz / l], k * 3);
      // Creux légèrement assombris.
      const c = (H(x - 1, z) + H(x + 1, z) + H(x, z - 1) + H(x, z + 1)) / 4 - H(x, z);
      col.set([1, 1, 1, Math.min(1, Math.max(0.45, 0.95 - c * 0.5))], k * 4);
    }
    const idx = new Uint16Array(a * b * 6);
    k = 0;
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) {
      const p = j * (a + 1) + i;
      idx.set([p, p + a + 1, p + 1, p + 1, p + a + 1, p + a + 2], k);
      k += 6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    g.add(new THREE.Mesh(geo, mat));
  }
  return g;
};
