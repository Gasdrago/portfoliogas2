/**
 * Le jardin de la grotte : tout ce qui pousse sur les parois, la voûte et les corniches de Pétra, dedans et dehors.
 * Les pieds sont tirés sur la roche elle-même, puis rangés dans les cellules de la flore.
 */
import * as THREE from 'three';
import { REPERE, jour, paroi, roc, versGrotte, versMonde } from '../grotte';
import { adouci, fondDe, nappe } from '../plan';
import type { Genre } from './coraux';
import type { Flore } from './flore';
import { auCourant, hasard, ici, situer } from './lieux';

const bruit = (x: number, y: number, z: number, f: number, o: number) => nappe((x + z * 0.61) * f + 40 + o, (y - z * 0.37) * f + 90 + o * 3, 2);
/** Accords de couleurs par endroit : la gorge, la salle, le bord de la lumière. */
const ACCORDS = [[0, 4, 3], [1, 5, 2], [3, 4, 0], [2, 1, 5]];

/** Une suite de petites étapes : on en fait quelques-unes par image. */
export function* planterJardin(flore: Flore, roche: THREE.Object3D): Generator<void> {
  const r = hasard(1507), part = Math.max(0.3, flore.part);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3(), m = new THREE.Matrix4();
  const corail = (g: Genre, x: number, y: number, z: number, t: number, c: number, nx: number, ny: number, nz: number) => flore.planter(g, x, y, z, r() * 6.283, t, r() * 0.8, c, r(), nx, ny, nz);

  /** Un pied sur la roche : ce qui y pousse dépend du jour, de la pente et du voisinage. */
  const pied = () => {
    const [lx, lz] = versGrotte(p.x, p.z), ly = p.y - REPERE.y, j = jour(lx, ly, lz), a = r(), b = r();
    if (p.y > -1.2 || ly < 0.4) return;
    // Le lettrage de l'affiche reste nu : rien entre l'œil et la façade ; au-dessus, les lianes s'arrêtent plus haut.
    const devant = lz > -4 && lz < 30 && Math.abs(lx) < 4 + (30 - lz) * 0.62;
    if (devant && ly < 24) return;
    const pend = devant ? ly - 24 : ly * 0.6;
    const gorge = lz > 50 && lz < 112 && Math.abs(lx - 5) < 15;
    const tas = bruit(p.x, p.y, p.z, 0.16, 0) + (gorge ? 0.045 : 0), coin = bruit(p.x, p.y, p.z, 0.05, 7), pres = adouci(0.49, 0.57, tas);
    // Dans la gorge, des teintes chaudes, qui tiennent dans l'ombre bleue.
    const accord = gorge ? [2, 1, 4] : ACCORDS[Math.floor(coin * 3.99) % 4], coul = () => accord[Math.floor(r() ** 1.4 * 3)];
    const lisiere = auCourant(p.x, p.z) < 6 && ly < 14 ? 0.6 : 1;
    if (n.y < -0.25) {
      // La voûte : des lianes, en rideaux au bord des puits, en gerbes ailleurs.
      const rideau = j > 0.45 && ly > 15 ? 0.75 : 0.5 * adouci(0.54, 0.64, coin) * pres;
      if (a < rideau && pend > 1) flore.planter('liane', p.x, p.y, p.z, r() * 6.283, Math.min(pend, (2.2 + 6.5 * b * b) * (j > 0.45 ? 1.25 : 0.9)), r() * 0.8, coin > 0.66 && j < 0.4 ? 1 : 0, r(), n.x, n.y, n.z);
      else if (a > 0.9 && ly < 20) corail('gorgone', p.x, p.y, p.z, 0.8 + 0.9 * b, coul(), n.x, n.y, n.z);
      return;
    }
    if (a > 0.02 + 0.98 * Math.max(pres, j * 0.8 * adouci(0.36, 0.52, tas))) return;
    const c = r();
    if (n.y > 0.45) {
      // Corniches et replats : prairie au jour, coraux dans l'ombre.
      if (c < 0.25 + 0.4 * j) for (let k = 0; k < 3; k++) flore.planter('algue', p.x + (r() - 0.5) * 0.7, p.y - 0.05, p.z + (r() - 0.5) * 0.7, r() * 6.283, (0.6 + 0.8 * r()) * lisiere, r() * 0.8, r() < 0.75 ? 3 : 4, r(), n.x, n.y, n.z);
      else if (c < 0.55) corail('branchu', p.x, p.y - 0.05, p.z, (0.6 + 0.8 * b) * lisiere, coul(), n.x, n.y, n.z);
      else if (c < 0.62) corail('tubes', p.x, p.y - 0.05, p.z, (0.7 + 0.8 * b) * lisiere, coul(), n.x * 0.4, 1, n.z * 0.4);
      else if (c < 0.86) corail('anemone', p.x, p.y, p.z, 0.35 + 0.4 * b, 6 + Math.floor(coin * 2.99), n.x, n.y, n.z);
      else corail('cerveau', p.x, p.y - 0.1, p.z, 0.3 + 0.5 * b, coul(), n.x, n.y, n.z);
      return;
    }
    // Parois : éventails en travers du courant, coraux en étagère, algues au bord de la lumière.
    if (j > 0.35 && c < 0.5) {
      if (c < 0.14 && ly > 7 && pend > 1) flore.planter('liane', p.x, p.y, p.z, r() * 6.283, Math.min(pend, 1.6 + 3.6 * b), r() * 0.8, 0, r(), n.x, n.y, n.z);
      else flore.planter('algue', p.x, p.y, p.z, r() * 6.283, (0.7 + 0.8 * b) * lisiere, r() * 0.8, r() < 0.75 ? 3 : 0, r(), n.x, n.y + 0.4, n.z);
    } else if (c < 0.36) corail('gorgone', p.x - n.x * 0.05, p.y, p.z - n.z * 0.05, (0.9 + 1.5 * b) * lisiere, coul(), n.x, n.y + 0.35, n.z);
    else if (c < 0.62 && ly > 2) corail('table', p.x - n.x * 0.15, p.y - 0.2, p.z - n.z * 0.15, (0.6 + 0.9 * b) * lisiere, coul(), n.x * 0.25, 1, n.z * 0.25);
    else if (c < 0.76) corail('branchu', p.x, p.y, p.z, (0.5 + 0.6 * b) * lisiere, coul(), n.x, n.y + 0.3, n.z);
    else if (c < 0.97) corail('anemone', p.x, p.y, p.z, 0.3 + 0.35 * b, 6 + Math.floor(coin * 2.99), n.x, n.y, n.z);
    else corail('tubes', p.x, p.y, p.z, 0.6 + 0.6 * b, coul(), n.x * 0.7, n.y + 0.8, n.z * 0.7);
  };

  roche.updateWorldMatrix(true, true);
  const pieces: THREE.Mesh[] = [];
  roche.traverse((o) => { if ((o as THREE.Mesh).isMesh) pieces.push(o as THREE.Mesh); });
  for (const q of pieces) {
    const pos = q.geometry.attributes.position, ix = q.geometry.index!;
    m.copy(q.matrixWorld);
    let reste = 0;
    for (let t = 0; t < ix.count; t += 3) {
      if (t % 1536 === 0) yield;
      A.fromBufferAttribute(pos, ix.getX(t)).applyMatrix4(m); B.fromBufferAttribute(pos, ix.getX(t + 1)).applyMatrix4(m).sub(A); D.fromBufferAttribute(pos, ix.getX(t + 2)).applyMatrix4(m).sub(A);
      n.crossVectors(B, D);
      const aire = n.length() / 2;
      if (!aire) continue;
      n.multiplyScalar(0.5 / aire);
      // Les pieds se serrent par taches ; entre elles, la roche reste nue.
      reste += aire * 1.15 * part;
      while (reste > r()) {
        reste -= 1;
        let u = r(), v = r();
        if (u + v > 1) { u = 1 - u; v = 1 - v; }
        p.copy(A).addScaledVector(B, u).addScaledVector(D, v);
        pied();
      }
      if (reste < 0) reste = 0;
    }
  }

  // Le fond : une forêt de varech dans chaque puits de lumière, un tapis au pied des parois.
  const tige = (lx: number, lz: number, h: number) => {
    const [x, z] = versMonde(lx, lz);
    if (auCourant(x, z) < 2.6) return;
    const k = 3 + Math.floor(r() * 3);
    for (let s = 0; s < k; s++) {
      const a = r() * 6.283, e = 0.5 * r(), px = x + Math.cos(a) * e, pz = z + Math.sin(a) * e;
      flore.planter('varech', px, fondDe(px, pz) - 0.15, pz, r() * 6.283, h * (0.55 + 0.45 * r()), r() * 0.7, 1.2 + 0.5 * r(), r(), Math.cos(a) * (0.4 + r()), 1, Math.sin(a) * (0.4 + r()));
    }
  };
  for (let k = 0; k < 15 * Math.max(part, 0.6); k++) { const a = k * 2.399, d = 2 + 7.5 * Math.sqrt((k + 0.5) / 15); tige(26 + Math.cos(a) * d, 31 + Math.sin(a) * d, 13 + 5 * r()); }
  for (let k = 0; k < 6; k++) { const a = k * 2.399, d = 3.6 * Math.sqrt((k + 0.5) / 6); tige(-21 + Math.cos(a) * d, 37 + Math.sin(a) * d, 12 + 4 * r()); }
  for (let k = 0; k < 16000 * part; k++) {
    if (k % 256 === 0) yield;
    const lx = -44 + 90 * r(), lz = 8 + 96 * r(), [x, z] = versMonde(lx, lz);
    roc(x, z);
    const d = paroi.dedans, a = r(), b = r();
    if (d < 0.3) continue;
    situer(x, z);
    if (ici.axe) continue;
    const j = jour(lx, 1, lz), pres = adouci(0.42, 0.6, nappe(x * 0.17 + 3, z * 0.17 + 61, 2)), bord = 1 - adouci(1.5, 5, d);
    if (a > Math.max(bord * 0.9, j, 0.75 * pres) * (0.12 + 0.88 * pres)) continue;
    const y = fondDe(x, z), route = adouci(1, 4, auCourant(x, z)), t = 0.6 + 0.4 * route;
    // Rien de haut dans le champ de l'affiche ni autour de son œil.
    const haut = Math.hypot(lx, lz - 30) > 7 && !(lz < 30 && Math.abs(lx) < 5 + (30 - lz) * 0.62) && route > 0.5;
    if (b < 0.7) flore.planter('algue', x, y - 0.04, z, r() * 6.283, (haut ? 0.8 + 1.2 * r() : 0.35 + 0.3 * r()) * t, r() * 0.45, r() < 0.62 ? 3 : r() < 0.6 ? 4 : 1, r(), 0, 1, 0);
    else if (b < 0.8) flore.planter('herbe', x, y - 0.04, z, r() * 6.283, 0.8 + 0.7 * r(), r(), 0, r(), 0, 1, 0);
    else if (b < 0.85) corail('anemone', x, y, z, 0.35 + 0.35 * r(), 6 + Math.floor(r() * 3), 0, 1, 0);
    else if (b < 0.9) corail('branchu', x, y - 0.05, z, (0.5 + 0.7 * r()) * t, 3 + Math.floor(r() * 3), 0, 1, 0);
    else if (b < 0.95 && haut) corail('gorgone', x, y - 0.05, z, 1 + 1.3 * r(), Math.floor(r() * 5), 0, 1, 0);
    else if (b < 0.975 && haut) corail('tubes', x, y - 0.05, z, 0.7 + 0.7 * r(), Math.floor(r() * 5), 0, 1, 0);
    else if (b < 0.98 && haut) corail('tonneau', x, y - 0.1, z, 0.7 + 0.7 * r(), 6, 0, 1, 0);
  }
  flore.clore();
}
