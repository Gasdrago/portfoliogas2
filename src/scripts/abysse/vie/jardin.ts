/**
 * Le jardin de Pétra. Sous la ligne d'eau, coraux et anémones de l'arche et du lac ; au-dessus, fougères, palmiers,
 * bananiers et buissons en fleurs sur les rives, lianes au bord du ciel, nénuphars sur les hauts-fonds.
 * Les pieds sont tirés sur la roche elle-même, puis rangés dans les cellules de la flore.
 */
import * as THREE from 'three';
import { ILOTS, REPERE, SALLE, jour, versGrotte } from '../grotte';
import { adouci, nappe } from '../plan';
import type { Genre } from './coraux';
import type { Flore } from './flore';
import { auCourant, hasard } from './lieux';

const bruit = (x: number, y: number, z: number, f: number, o: number) => nappe((x + z * 0.61) * f + 40 + o, (y - z * 0.37) * f + 90 + o * 3, 2);
/** Accords de couleurs par endroit : la gorge, la salle, le bord de la lumière. */
const ACCORDS = [[0, 4, 3], [1, 5, 2], [3, 4, 0], [2, 1, 5]];
/** Les palmiers : place et hauteur. Trois sur les îlots, les autres sur les rives, où la façade reste dégagée. */
const PALMIERS = [[ILOTS[0][0] - 0.5, ILOTS[0][1] + 0.2, 7.5], [ILOTS[1][0] + 0.4, ILOTS[1][1], 8.5], [ILOTS[3][0] + 0.3, ILOTS[3][1], 6.5], [-35, 41, 10], [-31, 53, 8], [-20, 71, 9], [21, 72, 9.5], [36, 50, 10.5], [38, 36, 8], [-37, 27, 9]];

/** Une suite de petites étapes : on en fait quelques-unes par image. `fleurs` recueille ce qui attire les colibris. */
export function* planterJardin(flore: Flore, roche: THREE.Object3D, fleurs: THREE.Vector3[]): Generator<void> {
  const r = hasard(1507), part = Math.max(0.3, flore.part);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3(), m = new THREE.Matrix4();
  const plante = (e: Parameters<Flore['planter']>[0], t: number, v = 0, enfonce = 0.05, rang = r() * 0.8) => flore.planter(e, p.x - n.x * enfonce, p.y - n.y * enfonce, p.z - n.z * enfonce, r() * 6.283, t, rang, v, r(), n.x, n.y, n.z);
  /** Sous l'eau, rien ne dépasse : la taille s'arrête à la surface. */
  const corail = (g: Genre, t: number, c: number, nx = n.x, ny = n.y, nz = n.z) => flore.planter(g, p.x - n.x * 0.05, p.y - n.y * 0.05, p.z - n.z * 0.05, r() * 6.283, Math.min(t, -p.y * 0.55), r() * 0.8, c, r(), nx, ny, nz);
  const palmes = PALMIERS.map(([x, z, h]) => ({ x, z, h, d: 9, p: new THREE.Vector3() }));

  /** Sous l'eau, dans l'arche et le lac : comme sur un tombant. */
  const noye = (lx: number, lz: number) => {
    const a = r(), b = r(), c = r(), j = jour(lx, p.y - REPERE.y, lz), gorge = lz > 58 && lz < 118 && Math.abs(lx - 5) < 17;
    const tas = bruit(p.x, p.y, p.z, 0.16, 0) + (gorge ? 0.05 : 0), coin = bruit(p.x, p.y, p.z, 0.05, 7), pres = adouci(0.49, 0.57, tas);
    // Des nénuphars là où le fond affleure.
    if (p.y > -2.6 && p.y < -0.5 && n.y > 0.5 && lz > 14 && adouci(0.47, 0.53, bruit(p.x, 0, p.z, 0.11, 21)) > a && b < 0.34 && auCourant(p.x, p.z) > 3.2 && !(Math.abs(lx) < 9 && lz < 34)) {
      const y = p.y; p.y = 0.01; plante('nenuphar', 1.1 + 0.9 * c, r() < 0.6 ? 1 : 3, 0); p.y = y;
      return;
    }
    if (a > 0.02 + 0.98 * Math.max(pres, 0.5 * j * adouci(0.4, 0.55, tas)) || (Math.abs(lx) < 15 && lz < 30 && p.y > -3.5)) return;
    const accord = gorge ? [2, 1, 4] : ACCORDS[Math.floor(coin * 3.99) % 4], coul = () => accord[Math.floor(r() ** 1.4 * 3)], libre = auCourant(p.x, p.z) < 5 ? 0.6 : 1;
    if (n.y < -0.25) { if (a < 0.4) corail('gorgone', 0.8 + 0.9 * b, coul()); return; }
    if (n.y > 0.5) {
      if (c < 0.4) for (let k = 0; k < 3; k++) flore.planter('algue', p.x + (r() - 0.5) * 0.7, p.y - 0.05, p.z + (r() - 0.5) * 0.7, r() * 6.283, Math.min(0.6 + 0.8 * r(), -p.y - 0.2) * libre, r() * 0.8, r() < 0.75 ? 3 : 4, r(), n.x, n.y, n.z);
      else if (c < 0.62) corail('branchu', (0.6 + 0.8 * b) * libre, coul());
      else if (c < 0.7) corail('tubes', (0.7 + 0.8 * b) * libre, coul(), n.x * 0.4, 1, n.z * 0.4);
      else if (c < 0.88) corail('anemone', 0.35 + 0.4 * b, 6 + Math.floor(coin * 2.99));
      else corail('cerveau', 0.3 + 0.5 * b, coul());
    } else if (c < 0.4) corail('gorgone', (0.8 + 1.2 * b) * libre, coul(), n.x, n.y + 0.35, n.z);
    else if (c < 0.6) corail('table', (0.6 + 0.8 * b) * libre, coul(), n.x * 0.25, 1, n.z * 0.25);
    else if (c < 0.74) corail('branchu', (0.5 + 0.6 * b) * libre, coul(), n.x, n.y + 0.3, n.z);
    else if (c < 0.95) corail('anemone', 0.3 + 0.35 * b, 6 + Math.floor(coin * 2.99));
    else corail('tubes', 0.6 + 0.6 * b, coul(), n.x * 0.7, n.y + 0.8, n.z * 0.7);
  };

  const fleurit = (t: number) => {
    plante('fleuri', t, Math.floor(bruit(p.x, p.y, p.z, 0.13, 33) * 9.99) % 4);
    if (p.y < 14) fleurs.push(new THREE.Vector3(p.x + n.x * t * 0.62, p.y + n.y * t * 0.5 + 0.2, p.z + n.z * t * 0.62));
  };
  /** À l'air. */
  const sec = (lx: number, lz: number) => {
    // La façade reste nue ; au-dessus d'elle, les lianes s'arrêtent avant le fronton.
    const devant = lz < 30 && Math.abs(lx) < 6 + (30 - lz) * 0.55;
    if (devant && p.y < 24.5) return;
    const voie = auCourant(p.x, p.z), a = r(), b = r(), c = r(), l = Math.hypot((lx - SALLE.x) / SALLE.rx, (lz - SALLE.z) / SALLE.rz);
    const tas = bruit(p.x, p.y, p.z, 0.14, 0), pres = adouci(0.40, 0.55, tas), coin = bruit(p.x, p.y, p.z, 0.07, 7);
    if (n.y > 0.5) {
      for (const q of palmes) { const d = Math.hypot(lx - q.x, lz - q.z); if (d < q.d && p.y < 6) { q.d = d; q.p.copy(p); } }
      if (voie < 2) return;
      const bas = voie < 4.5 ? 0.6 : 1, rive = p.y < 7;
      // Sur les rives, un fourré : grandes feuilles derrière, fougères et fleurs devant.
      if (a > (rive ? 0.62 : 0.5) * (0.3 + 0.7 * pres)) return;
      if (c < 0.3) plante('fougere', (0.75 + 0.9 * b) * bas);
      else if (c < 0.5) fleurit((0.8 + 0.8 * b) * bas);
      else if (c < 0.68) plante('monstera', (1 + 1 * b) * bas);
      else if (c < 0.76 && bas === 1) plante('bananier', rive ? 2 + 1.7 * b : 1.4 + b);
      else for (let k = 0; k < 2; k++) { const x = p.x, z = p.z; p.x += (r() - 0.5) * 0.9; p.z += (r() - 0.5) * 0.9; plante('herbe', 0.45 + 0.5 * r()); p.x = x; p.z = z; }
      return;
    }
    const pend = devant ? p.y - 24 : p.y - (l > 0.8 ? 0.8 : 5.5);
    if (n.y < -0.2) {
      // Le bord du ciel : des rideaux de lianes, quelques bougainvillées ; ailleurs, la voûte reste minérale.
      const bord = adouci(24, 29, p.y);
      if (a < 0.05 * pres + 0.6 * bord * adouci(0.38, 0.5, coin) && pend > 1.5) plante('liane', Math.min(pend, 2.5 + (4 + 9 * bord) * b * b), coin > 0.56 ? 2 : 0);
      return;
    }
    // Les parois : des touffes sur les corniches, qui retombent.
    if (a > 0.32 * pres + 0.05) return;
    if (c < 0.42) plante('fougere', 0.5 + 0.7 * b);
    else if (c < 0.6 && pend > 1.5) plante('liane', Math.min(pend, 1.8 + 5 * b * b), coin > 0.56 ? 2 : 0);
    else if (c < 0.78) fleurit(0.6 + 0.6 * b);
    else if (c < 0.9) plante('monstera', 0.8 + 0.7 * b);
    else plante('herbe', 0.4 + 0.4 * b);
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
      reste += aire * part * (A.y > 0 ? (n.y > 0.5 ? 2.6 : 1.1) : 0.9);
      while (reste > r()) {
        reste -= 1;
        let u = r(), v = r();
        if (u + v > 1) { u = 1 - u; v = 1 - v; }
        p.copy(A).addScaledVector(B, u).addScaledVector(D, v);
        const [lx, lz] = versGrotte(p.x, p.z);
        if (p.y > 0.12) sec(lx, lz); else if (p.y < -0.5) noye(lx, lz);
      }
      if (reste < 0) reste = 0;
    }
  }
  n.set(0, 1, 0);
  for (const q of palmes) if (q.d < 2.5) { p.copy(q.p); plante('palmier', q.h, 0, 0.1, 0); for (let k = 0; k < 3; k++) { const a = k * 2.1 + r(); p.set(q.p.x + Math.cos(a) * 0.7, q.p.y - 0.15, q.p.z + Math.sin(a) * 0.7); plante('fougere', 0.7 + 0.5 * r(), 0, 0.05, 0.1); } }
  flore.clore();
}
