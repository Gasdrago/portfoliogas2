/** Les chemins des grands nageurs : rondes devant chaque affiche, compagnies le long du courant. Les rochers s'en écartent. */
import * as THREE from 'three';
import { large, versMonde } from '../grotte';
import { adouci, fondDe } from '../plan';
import { arches } from '../rochers';
import { LIEUX, ligne } from './lieux';
import { COMPAGNIES, devantOeil, hauteurVue, milieu, type Espece } from './milieux';

export interface Route {
  qui: Espece; n: number; taille: number; ecarts: [number, number, number]; petit?: number;
  ligne: THREE.CatmullRomCurve3; long: number; allure: number;
  /** Centre et rayon, pour ne suivre que les groupes proches. */
  c: THREE.Vector3; r: number;
  /** Compagnie : là où le nageur la déclenche. */
  depart?: THREE.Vector3;
}

/** Demi-épaisseur, du ventre au dos, battement compris. */
export const gabarit = (qui: Espece, taille: number) => taille * (qui === 'manta' || qui === 'aigle' ? 0.16 : qui === 'tortue' ? 0.3 : 0.13);
/** Demi-largeur du groupe entier. */
const front = (r: Pick<Route, 'qui' | 'n' | 'taille' | 'ecarts'>) => Math.ceil((r.n - 1) / 2) * r.ecarts[1] * 1.3 + r.taille * (r.qui === 'manta' || r.qui === 'aigle' ? 0.5 : 0.35);
/** Entre le sable et la surface. */
const plafonner = (y: number, x: number, z: number, qui: Espece, taille: number) => {
  const e = gabarit(qui, taille);
  return Math.min(-1.6 - e, Math.max(y, fondDe(x, z) + e + 1.5));
};

let toutes: Route[] | undefined;
export const routes = (): Route[] => {
  if (toutes) return toutes;
  const r: Route[] = [];
  const ajouter = (pts: THREE.Vector3[], ferme: boolean, reste: Pick<Route, 'qui' | 'n' | 'taille' | 'ecarts' | 'petit' | 'allure' | 'depart'>) => {
    const l = new THREE.CatmullRomCurve3(pts, ferme, 'centripetal'), s = new THREE.Sphere().setFromPoints(pts);
    l.arcLengthDivisions = 160;
    r.push({ ...reste, ligne: l, long: l.getLength(), c: s.center, r: s.radius });
  };
  LIEUX.forEach((l) => milieu(l).troupes.forEach((t) => {
    const pts: THREE.Vector3[] = [], N = 14, large2 = t.f * l.m, h = hauteurVue(l, t.f, t.v);
    for (let k = 0; k < N; k++) {
      // Une boucle un peu bosselée, pas un manège.
      const a = ((t.allure < 0 ? -k : k) / N) * Math.PI * 2, q = 1 + 0.1 * Math.sin(a * 2 + l.x) + 0.05 * Math.sin(a * 3 + l.z);
      const [x, z] = devantOeil(l, t.f + Math.sin(a) * t.rf * q, (t.c + Math.cos(a) * t.rc * q) * large2);
      pts.push(new THREE.Vector3(x, plafonner(h + Math.sin(a * 2 + 1) * t.taille * 0.12, x, z, t.qui, t.taille), z));
    }
    ajouter(pts, true, { ...t, allure: Math.abs(t.allure) });
  }));
  // La tortue de la grotte habite la salle, entre la gorge et la façade.
  ajouter(Array.from({ length: 10 }, (_, k) => {
    const a = (k / 10) * Math.PI * 2, [x, z] = versMonde(1 + Math.cos(a) * 6, 54 + Math.sin(a) * 6);
    return new THREE.Vector3(x, -6 + 1.4 * Math.sin(a * 2), z);
  }), true, { qui: 'tortue', n: 1, taille: 1.25, ecarts: [0, 0, 0], allure: 0.75 });
  const voie = ligne(), p = new THREE.Vector3(), d = new THREE.Vector3(), u = new THREE.Vector3();
  /** Direction du courant, à plat, dans u ; position dans p, regard dans d. */
  const cap = (s: number) => { voie.lire(s - 2, u, d); voie.lire(s + 2, p, d); u.subVectors(p, u).setY(0).normalize(); voie.lire(s, p, d); };
  COMPAGNIES.forEach((q) => {
    // Le nageur quitte une merveille des yeux, regarde droit devant, puis se tourne vers la suivante : la compagnie est pour cet entre-deux.
    const l0 = LIEUX[q.de], o = voie.oeils[q.de], s1 = voie.oeils[q.de + 1] - 30, arc = arches().find((a) => a.i === q.de);
    // Les plus gros attendent que l'arche soit passée.
    let sa = 0, sb = 0, deb = o + l0.d + l0.e * 0.6;
    if (arc && q.taille > 4) for (let s = deb, m = Infinity; s < s1; s += 2) { voie.lire(s, p, d); const e = Math.hypot(p.x - arc.x, p.z - arc.z); if (e < m) { m = e; deb = s + 8; } }
    for (let s = deb; s <= s1; s += 2) {
      cap(s);
      if (u.x * d.x + u.z * d.z < 0.92 * Math.hypot(d.x, d.z)) deb = s + 2;
      else if (s - deb > sb - sa) { sa = deb; sb = s; }
    }
    const s0 = sa - 8, fin = Math.min(s1, sb + 46), N = Math.max(5, Math.round((fin - s0) / 11)), depart = new THREE.Vector3();
    voie.lire(s0, depart, d);
    const vue = new THREE.Vector3(), oeil = new THREE.Vector3(), large2 = front(q) * 0.75, E = 24;
    /** Le meilleur chemin de bout en bout : au bord de l'image, le long du courant, puis au large, sans toucher la pierre. */
    const tracer = (cote: number) => {
      let cout: number[] = [];
      const venus: number[][] = [], lieux: THREE.Vector3[][] = [];
      for (let k = 0; k <= N; k++) {
        const s = s0 + ((fin - s0) * k) / N, f = k / N;
        // Le nageur la suit de vingt-quatre mètres : c'est de là qu'elle doit rester dans l'image.
        voie.lire(Math.max(s0, s - 24), oeil, vue);
        cap(s);
        const voulu = q.ecart + 16 * (1 - adouci(12, 34, s - s0)) + 16 * adouci(0.8, 1, f), y = p.y + q.h + 4 * adouci(0.78, 1, f), ici: number[] = [], rang: THREE.Vector3[] = [], de: number[] = [];
        for (let i = 0; i < E; i++) {
          const e = q.ecart * 0.5 + i * 1.6, x = p.x - u.z * e * cote, z = p.z + u.x * e * cote;
          let g = Math.abs(e - voulu) * 0.12;
          if (s - s0 > 30 && f < 0.85) g += Math.max(0, (Math.abs(Math.atan2(vue.x * (z - oeil.z) - vue.z * (x - oeil.x), vue.x * (x - oeil.x) + vue.z * (z - oeil.z))) * 180) / Math.PI - 24) * 0.2;
          for (const [cx, cz] of [[x, z], [x - u.z * large2, z + u.x * large2], [x + u.z * large2, z - u.x * large2]]) g += Math.max(0, fondDe(cx, cz) + q.taille * 0.15 + 2.5 - Math.min(y, -3));
          for (const l of LIEUX) if (l.id !== 'petra') g += Math.max(0, l.e + large2 + 1 - Math.hypot(x - l.x, z - l.z)) * 2;
          g += Math.max(0, large2 + 8 - large(x, z)) * 3;
          if (arc) {
            const c = Math.cos(arc.cap), n = Math.sin(arc.cap), dx = x - arc.x, dz = z - arc.z;
            g += Math.max(0, large2 + 13 - Math.hypot(Math.abs(dx * c - dz * n) - arc.l / 2, dx * n + dz * c)) * 9;
          }
          let mieux = k ? Infinity : 0, j0 = 0;
          for (let j = 0; k && j < E; j++) { const t = cout[j] + 0.03 * ((i - j) * 1.6) ** 2; if (t < mieux) { mieux = t; j0 = j; } }
          ici.push(mieux + g); de.push(j0); rang.push(new THREE.Vector3(x, plafonner(y, x, z, q.qui, q.taille), z));
        }
        cout = ici; venus.push(de); lieux.push(rang);
      }
      let i = cout.indexOf(Math.min(...cout));
      const total = cout[i], pts: THREE.Vector3[] = [];
      for (let k = N; k >= 0; k--) { pts.unshift(lieux[k][i]); i = venus[k][i]; }
      return { total, pts };
    };
    // Son côté préféré, sauf si la roche y prend trop de place.
    const x = tracer(q.cote), y = tracer(-q.cote);
    ajouter(y.total + 3 < x.total ? y.pts : x.pts, false, { ...q, depart });
  });
  return (toutes = r);
};

let points: { x: number; z: number; bas: number; r: number }[] | undefined;
/** Vrai si un rocher de rayon r et de sommet `haut` barrerait la route d'un groupe. */
export const barre = (x: number, z: number, r: number, haut: number): boolean => {
  if (!points) {
    points = [];
    const p = new THREE.Vector3();
    for (const v of routes()) for (let k = 0, n = Math.ceil(v.long / 4); k < n; k++) { v.ligne.getPointAt(k / n, p); points.push({ x: p.x, z: p.z, bas: p.y - gabarit(v.qui, v.taille) - v.ecarts[2], r: front(v) }); }
  }
  return points.some((p) => haut > p.bas - 0.6 && Math.hypot(p.x - x, p.z - z) < p.r + r + 0.6);
};
