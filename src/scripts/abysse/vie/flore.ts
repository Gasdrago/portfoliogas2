/** Semis et suivi de tout ce qui pousse. */
import * as THREE from 'three';
import type { Monde } from '../monde';
import { MONDE, adouci, nappe } from '../plan';
import { PORTEE_BULLES, PORTEE_MEDUSES, mailleBulles, maillesMeduses, matiereBulles, matiereMeduses } from './courants';
import { PORTEE_ANCRES, matiereAncres, poisson } from './poissons';
import { Champ, F, type Lot } from './champ';
import { GENRES, PORTEE_CORAUX, maillesCoraux, matiereCorail, type Genre } from './coraux';
import { PORTEE_ALGUES, PORTEE_HERBES, maillesAlgues, maillesHerbes, matiereAlgues, matiereHerbes } from './herbes';
import { auCourant, bois as foret, enVue, fourre, hasard, ici, poser, relever, situer, sol, sousArche } from './lieux';
import { milieu } from './milieux';
import { PORTEE_ANGUILLES, maillesAnguilles, matiereAnguilles } from './anguilles';
import { REPERE, surLeLac } from '../grotte';
import { MIROIR } from '../lac';
import { PLANTES, PORTEE_FEUILLAGES, maillesFeuillages, matiereFeuillage, type Plante } from './feuillages';
import { PORTEE_LIANES, maillesLianes, matiereLianes } from './lianes';
import { PORTEE_VARECH, maillesVarech, matiereVarech } from './varech';

/** Côté d'une cellule, et rayon semé autour de la caméra. */
const COTE = 24;
const RAYON = 122;
/** À l'arrivée, on sème ce rayon d'un coup ; la suite pousse au fil des images. */
export const DEPART = 92;
const NX = Math.ceil((MONDE.x1 - MONDE.x0) / COTE), NZ = Math.ceil((MONDE.z1 - MONDE.z0) / COTE);
const OMBRE = 1;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const MASQUE = new Float32Array(9 * 9 * 3);

interface Cellule { x: number; z: number; d: number; lots: Lot[] }

/** Tampon de semis, vidé dans un tableau à la bonne taille à la fin de chaque cellule. */
class Semis {
  private t: Float32Array;
  n = 0;
  constructor(places = 4096) { this.t = new Float32Array(places * F); }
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
  /** Rang des champs qui suivent les coraux. */
  private fin: number;
  private dv: number;
  private lianes: number;
  /** Part de la vie gardée sur cette machine. */
  readonly part: number;
  /** Pieds plantés hors semis (la grotte), par cellule. */
  private plus = new Map<number, Semis[]>();
  /** Temps passé à semer, en millisecondes. */
  duree = 0;
  semees = 0;

  constructor(private monde: Monde) {
    const { scene, eau } = monde, q = monde.qualite.vie;
    const m = (n: number) => Math.ceil(n * q), basse = monde.qualite.nom === 'basse';
    // Sur téléphone, moins de plants et des détails qui tombent plus tôt.
    const js = basse ? [9, 22] : [11, 33], k = basse ? 0.7 : 1, dv = basse ? 0.5 : q ** 0.5, dc = basse ? 0.42 : q ** 0.5;
    this.dv = dv;
    this.part = q;
    this.champs.push(new Champ(scene, maillesVarech(), js, matiereVarech(eau, js), PORTEE_VARECH, basse ? [7, 60, 220] : [m(46), m(360), m(1150)], 0.25, 1, dv));
    this.champs.push(new Champ(scene, maillesHerbes(), [10 * k], matiereHerbes(eau), PORTEE_HERBES, [m(700), m(3200)], 0.5, 1, basse ? 0.38 : q ** 0.6));
    this.champs.push(new Champ(scene, maillesAlgues(), [6.5 * k], matiereAlgues(eau), PORTEE_ALGUES, [basse ? 8 : m(90), m(1300)], 0.6, 1, basse ? 0.38 : q ** 0.6));
    const nb: Record<Genre, [number, number]> = { roche: [30, 260], gorgone: [16, 120], branchu: [30, 200], table: [24, 140], cerveau: [30, 140], tonneau: [10, 80], tubes: [16, 120], anemone: [26, 180] };
    for (const g of GENRES) this.champs.push(new Champ(scene, maillesCoraux[g](), [9 * k], matiereCorail(eau, g), PORTEE_CORAUX, nb[g].map((n, i) => m(basse && !i ? n / 4 : n)), 1, 1, dc));
    this.fin = this.champs.length;
    this.champs.push(new Champ(scene, [poisson(8, 6, 1.35), poisson(3, 4, 1.35)], [6 * k], matiereAncres(eau), PORTEE_ANCRES, [m(90), m(420)], 1, 1, dc));
    this.champs.push(new Champ(scene, maillesMeduses(), [14 * k], matiereMeduses(eau), PORTEE_MEDUSES, [m(14) + 4, m(40)], 5, 1));
    this.champs.push(new Champ(scene, [mailleBulles(46)], [], matiereBulles(eau), PORTEE_BULLES, [m(12) + 2], 14, 28));
    this.champs.push(new Champ(scene, maillesLianes(), [13 * k, 40 * k], matiereLianes(eau), PORTEE_LIANES, [m(60), m(420), m(1100)], 0.12, -1, dc));
    this.lianes = this.champs.length - 1;
    const np: Record<Plante, number[]> = { fougere: [40, 260, 1500], palmier: [5, 16], bananier: [16, 90], monstera: [20, 220], fleuri: [18, 320], nenuphar: [12, 90] };
    for (const g of PLANTES) this.champs.push(new Champ(scene, maillesFeuillages[g](), g === 'palmier' ? [26 * k] : g === 'fougere' ? [9 * k, 26 * k] : [12 * k], matiereFeuillage(eau, g), PORTEE_FEUILLAGES, np[g].map((n, i) => (basse && !i ? 2 + (n >> 3) : m(n))), 1, 1, basse ? 0.55 : 1));
    // Ce qui surplombe le lac s'y reflète.
    if (!basse) for (const h of this.champs.slice(this.lianes, this.lianes + 1 + PLANTES.length)) for (const q of h.mailles) q.layers.enable(MIROIR);
    this.champs.push(new Champ(scene, maillesAnguilles(), [8 * k], matiereAnguilles(eau), PORTEE_ANGUILLES, [m(80), m(900)], 0.4, 1, dc));
    this.champs.forEach(() => this.semis.push(new Semis()));
    this.ombres = ombresVarech(m(1500));
    scene.add(this.ombres);
  }

  /** Plante un pied à un endroit choisi ; `clore` les range ensuite avec les autres. */
  planter(e: Genre | Plante | 'varech' | 'herbe' | 'algue' | 'liane', x: number, y: number, z: number, rot: number, taille: number, rang: number, variante: number, phase: number, nx: number, ny: number, nz: number) {
    const k = Math.floor((z - MONDE.z0) / COTE) * NX + Math.floor((x - MONDE.x0) / COTE);
    let s = this.plus.get(k);
    if (!s) this.plus.set(k, s = this.champs.map(() => new Semis(32)));
    const c = { varech: 0, herbe: 1, algue: 2, liane: this.lianes }[e as string] ?? (PLANTES.includes(e as Plante) ? this.lianes + 1 + PLANTES.indexOf(e as Plante) : 3 + GENRES.indexOf(e as Genre));
    s[c].plus(x, y, z, rot, taille, rang, variante, phase, nx, ny, nz);
  }
  clore() {
    for (const k of this.plus.keys()) if (this.cellules[k]) this.joindre(this.cellules[k]!, k);
    this.vu.x = 1e9;
  }
  private joindre(c: Cellule, k: number) {
    const s = this.plus.get(k);
    if (!s) return;
    this.plus.delete(k);
    c.lots = c.lots.map((l, e) => {
      const n = s[e].lot(), t = new Float32Array(l.t.length + n.t.length);
      t.set(l.t); t.set(n.t, l.t.length);
      return { t, n: l.n + n.n };
    });
  }

  private semer(i: number, j: number): Cellule {
    const x0 = MONDE.x0 + i * COTE, z0 = MONDE.z0 + j * COTE, r = hasard(i * 7919 + j * 104729 + 13);
    relever(x0, z0);
    this.varech(x0, z0, r);
    this.herbes(x0, z0, r);
    this.colonies(x0, z0, r);
    this.flottants(x0, z0, r);
    this.jardinieres(x0, z0, r);
    this.semees++;
    const c = { x: x0 + COTE / 2, z: z0 + COTE / 2, d: 0, lots: this.semis.map((s) => s.lot()) };
    this.joindre(c, j * NX + i);
    return c;
  }

  /** Un pied : quelques tiges serrées. */
  private pied(x: number, z: number, n: number, haut: number, large: number, g: () => number) {
    if (sousArche(x, z)) return;
    for (let s = 0; s < n; s++) {
      const an = (s / n) * 6.283 + g() * 1.5, e = large * (0.25 + 0.75 * g());
      const px = x + Math.cos(an) * e, pz = z + Math.sin(an) * e;
      poser(px, pz);
      const H = Math.min(haut * (0.62 + 0.45 * g()), -sol.y - 1.2);
      if (H < 3) continue;
      this.semis[0].plus(px, sol.y - 0.15, pz, g() * 6.283, H, g(), 1.3 + 0.6 * g(), g(), Math.cos(an) * (0.4 + g()), 1, Math.sin(an) * (0.4 + g()));
    }
  }

  /** Près des merveilles, des bouquets isolés qui encadrent la vue. Dans les traversées, de vraies forêts et deux rideaux le long du courant. */
  private varech(x0: number, z0: number, r: () => number) {
    const taille = (x: number, z: number, b: number) => 12.5 + 9.5 * nappe(x * 0.05, z * 0.05 + 9, 2) + 4 * (b - 0.5);
    const D = COTE / 2;
    for (let k = 0; k < 4; k++) {
      // Un bouquet au plus par carré de 12 m, loin de ses bords : ils restent séparés.
      const x = x0 + ((k % 2) + 0.2 + 0.6 * r()) * D, z = z0 + (Math.floor(k / 2) + 0.2 + 0.6 * r()) * D, a = r(), b = r(), g = hasard((r() * 4e9) | 0);
      situer(x, z);
      if (ici.loin > 84 || ici.champ || ici.bord < 7 || auCourant(x, z) < 6) continue;
      const m = milieu(ici.chez);
      if (enVue(x, z)) continue;
      if (a < (0.13 + 0.6 * ici.cadre) * m.varech) this.pied(x, z, 3 + Math.floor(b * 5.99), taille(x, z, g()), 0.95, g);
    }
    const N = 9, p = COTE / N;
    for (let k = 0; k < N * N; k++) {
      const x = x0 + ((k % N) + r()) * p, z = z0 + (Math.floor(k / N) + r()) * p, a = r(), b = r(), g = hasard((r() * 4e9) | 0);
      situer(x, z);
      if (ici.loin < 80 || ici.champ) continue;
      const c = auCourant(x, z);
      if (c < 5.1 || enVue(x, z)) continue;
      const rideau = (1 - adouci(8.5, 11, c)) * adouci(80, 86, ici.loin) * adouci(0.44, 0.54, nappe(x * 0.03 + 3, z * 0.03 + 41, 2)) * milieu(ici.chez).rideau;
      if (a < Math.max(foret(x, z) * 0.8, rideau * 0.75)) this.pied(x, z, 3 + Math.floor(b * 3.9), taille(x, z, b), 0.6, g);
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
      const pre = adouci(0.53, 0.63, nappe(x * 0.034 + 11, z * 0.034 + 52, 3)), bois = fourre(x, z);
      const bord = adouci(-4, 9, ici.bord), pres = 1 - adouci(62, 96, ici.loin), h = mix(1, milieu(ici.chez).herbe, pres);
      // Une merveille verte étend la prairie autant qu'elle l'épaissit.
      const plus = h > 1 ? adouci(0.53 - 0.12 * (h - 1), 0.63 - 0.12 * (h - 1), nappe(x * 0.034 + 11, z * 0.034 + 52, 3)) : pre * h;
      MASQUE[k * 3] = ici.axe ? 0 : plus * mix(0.12, 1, bord);
      MASQUE[k * 3 + 1] = ici.axe || ici.champ ? 0 : bois * bord * 0.75 * mix(1, Math.min(h, 1.3), pres);
      MASQUE[k * 3 + 2] = ici.axe ? 0 : 0.012;
    }
    situer(x0 + COTE / 2, z0 + COTE / 2);
    const [brun, rouge] = milieu(ici.chez).algues;
    for (let k = 0; k < N * N; k++) {
      const x = x0 + ((k % N) + r()) * p, z = z0 + (Math.floor(k / N) + r()) * p, a = r(), b = r(), c = r();
      const u = Math.min(M - 1.01, (x - x0) / q), v = Math.min(M - 1.01, (z - z0) / q), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
      const lire = (o: number) => { const t = (j * M + i) * 3 + o; return (MASQUE[t] * (1 - f) + MASQUE[t + 3] * f) * (1 - g) + (MASQUE[t + M * 3] * (1 - f) + MASQUE[t + M * 3 + 3] * f) * g; };
      // Des touffes serrées et du sable nu entre elles, plutôt qu'un semis régulier.
      const pre = lire(0), bois = lire(1), semis = lire(2), m = Math.max(pre, bois) + semis;
      if (a > m) continue;
      const tas = nappe(x * 0.31 + 5, z * 0.31 + 90, 2);
      if (a > m * adouci(0.4 - 0.2 * pre, 0.62 - 0.16 * pre, tas) * 1.25) continue;
      poser(x, z);
      // Sous le varech, les algues plumeuses ; ailleurs la prairie, plus haute en son milieu.
      const tt = nappe(x * 0.35 + 31, z * 0.35 + 8, 2) + (b - 0.5) * 0.12, v3 = adouci(0.3, 0.7, tt), teinte = v3 < brun ? 0 : v3 < brun + rouge ? 1 : 2;
      if (bois > pre) { // En bouquets : un grand pied, deux ou trois petits contre lui.
        if (c < 0.42) for (let e = 0; e < 4; e++) {
          const an = r() * 6.283, d = e ? 0.16 + 0.3 * r() : 0, px = x + Math.cos(an) * d, pz = z + Math.sin(an) * d;
          poser(px, pz);
          A.plus(px, sol.y - 0.03, pz, r() * 6.283, (e ? 0.45 + 0.4 * r() : 0.85 + 0.5 * r()), r(), teinte, r(), sol.nx, sol.ny, sol.nz);
        }
      } else if (sol.ny > 0.86) {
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
      this.semis[3 + GENRES.indexOf(g)].plus(x, sol.y + haut, z, r() * 6.283, t, g === 'roche' ? r() * 0.3 : r() * 0.98, coul, r(), sol.nx * k, sol.ny * k + droit, sol.nz * k);
    };
    for (let q = 0; q < 14; q++) {
      const x = x0 + r() * COTE, z = z0 + r() * COTE, t = r(), force = r();
      situer(x, z);
      const mi = milieu(ici.chez), [gorgone, branchu, table, cerveau, tubes, tonneau, anemone] = mi.dose;
      poser(x, z);
      const pente = 1 - sol.ny, pied = ici.bord > -9 && ici.bord < 12;
      const chance = pied ? 0.42 : 0.11 + adouci(0.08, 0.3, pente) * 0.75 + 0.3 * adouci(0.5, 0.65, nappe(x * 0.04 + 5, z * 0.04 + 77, 2));
      // Au bord du courant et aux coins des affiches, de vrais massifs.
      const voie = auCourant(x, z), longe = voie > 4.2 && voie < 13 && !ici.champ;
      if (t > Math.max(chance * 0.64, longe ? 0.34 : 0, ici.parterre * 0.42) * mi.recif || ici.axe) continue;
      const dedans = ici.bord < 1, bas = ici.champ || dedans || voie < 4, nu = pente > 0.16;
      const ech = (bas ? 0.55 + 0.4 * ici.parterre * force : (longe && voie > 6.5 ? 1.1 : 0.85) + 0.75 * force) * (nu ? 0.9 : 1);
      const teintes = mi.teintes[Math.floor(r() * mi.teintes.length)], coul = () => teintes[Math.floor(r() ** 1.5 * teintes.length)];
      const R = 1.15 * ech;
      const dome = (d: number) => (nu ? 0 : Math.sqrt(Math.max(0, 1 - (d / R) ** 2)) * R * 0.62 - R * 0.12);
      if (!nu) {
        met('roche', x, z, R, 0, -R * 0.22, 0.2);
        const n = 1 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) { const a = r() * 6.283; met('roche', x + Math.cos(a) * R * 1.2, z + Math.sin(a) * R * 1.2, R * (0.25 + 0.35 * r()), 0, -R * 0.08, 0.2); }
      }
      if (!dedans && force > 0.35) {
        // Un nuage de petits poissons orangés au-dessus de la colonie.
        const hote = mi.hotes[Math.floor(r() * mi.hotes.length)], na = (hote === 3 ? 3 : 6) + Math.floor((hote === 3 ? 5 : 16) * r()), P = this.semis[this.fin];
        poser(x, z);
        for (let k = 0; k < na; k++) { const a = r() * 6.283, d = R * 1.6 * Math.sqrt(r()); P.plus(x + Math.cos(a) * d, sol.y + R * 0.6 + 0.35 + 1.3 * r() * ech, z + Math.sin(a) * d, r() * 6.283, (hote === 3 ? 0.17 : 0.1) + 0.08 * r(), r(), hote, r(), 0, 1, 0); }
      }
      const n = Math.floor((bas ? 6 : 9) + 6 * force);
      for (let k = 0; k < n; k++) {
        const d = R * (nu ? 1.3 : 1.35) * Math.sqrt((k + 0.4) / n), a = k * 2.399 + r() * 0.8, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, h = Math.max(-0.05, dome(d)), g = r();
        // Les plus grands au cœur de la colonie ; le reste selon le dosage du lieu.
        let q2 = g;
        const est = (part: number) => (q2 -= part) < 0;
        if (nu ? g < 0.3 + gorgone * 0.6 : !bas && k < 2 && g < 0.35 + gorgone) met('gorgone', px, pz, ech * (1.15 + 0.9 * r()), coul(), h - 0.08, 0.75);
        else if (!bas && !nu && k === 2 && g < tonneau * 5) met('tonneau', px, pz, ech * (0.8 + 0.6 * r()), coul(), h - 0.1, 0.8);
        else if (est(gorgone * 0.55)) met('gorgone', px, pz, ech * (0.7 + 0.5 * r()), coul(), h - 0.06, 0.75);
        else if (est(branchu)) met('branchu', px, pz, ech * (0.55 + 0.5 * r()), coul(), h - 0.04);
        else if (est(table)) met('table', px, pz, ech * (0.55 + 0.6 * r()), coul(), h - 0.05);
        else if (est(cerveau)) met('cerveau', px, pz, ech * (0.2 + 0.28 * r()), coul(), h - 0.03, 0.3);
        else if (est(tubes)) met('tubes', px, pz, ech * (0.6 + 0.5 * r()), coul(), h - 0.05, 0.7);
        else if (est(anemone)) met('anemone', px, pz, ech * (0.5 + 0.4 * r()), 6 + Math.floor(r() * 3), h - 0.03, 0.4);
        else this.semis[2].plus(px, sol.y + h - 0.02, pz, r() * 6.283, 0.35 + 0.35 * r(), r(), (r() < mi.algues[0] ? 0 : r() < 0.5 * (1 + mi.algues[1] - mi.algues[2]) ? 1 : 2), r(), sol.nx, sol.ny, sol.nz);
      }
    }
  }

  private flottants(x0: number, z0: number, r: () => number) {
    const M = this.semis[this.fin + 1], B = this.semis[this.fin + 2];
    const x = x0 + r() * COTE, z = z0 + r() * COTE, a = r(), b = r();
    situer(x, z);
    poser(x, z);
    const fond = sol.y;
    // Méduses en petits groupes, en pleine eau ; plus nombreuses vers les grands fonds.
    if (a < 0.1 + 0.35 * adouci(-30, -42, fond) && ici.bord > 8 && !ici.champ && foret(x, z) < 0.2) {
      const n = 2 + Math.floor(b * 4);
      for (let k = 0; k < n; k++) M.plus(x + (r() - 0.5) * 11, Math.min(-6, fond + 9 + r() * 9), z + (r() - 0.5) * 11, 0, 0.22 + 0.3 * r() ** 2, r(), r(), r(), 0, 1, 0);
    }
    // Autour de certaines affiches, une nuée de méduses, à bonne distance de l'œil.
    const mi = milieu(ici.chez);
    for (let k = 0; k < (mi.meduses ?? 0) * 2; k++) {
      const mx = x0 + r() * COTE, mz = z0 + r() * COTE, e = r(), l = (situer(mx, mz), ici.chez), f = (mx - l.ox) * l.dx + (mz - l.oz) * l.dz, c = Math.abs((mx - l.ox) * l.dz - (mz - l.oz) * l.dx);
      if (ici.loin > 78 || ici.bord < -l.e * 0.45 || Math.hypot(mx - l.ox, mz - l.oz) < 9 || (c < 3 && f > 0 && f < 26)) continue;
      M.plus(mx, Math.min(-4, l.y + 5 + 18 * r()), mz, 0, 0.22 + 0.62 * e ** 2.2, r(), r() * 0.45, r(), 0, 1, 0);
    }
    // Suintements : une colonne de bulles par-ci par-là.
    if (r() < 0.11 && ici.bord > -6 && !ici.champ && foret(x, z) < 0.5) { poser(x, z); B.plus(x, sol.y, z, 0, 0.8 + 0.5 * b, 0, 0, r(), 0, 1, 0); }
  }

  /** Anguilles jardinières : une colonie dans le sable, aux pieds du nageur. */
  private jardinieres(x0: number, z0: number, r: () => number) {
    situer(x0 + COTE / 2, z0 + COTE / 2);
    if (!milieu(ici.chez).anguilles || ici.loin > 96) return;
    const A = this.semis[this.champs.length - 1], N = 26, p = COTE / N;
    for (let k = 0; k < N * N; k++) {
      const x = x0 + ((k % N) + r()) * p, z = z0 + (Math.floor(k / N) + r()) * p, a = r(), b = r(), c = r();
      situer(x, z);
      const e = Math.hypot(x - ici.chez.ox, z - ici.chez.oz);
      if (e < 3.2 || ici.bord < 2 || a > adouci(0.44, 0.6, nappe(x * 0.09 + 21, z * 0.09 + 63, 2)) * 0.8) continue;
      poser(x, z);
      if (sol.ny > 0.93) A.plus(x, sol.y - 0.02, z, b * 6.283, 0.55 + 0.65 * c, r(), r() < 0.62 ? 0 : 1, r(), sol.nx, sol.ny, sol.nz);
    }
  }

  /** Sème les cellules qui manquent autour d'un point : les plus proches d'abord, `max` au plus. */
  semerAutour(c: THREE.Vector3, max = Infinity, rayon = RAYON) {
    const i0 = Math.floor((c.x - RAYON - MONDE.x0) / COTE), i1 = Math.floor((c.x + RAYON - MONDE.x0) / COTE);
    const j0 = Math.floor((c.z - RAYON - MONDE.z0) / COTE), j1 = Math.floor((c.z + RAYON - MONDE.z0) / COTE);
    let fait = false;
    while (max-- > 0) {
      let mieux = -1, dm = rayon;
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

  private densite = 1;
  suivre(cam: THREE.PerspectiveCamera) {
    const c = cam.position;
    if (this.monde.densite !== this.densite) {
      // En douceur : quelques pour cent par image.
      this.densite += THREE.MathUtils.clamp(this.monde.densite - this.densite, -0.01, 0.01);
      this.champs.forEach((h) => h.eclaircir(this.densite));
      this.vu.y = 1e6;
    }
    // Un saut (menu, arrivée) sème tout de suite ; à la nage, une cellule par image suffit.
    const bond = (c.x - this.vu.x) ** 2 + (c.z - this.vu.z) ** 2 > 900;
    const neuf = this.semerAutour(c, bond ? Infinity : 1, bond ? DEPART : RAYON);
    if (!neuf && !bond && c.distanceToSquared(this.vu) < 0.36 && Math.abs(cam.quaternion.dot(this.vuQ)) > 0.99985 && cam.fov === this.vuFov) return;
    this.vu.copy(c); this.vuQ.copy(cam.quaternion); this.vuFov = cam.fov;
    this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.tronc.setFromProjectionMatrix(this.pv);
    // La tête hors de l'eau, rien ne se voit au-delà des parois de la salle.
    // Du large, la surface cache le jardin de la grotte.
    const lac = c.y > 0 && surLeLac(c.x, c.z), cache = c.y < 0 && !surLeLac(c.x, c.z, -14), sx = REPERE.x + REPERE.s * 30, sz = REPERE.z + REPERE.c * 30;
    const v = this.vues;
    let n = 0;
    for (let k = 0; k < this.cellules.length; k++) {
      const q = this.cellules[k];
      if (!q) continue;
      q.d = Math.hypot(q.x - c.x, q.z - c.z);
      if (q.d > RAYON || (lac && Math.hypot(q.x - sx, q.z - sz) > 74)) continue;
      // Rangées de la plus proche à la plus lointaine.
      let a = n++;
      while (a > 0 && v[a - 1].d > q.d) { v[a] = v[a - 1]; a--; }
      v[a] = q;
    }
    this.champs.forEach((h, e) => {
      const jardin = cache && e >= this.lianes && e <= this.lianes + PLANTES.length;
      h.debut();
      for (let a = 0; a < n; a++) if (!jardin || Math.hypot(v[a].x - sx, v[a].z - sz) > 80) h.ajouter(v[a].lots[e], c, this.plans, 2.2);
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
        if (dx * dx + dz * dz > 8100 || e[w + 5] > 0.75 * this.dv) continue;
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
  /** Triangles réellement envoyés à la dernière image. */
  get triangles() { return this.champs.reduce((t, c) => t + c.mailles.reduce((u, m, i) => u + (m.geometry.index!.count / 3) * c.total[i], 0), 0); }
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
