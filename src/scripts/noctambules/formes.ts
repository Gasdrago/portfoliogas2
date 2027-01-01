/** Le robot et la lampe, tournés et assemblés en code. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COTES } from './robots';

type P = [number, number];

/** Profil avec arrondis : chaque sommet peut porter un rayon de congé. */
function profil(pts: [number, number, number?][], pas = 6): THREE.Vector2[] {
  const r: THREE.Vector2[] = [];
  pts.forEach(([x, y, c = 0], i) => {
    const a = pts[i - 1], b = pts[i + 1];
    if (!c || !a || !b) { r.push(new THREE.Vector2(x, y)); return; }
    const p = new THREE.Vector2(x, y), u = new THREE.Vector2(a[0] - x, a[1] - y).normalize().multiplyScalar(c).add(p), v = new THREE.Vector2(b[0] - x, b[1] - y).normalize().multiplyScalar(c).add(p);
    for (let k = 0; k <= pas; k++) {
      const t = k / pas, w = Math.SQRT1_2 + (1 - Math.SQRT1_2) * Math.abs(2 * t - 1);
      const q = (1 - t) ** 2 + 2 * t * (1 - t) * w + t * t;
      r.push(new THREE.Vector2(((1 - t) ** 2 * u.x + 2 * t * (1 - t) * w * x + t * t * v.x) / q, ((1 - t) ** 2 * u.y + 2 * t * (1 - t) * w * y + t * t * v.y) / q));
    }
  });
  return r;
}

/** Solide de révolution d'axe z ; arêtes franches gardées au-delà de 40°. */
function tour(pts: THREE.Vector2[], seg: number): THREE.BufferGeometry {
  const n = pts.length, pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const morceaux: P[] = [];
  let debut = 0;
  for (let i = 1; i < n - 1; i++) {
    const a = pts[i].clone().sub(pts[i - 1]), b = pts[i + 1].clone().sub(pts[i]);
    if (Math.abs(Math.atan2(a.cross(b), a.dot(b))) > 0.7) { morceaux.push([debut, i]); debut = i; }
  }
  morceaux.push([debut, n - 1]);
  for (const [d, e] of morceaux) {
    const base = pos.length / 3;
    for (let i = d; i <= e; i++) {
      const t = pts[Math.min(e, i + 1)].clone().sub(pts[Math.max(d, i - 1)]).normalize(), nr = t.y, nz = -t.x;
      for (let k = 0; k <= seg; k++) {
        const g = (k / seg) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g);
        pos.push(pts[i].x * c, pts[i].x * s, pts[i].y); nor.push(nr * c, nr * s, nz);
      }
    }
    for (let i = 0; i < e - d; i++) for (let k = 0; k < seg; k++) {
      const a = base + i * (seg + 1) + k, b = a + seg + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function marquer(g: THREE.BufferGeometry, part: number, mat: number, m?: THREE.Matrix4) {
  if (m) g.applyMatrix4(m);
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
  g.setAttribute('aMat', new THREE.Float32BufferAttribute(new Float32Array(n).fill(mat), 1));
  return g;
}

const M = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZYX')), new THREE.Vector3(1, 1, 1));

/** finesse : 1 sur ordinateur, 0,5 sur téléphone. */
export function formeRobot(finesse: number): THREE.BufferGeometry {
  const s = (n: number) => Math.max(12, Math.round(n * finesse)), p = finesse > 0.7 ? 7 : 4;
  const g: THREE.BufferGeometry[] = [];
  const { capteur, roue } = COTES, q = Math.PI / 2;
  // Châssis noir, puis coque ivoire et son joint creux.
  g.push(marquer(tour(profil([[0, 0.03], [0.4, 0.03, 0.02], [0.4, 0.09]], p), s(96)), 0, 1));
  g.push(marquer(tour(profil([[0.36, 0.07], [0.46, 0.07, 0.03], [0.46, 0.136, 0.006], [0.452, 0.14]], p), s(128)), 0, 0));
  g.push(marquer(tour(profil([[0.452, 0.14], [0.452, 0.148]], p), s(96)), 0, 8));
  g.push(marquer(tour(profil([[0.452, 0.148], [0.46, 0.152, 0.006], [0.46, 0.27, 0.055], [0, 0.27]], p + 2), s(128)), 0, 0));
  for (const c of [1, -1]) {
    const r = c > 0 ? 1 : 2;
    const axe = (x: number, y: number, z: number) => M(x, y, z, c > 0 ? -q : q);
    g.push(marquer(tour(profil([[0, -0.035], [roue, -0.035, 0.016], [roue, 0.035, 0.016], [0.1, 0.035, 0.004], [0.094, 0.026]], p), s(72)), r, 7, axe(-0.06, c * 0.475, 0.15)));
    g.push(marquer(tour(profil([[0.094, 0.026], [0.05, 0.034, 0.004], [0.03, 0.04, 0.008], [0, 0.04]], p), s(48)), r, 0, axe(-0.06, c * 0.475, 0.15)));
    // Un trou dans la jante : il fait voir le tour de roue.
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; g.push(marquer(tour([new THREE.Vector2(0.014, 0), new THREE.Vector2(0, 0)], 16), r, 1, axe(-0.06 + 0.066 * Math.cos(a), c * (0.475 + 0.033), 0.15 + 0.066 * Math.sin(a)))); }
    // Capteur : un tube noir, une bague, une lentille de verre.
    const a = c * capteur.angle, dx = Math.cos(a), dy = Math.sin(a), t = (d: number) => new THREE.Matrix4().multiplyMatrices(M(d * dx, d * dy, capteur.z, 0, 0, a), M(0, 0, 0, 0, q));
    g.push(marquer(tour(profil([[0, -0.1], [0.088, -0.1, 0.014], [0.088, 0.1, 0.01], [0.072, 0.1, 0.003], [0.07, 0.07]], p), s(64)), c > 0 ? 3 : 4, 1, t(0.36)));
    const l = new THREE.SphereGeometry(0.0705, s(40), s(20)); g.push(marquer(l, c > 0 ? 3 : 4, 2, t(0.436)));
    g.push(marquer(tour(profil([[0.05, 0.262], [0.05, 0.3]], p), s(32)), c > 0 ? 3 : 4, 1, M(0.34 * dx, 0.34 * dy, 0)));
    // Borne du moteur.
    g.push(marquer(tour(profil([[0.056, 0.268], [0.056, 0.279, 0.004], [0.044, 0.28, 0.003], [0.044, 0.3, 0.005], [0.03, 0.3, 0.002], [0.028, 0.288]], p), s(40)), 8, 5, M(-0.2, c * 0.24, 0)));
  }
  // L'interrupteur entre les deux moteurs : la lumière freine, ou lance.
  const fente = new THREE.Shape(); fente.absarc(0, 0.036, 0.021, 0, Math.PI, false); fente.absarc(0, -0.036, 0.021, Math.PI, Math.PI * 2, false);
  g.push(marquer(new THREE.ShapeGeometry(fente, 12), 8, 8, M(-0.27, 0, 0.2708)));
  g.push(marquer(tour(profil([[0.017, 0.268], [0.017, 0.298, 0.005], [0, 0.298]], p), s(32)), 7, 5, M(-0.27, 0, 0)));
  // Feu arrière : une barrette courbe dans la coque.
  const feu: THREE.BufferGeometry = new THREE.CapsuleGeometry(0.024, 0.2, 8, s(24), s(16));
  const pos = feu.attributes.position, no = feu.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); w.fromBufferAttribute(no, i);
    const ang = Math.PI + v.y / 0.455, r = 0.455 + v.x, c = Math.cos(ang), d = Math.sin(ang);
    pos.setXYZ(i, r * c, r * d, 0.205 + v.z); no.setXYZ(i, w.x * c - w.y * d, w.x * d + w.y * c, w.z);
  }
  g.push(marquer(feu, 9, 6));
  return mergeGeometries(g.map((x) => (x.index ? x : x)))!;
}

/** Les deux câbles : avancée, angle autour, côté. La courbe elle-même est dans le nuanceur. */
export function formeCables(finesse: number): THREE.BufferGeometry {
  const nu = finesse > 0.7 ? 56 : 32, na = finesse > 0.7 ? 14 : 9, pos: number[] = [], idx: number[] = [];
  for (const s of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= nu; i++) for (let k = 0; k <= na; k++) pos.push(i / nu, (k / na) * Math.PI * 2, s);
    for (let i = 0; i < nu; i++) for (let k = 0; k < na; k++) { const a = base + i * (na + 1) + k, b = a + na + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** Globe d'opale sur un pied de laiton ; l'origine est au centre du globe. */
export function formeLampe(): THREE.BufferGeometry {
  const { rayon, z, pied } = COTES.lampe;
  const globe = marquer(new THREE.SphereGeometry(rayon, 96, 48), 0, 0);
  const socle = marquer(tour(profil([[0, -z], [pied, -z, 0.004], [pied, -z + 0.05, 0.016], [0.05, -z + 0.062, 0.02], [0.034, -z + 0.12, 0.02], [0.034, -rayon - 0.06, 0.02], [0.1, -rayon + 0.005, 0.02], [0.118, -rayon + 0.035]], 7), 96), 0, 1);
  return mergeGeometries([globe, socle])!;
}
