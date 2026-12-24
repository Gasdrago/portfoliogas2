/** Rochers, aiguilles et arches : le relief que le sol, simple nappe, ne peut pas donner. */
import * as THREE from 'three';
import { devantBouche, large } from './grotte';
import { creerPierre } from './matieres';
import type { Monde } from './monde';
import { MONDE, SITES, abord, adouci, devant, fondDe, nappe, sortie, type Site } from './plan';
import { barre } from './vie/routes';

export const hasard = (graine: number) => {
  let s = (graine * 48271 + 11) % 2147483647;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
};

const bruit3 = (x: number, y: number, z: number, o: number) => (nappe(x + z * 0.61 + 40, y - z * 0.37 + 90, o) + nappe(z + 71 - y * 0.53, x * 0.47 + y + 12, o)) / 2;

const finirGeo = (g: THREE.BufferGeometry, bas: number, haut: number): THREE.BufferGeometry => {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal;
  const c = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - bas) / (haut - bas);
    const v = 0.8 + 0.4 * bruit3(p.getX(i) * 0.8, p.getY(i) * 0.8, p.getZ(i) * 0.8, 2);
    c.set([0.42 * v, 0.4 * v, 0.35 * v, (0.45 + 0.55 * adouci(0, 0.45, t)) * (0.68 + 0.32 * (n.getY(i) * 0.5 + 0.5))], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 4));
  return g;
};

/** Un bloc taillé par quelques plans, puis rongé. */
const rocher = (graine: number, detail: number, etire = 1): THREE.BufferGeometry => {
  const al = hasard(graine);
  const plans = Array.from({ length: 15 }, () => {
    const u = al() * 2 - 1, a = al() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    return [r * Math.cos(a), u, r * Math.sin(a), 0.62 + al() * 0.42];
  });
  const g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv');
  const s = souder(g);
  const p = s.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const l = Math.hypot(x, y, z);
    x /= l; y /= l; z /= l;
    let r = 1.25;
    for (const [a, b, c, d] of plans) {
      const k = x * a + y * b + z * c;
      if (k > 0.05) r = Math.min(r, d / k);
    }
    const e = bruit3(x * 2.2 + graine, y * 2.2, z * 2.2, 4) - 0.5;
    const strie = Math.abs(((y * r * etire * 3.1 + e * 1.4 + 50) % 1) - 0.5) - 0.25;
    r *= 1 + e * 0.5 + strie * 0.09;
    p.setXYZ(i, x * r, y * r * etire, z * r);
  }
  return finirGeo(s, -0.7 * etire, 0.9 * etire);
};

/** Réunit les sommets confondus, pour des normales continues. */
const souder = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const p = g.attributes.position;
  const vu = new Map<string, number>();
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    let j = vu.get(k);
    if (j === undefined) {
      j = pos.length / 3;
      vu.set(k, j);
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    idx.push(j);
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  r.setIndex(idx);
  return r;
};

/** Arche naturelle : un boudin de roche le long d'un arc, pattes évasées. Ouverture le long de z. */
const arche = (graine: number, l: number, h: number): THREE.BufferGeometry => {
  const N = 40, M = 22;
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = Math.PI * t;
    const cx = -Math.cos(a) * l * 0.5 * (1 + 0.14 * Math.sin(a * 3 + graine)), cy = Math.sin(a) ** 0.72 * h - 3 * Math.abs(Math.cos(a)) ** 3;
    const T = new THREE.Vector3(Math.sin(a) * l * 0.5, Math.cos(a) * h, 0).normalize();
    const R = 2.6 + 3.4 * Math.abs(Math.cos(a)) ** 1.6 + 1.2 * Math.sin(graine + t * 9);
    for (let j = 0; j <= M; j++) {
      const b = (j / M) * Math.PI * 2;
      const nx = Math.cos(b) * -T.y, ny = Math.cos(b) * T.x, nz = Math.sin(b);
      const e = bruit3(cx * 0.16 + nx * 1.1 + graine * 7, cy * 0.16 + ny * 1.1, nz * 1.3, 4) - 0.5;
      const strie = Math.abs((((cy + ny * R) * 0.42 + e * 1.6 + 50) % 1) - 0.5) - 0.25;
      const r = R * (1 + e * 1.15 + strie * 0.22);
      pos.push(cx + nx * r, cy + ny * r, nz * r * 1.25);
      if (i < N && j < M) {
        const k = i * (M + 1) + j;
        idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  finirGeo(g, -2, 8);
  // Couture : mêmes normales des deux côtés.
  const n = g.attributes.normal;
  for (let i = 0; i <= N; i++) {
    const a = i * (M + 1), b = a + M;
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
};

/** Où l'on passe : milieu et sens du trajet entre deux merveilles. */
export const passages = (): { x: number; z: number; cap: number; i: number }[] =>
  SITES.slice(0, -1).map((_, i) => {
    const n = SITES[i + 1];
    const { x: ax, z: az } = sortie(i);
    const [bx, bz] = abord(n);
    return { x: (ax + bx) / 2, z: (az + bz) / 2, cap: Math.atan2(bx - ax, bz - az), i };
  });

/** Là où se dresse une arche, et sa portée. */
export const arches = () => passages().filter((p) => [1, 2, 4, 8, 10].includes(p.i)).map((p) => ({ ...p, l: 27 + (p.i % 3) * 5 }));

export interface Bloc { x: number; y: number; z: number; r: number }

/** Copies posées, réunies en un seul maillage : un seul appel de dessin par carré, pour le lointain. */
const reunir = (lots: { g: THREE.BufferGeometry; m: THREE.Matrix4 }[]): THREE.BufferGeometry => {
  let nv = 0, ni = 0;
  for (const { g } of lots) { nv += g.attributes.position.count; ni += g.index!.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 4), idx = new Uint32Array(ni);
  const v = new THREE.Vector3(), q = new THREE.Matrix3();
  let a = 0, b = 0;
  for (const { g, m } of lots) {
    const p = g.attributes.position, n = g.attributes.normal;
    q.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(pos, (a + i) * 3);
      v.fromBufferAttribute(n, i).applyMatrix3(q).normalize().toArray(nor, (a + i) * 3);
    }
    col.set(g.attributes.color.array as Float32Array, a * 4);
    for (let i = 0; i < g.index!.count; i++) idx[b + i] = g.index!.getX(i) + a;
    a += p.count; b += g.index!.count;
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  r.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  r.setAttribute('color', new THREE.BufferAttribute(col, 4));
  r.setIndex(new THREE.BufferAttribute(idx, 1));
  r.computeBoundingSphere();
  return r;
};

export const semer = (monde: Monde, autour?: Site, rayon = 170): Bloc[] => {
  const mat = creerPierre(monde.eau, { relief: 1, bosse: 1.35, vie: 1, sol: -60 }, true);
  const fin = monde.qualite.nom === 'basse' ? 7 : 11;
  const G: [number, number][] = [[3, 1], [8, 1], [21, 0.62], [34, 2.3], [55, 3.1]];
  const pres = G.map(([g, e]) => rocher(g, fin, e)), loin = G.map(([g, e]) => rocher(g, 3, e));
  const al = hasard(77);
  const C = 80;
  const carres = new Map<string, { f: number; m: THREE.Matrix4; r: number }[]>();
  const blocs: Bloc[] = [];
  const o = new THREE.Object3D();
  const { x0, x1, z0, z1 } = MONDE;
  const voies = SITES.slice(0, -1).map((_, i) => [sortie(i).x, sortie(i).z, ...abord(SITES[i + 1])]);
  const ecart = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => {
    const vx = bx - ax, vz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
    return { d: Math.hypot(x - ax - vx * t, z - az - vz * t), t };
  };
  const libre = (x: number, z: number, r: number) => {
    if (large(x, z) < 0.4 || devantBouche(x, z, r)) return false;
    for (const s of SITES) {
      const [ax, az] = devant(s, 70);
      const e = ecart(x, z, s.x, s.z, ax, az);
      if (e.d - 40 + e.t * 12 < r) return false;
    }
    return voies.every((p) => ecart(x, z, p[0], p[1], p[2], p[3]).d - 10 > r);
  };
  const ajouter = (f: number, x: number, z: number, r: number, enfonce: number) => {
    const y = fondDe(x, z);
    o.position.set(x, y - r * enfonce, z);
    o.rotation.set((al() - 0.5) * 0.5, al() * 6.28, (al() - 0.5) * 0.5);
    o.scale.set(r * (0.85 + al() * 0.4), r * (0.8 + al() * 0.35), r * (0.85 + al() * 0.4));
    o.updateMatrix();
    if (autour && Math.hypot(x - autour.x, z - autour.z) > rayon - 12) return;
    // Rien de haut sur la route des grands nageurs.
    const pic = y - r * enfonce + o.scale.y * G[f][1];
    if (barre(x, z, r, pic)) return;
    const k = `${Math.floor(x / C)}|${Math.floor(z / C)}`;
    let t = carres.get(k);
    if (!t) carres.set(k, (t = []));
    t.push({ f, m: o.matrix.clone(), r });
    blocs.push({ x, y: y + r * 0.1, z, r: r * 0.95 });
    // Une aiguille se touche sur toute sa hauteur.
    if (f > 2) for (let h = y + r * 1.1; h < pic - r * 0.5; h += r * 0.6) blocs.push({ x, y: h, z, r: r * 0.85 * (1 - (0.75 * (h - y)) / (pic - y)) });
  };
  for (let i = 0; i < 4200; i++) {
    const x = x0 + al() * (x1 - x0), z = z0 + al() * (z1 - z0);
    const e = 3;
    const pente = Math.hypot(fondDe(x + e, z) - fondDe(x - e, z), fondDe(x, z + e) - fondDe(x, z - e)) / (2 * e);
    const t = al();
    // Les gros blocs s'accrochent aux pentes et à leur pied ; quelques-uns, isolés, dans les plaines.
    if (pente > 0.35 && t < 0.55) {
      const r = 2.2 + al() ** 2 * 6.5;
      const f = al() < 0.24 ? 3 + Math.floor(al() * 2) : Math.floor(al() * 3);
      if (libre(x, z, r * (f > 2 ? 1 : 1.2))) ajouter(f, x, z, f > 2 ? r * 0.75 : r, 0.25);
    } else if (t < 0.12) {
      const r = 0.5 + al() ** 3 * 3;
      if (libre(x, z, r + 2)) ajouter(Math.floor(al() * 3), x, z, r, 0.3);
    }
  }
  const g = new THREE.Group();
  const paires: { c: THREE.Vector3; r: number; pres: THREE.Group; loin: THREE.Mesh }[] = [];
  for (const t of carres.values()) {
    const p = new THREE.Group();
    pres.forEach((geo, f) => {
      const m = t.filter((q) => q.f === f);
      if (!m.length) return;
      const im = new THREE.InstancedMesh(geo, mat, m.length);
      m.forEach((q, i) => im.setMatrixAt(i, q.m));
      im.computeBoundingSphere();
      p.add(im);
    });
    const l = new THREE.Mesh(reunir(t.filter((q) => q.r > 1.1).map((q) => ({ g: loin[q.f], m: q.m }))), mat);
    if (!l.geometry.attributes.position.count) l.visible = false;
    const s = l.geometry.boundingSphere!;
    paires.push({ c: s.center.clone(), r: s.radius, pres: p, loin: l });
    g.add(p, l);
  }
  monde.vies.push((_t, _dt, cam) => {
    for (const q of paires) {
      const d = q.c.distanceTo(cam.position) - q.r;
      const net = d < (q.pres.visible ? 34 : 28);
      q.pres.visible = net;
      q.loin.visible = !net && d < 230;
    }
  });
  // Des arches à franchir, là où le relief se resserre. Vers Pétra, c'est la gorge.
  arches().forEach((p) => {
    if (autour && Math.hypot(p.x - autour.x, p.z - autour.z) > rayon - 20) return;
    const m = new THREE.Mesh(arche(p.i + 2, p.l, 13 + (p.i % 4) * 1.6), mat);
    m.position.set(p.x, fondDe(p.x, p.z) - 0.5, p.z);
    m.rotation.y = p.cap;
    g.add(m);
  });
  monde.ajouterSolide(g);
  return blocs;
};
