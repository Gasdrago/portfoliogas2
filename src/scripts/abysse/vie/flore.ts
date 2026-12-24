/** Semis et suivi de tout ce qui pousse. */
import * as THREE from 'three';
import type { Monde } from '../monde';
import { MONDE, adouci, nappe } from '../plan';
import { Champ, F, type Lot } from './champ';
import { GENRES, PORTEE_CORAUX, maillesCoraux, matiereCorail, type Genre } from './coraux';
import { PORTEE_ALGUES, PORTEE_HERBES, maillesAlgues, maillesHerbes, matiereAlgues, matiereHerbes } from './herbes';
import { hasard, ici, poser, relever, situer, sol } from './lieux';
import { PORTEE_VARECH, maillesVarech, matiereVarech } from './varech';

/** Côté d'une cellule, et rayon semé autour de la caméra. */
const COTE = 24;
const RAYON = 122;
const NX = Math.ceil((MONDE.x1 - MONDE.x0) / COTE), NZ = Math.ceil((MONDE.z1 - MONDE.z0) / COTE);
const OMBRE = 1;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const MASQUE = new Float32Array(9 * 9 * 3);
/** Accords de couleurs d'une colonie (indices de la palette de coraux.ts). */
const TEINTES = [[0, 4, 6], [1, 5, 2], [3, 4, 6], [2, 1, 6], [0, 3, 5], [4, 6, 1]];

interface Cellule { x: number; z: number; d: number; lots: Lot[] }

/** Tampon de semis, vidé dans un tableau à la bonne taille à la fin de chaque cellule. */
class Semis {
  private t = new Float32Array(4096 * F);
  n = 0;
  plus(x: number, y: number, z: number, rot: number, taille: number, rang: number, variante: number, phase: number, nx: number, ny: number, nz: number, w = 0) {
    if (this.n * F >= this.t.length) { const t = new Float32Array(this.t.length * 2); t.set(this.t); this.t = t; }
    const o = this.n++ * F, t = this.t;
    t[o] = x; t[o + 1] = y; t[o + 2] = z; t[o + 3] = rot; t[o + 4] = taille; t[o + 5] = rang; t[o + 6] = variante; t[o + 7] = phase;
    t[o + 8] = nx; t[o + 9] = ny; t[o + 10] = nz; t[o + 11] = w;
  }
  lot(): Lot { const l = { t: this.t.slice(0, this.n * F), n: this.n }; this.n = 0; return l; }
}

export class Flore {
  private cellules: (Cellule | undefined)[] = new Array(NX * NZ);
  private vues: Cellule[] = [];
  private champs: Champ[] = [];
  private semis: Semis[] = [];
  private plans = Array.from({ length: 6 }, () => new THREE.Plane());
  private tronc = new THREE.Frustum(...(this.plans as [THREE.Plane, THREE.Plane, THREE.Plane, THREE.Plane, THREE.Plane, THREE.Plane]));
  private pv = new THREE.Matrix4();
  private vu = new THREE.Vector3(1e9, 0, 0);
  private vuQ = new THREE.Quaternion();
  private vuFov = 0;
  private vise = new THREE.Vector3(1e9, 0, 0);
  private avant = new THREE.Vector3();
  private ombres: THREE.InstancedMesh;
  private q: number;
  /** Temps passé à semer, en millisecondes. */
  duree = 0;

  constructor(monde: Monde) {
    const { scene, eau } = monde, q = this.q = monde.qualite.vie;
    const m = (n: number) => Math.ceil(n * q);
    this.champs.push(new Champ(scene, maillesVarech(), [13, 40], matiereVarech(eau), PORTEE_VARECH, [m(80), m(520), m(1500)], 0.25, 1));
    this.champs.push(new Champ(scene, maillesHerbes(), [11], matiereHerbes(eau), PORTEE_HERBES, [m(900), m(3200)], 0.5, 1));
    this.champs.push(new Champ(scene, maillesAlgues(), [9], matiereAlgues(eau), PORTEE_ALGUES, [m(230), m(1300)], 0.6, 1));
    const nb: Record<Genre, [number, number]> = { roche: [60, 260], gorgone: [30, 200], branchu: [50, 260], table: [40, 160], cerveau: [40, 160], tonneau: [24, 120], tubes: [40, 160] };
    for (const g of GENRES) this.champs.push(new Champ(scene, maillesCoraux[g](), [g === 'roche' || g === 'cerveau' ? 14 : 11], matiereCorail(eau, g), PORTEE_CORAUX, nb[g].map(m), 1, 1));
    this.champs.forEach(() => this.semis.push(new Semis()));
    this.ombres = ombresVarech(m(1500));
    scene.add(this.ombres);
  }

  private semer(i: number, j: number): Cellule {
    const x0 = MONDE.x0 + i * COTE, z0 = MONDE.z0 + j * COTE, r = hasard(i * 7919 + j * 104729 + 13);
    relever(x0, z0);
    this.varech(x0, z0, r);
    this.herbes(x0, z0, r);
    this.colonies(x0, z0, r);
    return { x: x0 + COTE / 2, z: z0 + COTE / 2, d: 0, lots: this.semis.map((s) => s.lot()) };
  }

  /** Bosquets denses par endroits, séparés de clairières ; plus serrés au bord du cadre des affiches. */
  private varech(x0: number, z0: number, r: () => number) {
    const S = this.semis[0], N = 9, p = COTE / N;
    for (let k = 0; k < N * N; k++) {
      const x = x0 + ((k % N) + r()) * p, z = z0 + (Math.floor(k / N) + r()) * p, a = r(), b = r(), g = hasard((r() * 4e9) | 0);
      situer(x, z);
      if (ici.champ || ici.bord < 7) continue;
      const m = nappe(x * 0.021 + 70, z * 0.021 + 20, 3);
      let dens = adouci(0.45, 0.58, m) * adouci(7, 20, ici.bord);
      dens = Math.max(dens * 0.8, ici.cadre * 0.6 * adouci(0.36, 0.5, m));
      if (a > dens) continue;
      poser(x, z);
      const n = 3 + Math.floor(b * 3.9), haut = 12.5 + 9.5 * nappe(x * 0.05, z * 0.05 + 9, 2) + 4 * (b - 0.5);
      for (let s = 0; s < n; s++) {
        const an = (s / n) * 6.283 + g() * 1.5, e = 0.15 + 0.45 * g();
        const px = x + Math.cos(an) * e, pz = z + Math.sin(an) * e;
        poser(px, pz);
        const H = Math.min(haut * (0.62 + 0.45 * g()), -sol.y - 1.2);
        if (H < 3) continue;
        S.plus(px, sol.y - 0.15, pz, g() * 6.283, H, g(), 1.3 + 0.6 * g(), g(), Math.cos(an) * (0.4 + g()), 1, Math.sin(an) * (0.4 + g()));
      }
    }
  }

  /** Prairies de posidonie sur le sable ; laminaires et algues rouges au pied du varech. */
  private herbes(x0: number, z0: number, r: () => number) {
    const S = this.semis[1], A = this.semis[2], N = 44, p = COTE / N;
    // Les masques varient lentement : lus tous les 3 m.
    const M = 9, q = COTE / (M - 1);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const x = x0 + i * q, z = z0 + j * q, k = j * M + i;
      situer(x, z);
      const pre = adouci(0.53, 0.63, nappe(x * 0.034 + 11, z * 0.034 + 52, 3)), bois = adouci(0.44, 0.58, nappe(x * 0.021 + 70, z * 0.021 + 20, 3));
      const bord = adouci(-4, 9, ici.bord);
      MASQUE[k * 3] = ici.axe ? 0 : pre * mix(0.12, 1, bord);
      MASQUE[k * 3 + 1] = ici.axe || ici.champ ? 0 : bois * bord * 0.75;
      MASQUE[k * 3 + 2] = ici.axe ? 0 : 0.012;
    }
    for (let k = 0; k < N * N; k++) {
      const x = x0 + ((k % N) + r()) * p, z = z0 + (Math.floor(k / N) + r()) * p, a = r(), b = r(), c = r();
      const u = Math.min(M - 1.01, (x - x0) / q), v = Math.min(M - 1.01, (z - z0) / q), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
      const lire = (o: number) => { const t = (j * M + i) * 3 + o; return (MASQUE[t] * (1 - f) + MASQUE[t + 3] * f) * (1 - g) + (MASQUE[t + M * 3] * (1 - f) + MASQUE[t + M * 3 + 3] * f) * g; };
      const pre = lire(0), bois = lire(1), semis = lire(2);
      if (a > Math.max(pre, bois) + semis) continue;
      poser(x, z);
      // Sous le varech, les algues plumeuses ; ailleurs la prairie, plus haute en son milieu.
      const tt = nappe(x * 0.35 + 31, z * 0.35 + 8, 2) + (b - 0.5) * 0.12, teinte = tt < 0.5 ? 0 : tt < 0.6 ? 1 : 2;
      if (bois > pre) { if (c < 0.62) A.plus(x, sol.y - 0.03, z, r() * 6.283, 0.4 + 0.75 * c, r(), teinte, r(), sol.nx, sol.ny, sol.nz); } else if (sol.ny > 0.86) {
        S.plus(x, sol.y - 0.04, z, r() * 6.283, 0.55 + 0.5 * c + 0.55 * pre, r(), 0, r(), sol.nx, sol.ny, sol.nz);
        if (b > 0.985) A.plus(x, sol.y - 0.03, z, r() * 6.283, 0.4 + 0.4 * c, r(), 1, r(), sol.nx, sol.ny, sol.nz);
      }
    }
  }

  /** Une colonie : un rocher ou deux, puis des coraux serrés dessus et autour, dans deux ou trois teintes seulement. */
  private colonies(x0: number, z0: number, r: () => number) {
    const met = (g: Genre, x: number, z: number, t: number, coul: number, haut = 0, droit = 0.5) => {
      poser(x, z);
      const k = 1 - droit;
      this.semis[3 + GENRES.indexOf(g)].plus(x, sol.y + haut, z, r() * 6.283, t, r() * 0.98, coul, r(), sol.nx * k, sol.ny * k + droit, sol.nz * k);
    };
    for (let q = 0; q < 7; q++) {
      const x = x0 + r() * COTE, z = z0 + r() * COTE, t = r(), force = r();
      situer(x, z);
      poser(x, z);
      const pente = 1 - sol.ny, pied = ici.bord > -9 && ici.bord < 12;
      const chance = pied ? 0.42 : 0.14 + adouci(0.08, 0.3, pente) * 0.5 + 0.3 * adouci(0.5, 0.65, nappe(x * 0.04 + 5, z * 0.04 + 77, 2));
      if (t > chance || ici.axe) continue;
      const dedans = ici.bord < 1, bas = ici.champ || dedans, nu = pente > 0.16;
      const ech = (bas ? 0.55 : 0.85 + 0.75 * force) * (nu ? 0.9 : 1);
      const teintes = TEINTES[Math.floor(r() * TEINTES.length)], coul = () => teintes[Math.floor(r() ** 1.5 * teintes.length)];
      const R = 1.15 * ech;
      const dome = (d: number) => (nu ? 0 : Math.sqrt(Math.max(0, 1 - (d / R) ** 2)) * R * 0.62 - R * 0.12);
      if (!nu) {
        met('roche', x, z, R, 0, -R * 0.22, 0.2);
        const n = 1 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) { const a = r() * 6.283; met('roche', x + Math.cos(a) * R * 1.2, z + Math.sin(a) * R * 1.2, R * (0.25 + 0.35 * r()), 0, -R * 0.08, 0.2); }
      }
      const n = Math.floor((bas ? 6 : 9) + 6 * force);
      for (let k = 0; k < n; k++) {
        const d = R * (nu ? 1.9 : 1.35) * Math.sqrt((k + 0.4) / n), a = k * 2.399 + r() * 0.8, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, h = Math.max(-0.05, dome(d)), g = r();
        if (!bas && k < 2 && g < 0.75) met('gorgone', px, pz, ech * (1.15 + 0.9 * r()), coul(), h - 0.08, 0.75);
        else if (!bas && k === 2 && g < 0.45) met('tonneau', px, pz, ech * (0.8 + 0.6 * r()), 5 + (r() < 0.4 ? -4 : 0), h - 0.1, 0.8);
        else if (g < 0.36) met('branchu', px, pz, ech * (0.55 + 0.5 * r()), coul(), h - 0.04);
        else if (g < 0.52) met('table', px, pz, ech * (0.55 + 0.6 * r()), coul(), h - 0.05);
        else if (g < 0.74) met('cerveau', px, pz, ech * (0.2 + 0.28 * r()), coul(), h - 0.03, 0.3);
        else if (g < 0.9) met('tubes', px, pz, ech * (0.6 + 0.5 * r()), coul(), h - 0.05, 0.7);
        else this.semis[2].plus(px, sol.y + h - 0.02, pz, r() * 6.283, 0.35 + 0.35 * r(), r(), Math.floor(r() * 3), r(), sol.nx, sol.ny, sol.nz);
      }
    }
  }

  /** Sème les cellules qui manquent autour d'un point : les plus proches d'abord, `max` au plus. */
  semerAutour(c: THREE.Vector3, max = Infinity) {
    const i0 = Math.floor((c.x - RAYON - MONDE.x0) / COTE), i1 = Math.floor((c.x + RAYON - MONDE.x0) / COTE);
    const j0 = Math.floor((c.z - RAYON - MONDE.z0) / COTE), j1 = Math.floor((c.z + RAYON - MONDE.z0) / COTE);
    let fait = false;
    while (max-- > 0) {
      let mieux = -1, dm = RAYON;
      for (let j = Math.max(0, j0); j <= Math.min(NZ - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) {
        if (this.cellules[j * NX + i]) continue;
        const d = Math.hypot(MONDE.x0 + (i + 0.5) * COTE - c.x, MONDE.z0 + (j + 0.5) * COTE - c.z);
        if (d < dm) { dm = d; mieux = j * NX + i; }
      }
      if (mieux < 0) break;
      const t = performance.now();
      this.cellules[mieux] = this.semer(mieux % NX, Math.floor(mieux / NX));
      this.duree += performance.now() - t;
      fait = true;
    }
    return fait;
  }

  suivre(cam: THREE.PerspectiveCamera) {
    const c = cam.position;
    // Un saut (menu, arrivée) sème tout de suite ; à la nage, une cellule par image suffit.
    const bond = c.distanceToSquared(this.vu) > 900;
    const neuf = this.semerAutour(c, bond ? Infinity : 1);
    if (!neuf && !bond && c.distanceToSquared(this.vu) < 0.36 && Math.abs(cam.quaternion.dot(this.vuQ)) > 0.99985 && cam.fov === this.vuFov) return;
    this.vu.copy(c); this.vuQ.copy(cam.quaternion); this.vuFov = cam.fov;
    this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.tronc.setFromProjectionMatrix(this.pv);
    const v = this.vues;
    let n = 0;
    for (let k = 0; k < this.cellules.length; k++) {
      const q = this.cellules[k];
      if (!q) continue;
      q.d = Math.hypot(q.x - c.x, q.z - c.z);
      if (q.d > RAYON) continue;
      // Rangées de la plus proche à la plus lointaine.
      let a = n++;
      while (a > 0 && v[a - 1].d > q.d) { v[a] = v[a - 1]; a--; }
      v[a] = q;
    }
    this.champs.forEach((h, e) => {
      h.debut();
      for (let a = 0; a < n; a++) h.ajouter(v[a].lots[e], c, this.plans, 2.2);
      h.fin();
    });
    this.ombrer(cam, n);
  }

  /** Les forêts dans la carte d'ombre : des silhouettes simples, reposées quand la carte se redessine. */
  private ombrer(cam: THREE.PerspectiveCamera, n: number) {
    const a = this.avant.set(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize();
    const x = cam.position.x + a.x * 42, z = cam.position.z + a.z * 42;
    if (Math.hypot(x - this.vise.x, z - this.vise.z) < 5) return;
    this.vise.set(x, 0, z);
    const o = this.ombres, t = o.instanceMatrix.array as Float32Array, max = o.instanceMatrix.count;
    let k = 0;
    for (let q = 0; q < n && k < max; q++) {
      const l = this.vues[q].lots[0];
      for (let i = 0, w = 0; i < l.n && k < max; i++, w += F) {
        const e = l.t, dx = e[w] - x, dz = e[w + 2] - z;
        if (dx * dx + dz * dz > 8100 || e[w + 5] > 0.75) continue;
        const c = Math.cos(e[w + 3]), s = Math.sin(e[w + 3]), m = k++ * 16;
        t.fill(0, m, m + 16);
        t[m] = c; t[m + 2] = -s; t[m + 8] = s; t[m + 10] = c;
        // Même inclinaison moyenne que les tiges sous le courant.
        t[m + 4] = 0.11 * e[w + 4]; t[m + 5] = e[w + 4] * 0.97; t[m + 6] = 0.05 * e[w + 4];
        t[m + 12] = e[w]; t[m + 13] = e[w + 1]; t[m + 14] = e[w + 2]; t[m + 15] = 1;
      }
    }
    o.count = k;
    o.instanceMatrix.needsUpdate = true;
  }

  get comptes() { return this.champs.map((c) => c.total); }
}

/** Une tige pour le soleil : une trentaine de lames éparses le long d'un mètre étalon. */
const ombresVarech = (max: number) => {
  const r = hasard(5), p: number[] = [];
  for (let i = 0; i < 26; i++) {
    const y = 0.06 + (0.94 * (i + r())) / 26, a = i * 2.4 + r(), l = 0.9 + 0.7 * r(), c = Math.cos(a), s = Math.sin(a), e = 0.13;
    p.push(-s * e, y, c * e, s * e, y, -c * e, c * l, y + 0.02 * (r() - 0.3), s * l);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), max);
  m.frustumCulled = false;
  m.count = 0;
  // Seule la caméra du soleil la voit.
  m.layers.set(OMBRE);
  return m;
};
