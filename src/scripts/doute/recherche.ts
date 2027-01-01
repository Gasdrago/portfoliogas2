/** Le plus petit trait qui fait changer d'avis : on en essaie des centaines, on garde le plus court qui suffit. */
import { COTE, type Reseau } from './reseau';
import { GOMME, PLUME, couvrir, poser } from './encre';

export interface Trouvaille { p: number[]; gomme: boolean; vers: number; suffit: boolean }

interface Essai { a: number[]; gomme: boolean; note: number; marge: number; long: number }

/** Courbe de Bézier à trois points. */
function courbe(a: number[]): number[] { const p: number[] = []; for (let i = 0; i <= 10; i++) { const t = i / 10, u = 1 - t; p.push(u * u * a[0] + 2 * u * t * a[2] + t * t * a[4], u * u * a[1] + 2 * u * t * a[3] + t * t * a[5]); } return p; }
const longueur = (a: number[]) => (Math.hypot(a[2] - a[0], a[3] - a[1]) + Math.hypot(a[4] - a[2], a[5] - a[3]) + Math.hypot(a[4] - a[0], a[5] - a[1])) / 2;

export function chercher(r: Reseau, x: Float32Array, hasard: () => number = Math.random): Trouvaille {
  const q = Float32Array.from(r.penser(x)), ordre = [...q.keys()].sort((a, b) => q[b] - q[a]), de = ordre[0];
  let mieux: (Essai & { vers: number }) | null = null;
  const y = new Float32Array(x.length);
  // Le deuxième d'abord ; les suivants seulement s'il résiste.
  for (const vers of ordre.slice(1, 4)) {
    r.penser(x);
    const g = Float32Array.from(r.pencher(vers, de)), ajout: number[] = [], retrait: number[] = [];
    let A = 0, R = 0;
    for (let i = 0; i < g.length; i++) { const bord = Math.min(i % COTE, COTE - 1 - (i % COTE), (i / COTE) | 0, COTE - 1 - ((i / COTE) | 0)) < 2; ajout.push((A += bord ? 0 : Math.max(0, g[i]) * (1 - x[i]))); retrait.push((R += Math.max(0, -g[i]) * x[i])); }
    const juger = (a: number[], gomme: boolean): Essai => {
      for (let i = 0; i < 6; i++) a[i] = Math.max(1.6, Math.min(COTE - 1.6, a[i]));
      const c = couvrir(courbe(a), gomme ? GOMME : PLUME);
      let touche = 0;
      for (let i = 0; i < c.length; i++) touche += c[i] * x[i];
      y.set(x); poser(y, c, gomme);
      r.penser(y);
      let autre = -1e9;
      for (let j = 0; j < 10; j++) if (j !== vers && r.z[j] > autre) autre = r.z[j];
      const marge = r.z[vers] - autre, long = longueur(a);
      // Un geste franc : ni crochet, ni pli.
      const pli = Math.hypot(a[2] - (a[0] + a[4]) / 2, a[3] - (a[1] + a[5]) / 2) / Math.max(1, Math.hypot(a[4] - a[0], a[5] - a[1]));
      // Un trait qui prolonge le dessin se comprend mieux qu'une tache à côté.
      // Il faut franchir la bascule, nettement, avec le moins d'encre possible.
      return { a, gomme, marge, long, note: Math.min(marge, 0.9) * 3 - (marge > 0.9 ? 0 : 1) - long * 0.16 - Math.max(0, 3.4 - long) * 0.9 - (gomme ? 1.2 : 0) - (touche < 1.5 ? 1.6 : 0) - Math.max(0, pli - 0.3) * 2.5 };
    };
    const E: Essai[] = [];
    for (let n = 0; n < 260; n++) {
      const gomme = R > 0 && hasard() < 0.22, c = gomme ? retrait : ajout, t = hasard() * (gomme ? R : A);
      let i = c.findIndex((v) => v >= t);
      if (i < 0) i = (hasard() * 784) | 0;
      const cx = (i % COTE) + hasard(), cy = ((i / COTE) | 0) + hasard(), w = hasard() * 6.283, l = 0.6 + hasard() ** 1.5 * (gomme ? 5 : 8), b = (hasard() - 0.5) * l;
      E.push(juger([cx - Math.cos(w) * l, cy - Math.sin(w) * l, cx - Math.sin(w) * b, cy + Math.cos(w) * b, cx + Math.cos(w) * l, cy + Math.sin(w) * l], gomme));
    }
    E.sort((a, b) => b.note - a.note);
    for (const d of E.slice(0, 7)) {
      let m = d;
      for (let n = 0, f = 2.4; n < 70; n++, f *= 0.97) { const s = juger(m.a.map((v) => v + (hasard() + hasard() - 1) * f), m.gomme); if (s.note > m.note) m = s; }
      if (!mieux || m.note > mieux.note) mieux = { ...m, vers };
    }
    if (mieux && mieux.marge > 0.25) break;
  }
  const m = mieux!;
  // Un trait se fait de haut en bas, ou de gauche à droite.
  let p = courbe(m.a);
  const n = p.length;
  if (p[n - 1] - p[1] + (p[n - 2] - p[0]) * 0.5 < 0) { const t: number[] = []; for (let i = n - 2; i >= 0; i -= 2) t.push(p[i], p[i + 1]); p = t; }
  return { p, gomme: m.gomme, vers: m.vers, suffit: m.marge > 0 };
}
