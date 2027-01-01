/**
 * Calcul de structure d'une lettre : élasticité plane, éléments finis carrés, base encastrée.
 * La matrice est factorisée une fois (Cholesky en ligne de ciel) ; chaque appui n'est plus qu'une descente-remontée.
 */
const NU = 0.3;
const PLEIN = 0.04;

/** Raideur d'un élément carré (contrainte plane, E = 1), noeuds dans le sens horaire depuis le haut à gauche. */
const KE = (() => {
  const k = new Float64Array(64), g = 1 / Math.sqrt(3), d = 1 / (1 - NU * NU);
  const D = [d, NU * d, (d * (1 - NU)) / 2];
  for (const x of [-g, g]) for (const y of [-g, g]) {
    const dx = [-(1 - y), 1 - y, 1 + y, -(1 + y)].map((v) => v / 2), dy = [-(1 - x), -(1 + x), 1 + x, 1 - x].map((v) => v / 2);
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      k[(a * 2) * 8 + b * 2] += (D[0] * dx[a] * dx[b] + D[2] * dy[a] * dy[b]) / 4;
      k[(a * 2) * 8 + b * 2 + 1] += (D[1] * dx[a] * dy[b] + D[2] * dy[a] * dx[b]) / 4;
      k[(a * 2 + 1) * 8 + b * 2] += (D[1] * dy[a] * dx[b] + D[2] * dx[a] * dy[b]) / 4;
      k[(a * 2 + 1) * 8 + b * 2 + 1] += (D[0] * dy[a] * dy[b] + D[2] * dx[a] * dx[b]) / 4;
    }
  }
  return k;
})();

/** Ce qui se calcule dans un fil à part, et se transmet tel quel. */
export interface Facteur {
  l: number;
  h: number;
  /** Cases pleines, et leurs huit inconnues (−1 : bloquée). */
  cases: Int32Array;
  ddl: Int32Array;
  n: number;
  debut: Int32Array;
  premier: Int32Array;
  L: Float64Array;
}

/** Ordre de Cuthill-McKee renversé : resserre la matrice autour de sa diagonale. */
function ordonner(nb: number, voisins: Int32Array): { ordre: Int32Array; morceaux: number[] } {
  const deg = (i: number) => { let c = 0; for (let k = 0; k < 8; k++) if (voisins[i * 8 + k] >= 0) c++; return c; };
  const vu = new Uint8Array(nb), ordre = new Int32Array(nb);
  let fin = 0;
  const morceaux: number[] = [];
  const parcourir = (depart: number, garder: boolean) => {
    const debut = fin, marque = garder ? vu : new Uint8Array(nb), file = garder ? ordre : new Int32Array(nb);
    let t = garder ? debut : 0, q = t;
    file[q++] = depart; marque[depart] = 1;
    while (t < q) {
      const i = file[t++], a: number[] = [];
      for (let k = 0; k < 8; k++) { const j = voisins[i * 8 + k]; if (j >= 0 && !marque[j]) { marque[j] = 1; a.push(j); } }
      a.sort((x, y) => deg(x) - deg(y));
      for (const j of a) file[q++] = j;
    }
    if (garder) fin = q;
    return file[q - 1];
  };
  for (let i = 0; i < nb; i++) if (!vu[i]) { morceaux.push(fin); parcourir(parcourir(parcourir(i, false), false), true); }
  return { ordre, morceaux };
}

export function ranger(l: number, h: number, rho: Float32Array): Facteur {
  const N = l + 1, cases: number[] = [];
  for (let i = 0; i < l * h; i++) if (rho[i] > PLEIN) cases.push(i);
  const num = new Int32Array(N * (h + 1)).fill(-1), noeuds: number[] = [];
  const coins = (c: number) => { const y = (c / l) | 0, a = y * N + (c - y * l); return [a, a + 1, a + N + 1, a + N]; };
  for (const c of cases) for (const k of coins(c)) if (num[k] < 0) { num[k] = noeuds.length; noeuds.push(k); }
  const nb = noeuds.length, voisins = new Int32Array(nb * 8).fill(-1);
  // Deux noeuds se voient s'ils partagent une case pleine.
  const lier = (a: number, b: number) => { for (let k = 0; k < 8; k++) { const v = voisins[a * 8 + k]; if (v === b) return; if (v < 0) { voisins[a * 8 + k] = b; return; } } };
  for (const c of cases) { const q = coins(c); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) lier(num[q[a]], num[q[b]]); }
  const { ordre, morceaux } = ordonner(nb, voisins), inc = new Int32Array(nb).fill(-1);
  let n = 0;
  // Chaque morceau tient par son pied : un accent ne tombe pas.
  morceaux.forEach((d, m) => {
    const bout = ordre.slice(d, morceaux[m + 1] ?? nb), pied = bout.reduce((a, i) => Math.max(a, (noeuds[i] / N) | 0), 0);
    for (let k = bout.length - 1; k >= 0; k--) if (((noeuds[bout[k]] / N) | 0) < pied - 2) { inc[bout[k]] = n; n += 2; }
  });

  const ddl = new Int32Array(cases.length * 8), premier = new Int32Array(n).map((_, i) => i);
  cases.forEach((c, e) => {
    const q = coins(c);
    let m = n;
    for (let a = 0; a < 4; a++) { const i = inc[num[q[a]]]; ddl[e * 8 + a * 2] = i; ddl[e * 8 + a * 2 + 1] = i < 0 ? -1 : i + 1; if (i >= 0) m = Math.min(m, i); }
    for (let a = 0; a < 8; a++) { const i = ddl[e * 8 + a]; if (i >= 0 && premier[i] > m) premier[i] = m; }
  });
  const debut = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) debut[i + 1] = debut[i] + i - premier[i] + 1;
  return { l, h, cases: Int32Array.from(cases), ddl, n, debut, premier, L: new Float64Array(0) };
}

export function calculer(F: Facteur, rho: Float32Array, puissance = 1): Facteur {
  const { cases, ddl, n, debut, premier } = F, L = new Float64Array(debut[n]);
  cases.forEach((c, e) => {
    const r = Math.max(1e-4, puissance === 1 ? rho[c] : rho[c] ** puissance);
    for (let a = 0; a < 8; a++) { const i = ddl[e * 8 + a]; if (i < 0) continue; for (let b = 0; b < 8; b++) { const j = ddl[e * 8 + b]; if (j >= 0 && j <= i) L[debut[i] + j - premier[i]] += r * KE[a * 8 + b]; } }
  });
  for (let i = 0; i < n; i++) {
    const di = debut[i] - premier[i], mi = premier[i];
    for (let j = mi; j <= i; j++) {
      const dj = debut[j] - premier[j], m = Math.max(mi, premier[j]);
      let s = L[di + j];
      for (let k = m; k < j; k++) s -= L[di + k] * L[dj + k];
      L[di + j] = j === i ? Math.sqrt(Math.max(s, 1e-12)) : s / L[dj + j];
    }
  }
  return { ...F, L };
}

export const factoriser = (l: number, h: number, rho: Float32Array) => calculer(ranger(l, h, rho), rho);

/** Résout sur place : f entre, le déplacement sort. */
export function resoudre(F: Facteur, f: Float64Array): Float64Array {
  const { n, L, debut, premier } = F;
  for (let i = 0; i < n; i++) {
    const d = debut[i] - premier[i];
    let s = f[i];
    for (let k = premier[i]; k < i; k++) s -= L[d + k] * f[k];
    f[i] = s / L[d + i];
  }
  for (let i = n - 1; i >= 0; i--) {
    const d = debut[i] - premier[i], v = (f[i] /= L[d + i]);
    for (let k = premier[i]; k < i; k++) f[k] -= L[d + k] * v;
  }
  return f;
}

/** Poussée répartie sous le doigt (x, y en cases). */
export function pousser(F: Facteur, x: number, y: number, r: number, fx: number, fy: number): Float64Array {
  const f = new Float64Array(F.n), p = new Float64Array(F.cases.length);
  let t = 0;
  F.cases.forEach((c, e) => { const j = (c / F.l) | 0, d = ((c - j * F.l + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2) / (r * r); if (d < 1) t += p[e] = (1 - d) ** 2; });
  if (!t) return f;
  p.forEach((v, e) => { if (v) for (let a = 0; a < 4; a++) { const i = F.ddl[e * 8 + a * 2]; if (i >= 0) { f[i] += (fx * v) / t / 4; f[i + 1] += (fy * v) / t / 4; } } });
  return f;
}

/** Gonflement local : pincée par le doigt ou trempée par le froid, la matière pousse de tous les côtés. */
export function gonfler(F: Facteur, rho: Float32Array, e0: (x: number, y: number, c: number) => number): Float64Array {
  const f = new Float64Array(F.n), s = [-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5];
  F.cases.forEach((c, e) => {
    const j = (c / F.l) | 0, v = (e0(c - j * F.l + 0.5, j + 0.5, c) * rho[c]) / (1 - NU);
    if (v) for (let a = 0; a < 8; a++) { const i = F.ddl[e * 8 + a]; if (i >= 0) f[i] += v * s[a]; }
  });
  return f;
}

/** Champ lu par l'image : (σx − σy, 2τ, déplacement x, déplacement y) au centre de chaque case. */
export function lire(F: Facteur, u: Float64Array, sortie = new Float32Array(F.l * F.h * 4)): Float32Array {
  const k = 1 / (1 + NU);
  for (let e = 0; e < F.cases.length; e++) {
    const o = e * 8, v = (a: number) => { const i = F.ddl[o + a]; return i < 0 ? 0 : u[i]; };
    const x0 = v(0), y0 = v(1), x1 = v(2), y1 = v(3), x2 = v(4), y2 = v(5), x3 = v(6), y3 = v(7);
    const c = F.cases[e] * 4;
    sortie[c] = (k * (x1 + x2 - x0 - x3 - (y2 + y3 - y0 - y1))) / 2;
    sortie[c + 1] = (k * (x2 + x3 - x0 - x1 + (y1 + y2 - y0 - y3))) / 2;
    sortie[c + 2] = (x0 + x1 + x2 + x3) / 4;
    sortie[c + 3] = (y0 + y1 + y2 + y3) / 4;
  }
  return sortie;
}

/** Énergie portée par chaque case : ce que la lettre perdrait si on l'enlevait. */
export function energie(F: Facteur, u: Float64Array): Float64Array {
  const E = new Float64Array(F.cases.length), q = new Float64Array(8);
  for (let e = 0; e < E.length; e++) {
    for (let a = 0; a < 8; a++) { const i = F.ddl[e * 8 + a]; q[a] = i < 0 ? 0 : u[i]; }
    let s = 0;
    for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) s += q[a] * KE[a * 8 + b] * q[b];
    E[e] = s;
  }
  return E;
}
