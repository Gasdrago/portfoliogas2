/** Les plantes de l'air, dans la grotte : fougères, palmiers, bananiers, monsteras, buissons en fleurs, nénuphars. */
import * as THREE from 'three';
import type { Uniformes } from '../matieres';
import type { Portee } from './champ';
import { Corps, type V } from './corps';
import { hasard } from './lieux';
import { matiere } from './lumiere';

export const PLANTES = ['fougere', 'palmier', 'bananier', 'monstera', 'fleuri', 'nenuphar'] as const;
export type Plante = (typeof PLANTES)[number];
export const PORTEE_FEUILLAGES: Portee = { plein: 60, fin: 150, reste: 0.5 };

/** Ce qu'est un sommet (aV.w) : limbe, bois, pétale, cœur de fleur. aV.xyz : travers, le long, souplesse. */
const LIMBE = 0, BOIS = 1, PETALE = 2, COEUR = 3;

interface Axe { base: V; az: number; elan: number; long: number; chute: number }
/** Un point de l'axe d'une feuille : elle s'élance, puis retombe. */
const axe = ({ base, az, elan, long, chute }: Axe, t: number): V => {
  const h = Math.cos(elan) * long * t * (1 - 0.12 * chute * t), y = Math.sin(elan) * long * t - chute * long * t * t * 0.5;
  return [base[0] + Math.cos(az) * h, base[1] + y, base[2] + Math.sin(az) * h];
};
/** Une feuille entière, pliée le long de sa nervure. `large` : demi-largeur le long de l'axe, en part de longueur. */
const feuille = (c: Corps, a: Axe, large: (t: number) => number, pli: number, nu: number, nv: number, bord: (u: number, t: number) => number = () => 0, genre = LIMBE, souple = 1) => {
  const sx = -Math.sin(a.az), sz = Math.cos(a.az);
  c.voile(nu, nv, (u, t) => {
    const p = axe(a, t), s = u * 2 - 1, w = large(t) * a.long, e = Math.abs(s);
    return [p[0] + sx * s * w, p[1] + (pli * e + bord(s, t) * e * e) * w, p[2] + sz * s * w];
  }, (u, t) => [u * 2 - 1, t, souple * (0.15 + 0.85 * t), genre]);
};
const tige = (c: Corps, a: V, b: V, r0: number, r1: number, pans = 5, pas = 3, arc = 0, souple = 0) => {
  c.voile(pans, pas, (u, t) => {
    const an = u * Math.PI * 2, r = r0 + (r1 - r0) * t, k = Math.sin(t * Math.PI) * arc;
    return [a[0] + (b[0] - a[0]) * t + k + Math.cos(an) * r, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + Math.sin(an) * r];
  }, (u, t) => [u * 2 - 1, t, souple * t, BOIS], true, true);
};
/** Une palme : la nervure, et des folioles de part et d'autre. */
const palme = (c: Corps, a: Axe, n: number, foliole: (t: number) => number, epais: number, avance: number, tombe: number, r: () => number, souple = 1) => {
  const sx = -Math.sin(a.az), sz = Math.cos(a.az), L = a.long;
  c.voile(1, 6, (u, t) => { const p = axe(a, t), w = (u - 0.5) * 0.016 * L * (1.15 - t); return [p[0] + sx * w, p[1], p[2] + sz * w]; }, (_u, t) => [0, t, souple * t, LIMBE]);
  for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
    const t = 0.1 + (0.9 * (k + 0.5 + 0.3 * s * 0.5)) / n, p = axe(a, t), q = axe(a, Math.min(1.02, t + 0.03));
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], m = Math.hypot(dx, dy, dz) || 1;
    const l = foliole(t) * L * (0.92 + 0.16 * r()), av = avance + 0.5 * t, d: V = [sx * s + (dx / m) * av, (dy / m) * av - tombe * (0.5 + 0.5 * t), sz * s + (dz / m) * av], w = epais * L;
    const f = souple * (0.2 + 0.8 * t), A = c.pt(p, [0, t, f, LIMBE]);
    const mi = (o: number): V => [p[0] + d[0] * l * 0.42 + (dx / m) * o * w, p[1] + d[1] * l * 0.34 + (dy / m) * o * w, p[2] + d[2] * l * 0.42 + (dz / m) * o * w];
    const B = c.pt(mi(-1), [-1, 0.45, f, LIMBE]), C = c.pt(mi(1), [1, 0.45, f, LIMBE]);
    const D = c.pt([p[0] + d[0] * l, p[1] + d[1] * l - tombe * l * 0.35, p[2] + d[2] * l], [0, 1, f, LIMBE]);
    if (s > 0) { c.tri(A, C, B); c.tri(B, C, D); } else { c.tri(A, B, C); c.tri(B, D, C); }
  }
};

const fougere = (n: number, folioles: number) => {
  const c = new Corps(), r = hasard(71);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    palme(c, { base: [0, 0, 0], az: k * 2.399 + r() * 0.5, elan: 1.28 - 0.85 * t + 0.2 * r(), long: 0.72 + 0.4 * r(), chute: 0.9 + 0.5 * r() }, folioles,
      (u) => 0.24 * Math.sin(Math.min(1, 0.2 + u * 0.9) * Math.PI) ** 0.8 + 0.012, 0.5 / folioles * (folioles < 10 ? 1.1 : 0.85), 0.25, 0.12, r);
  }
  return c.geo();
};
const palmier = (n: number, folioles: number, pans: number) => {
  const c = new Corps(), r = hasard(19), T: V = [0.13, 1, 0.05];
  // Le stipe : renflé au pied, marqué d'anneaux, légèrement penché.
  c.voile(pans, 12, (u, t) => {
    const a = u * Math.PI * 2, w = 0.021 + 0.022 * Math.exp(-t * 11) + 0.0022 * Math.sin(t * 75) - 0.004 * t;
    return [T[0] * t ** 1.8 + Math.cos(a) * w, t - 0.03, T[2] * t * t + Math.sin(a) * w];
  }, (u, t) => [u * 2 - 1, t, 0.12 * t * t, BOIS], true, true);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    palme(c, { base: [T[0], T[1] - 0.04 + 0.03 * r(), T[2]], az: k * 2.399 + r() * 0.4, elan: 1.25 - 1.55 * t, long: 0.56 + 0.12 * r(), chute: 0.95 - 0.25 * t }, folioles,
      (u) => 0.36 * Math.sin(Math.min(1, 0.25 + u * 0.78) * Math.PI) ** 0.7 + 0.03, 0.24 / folioles, 0.45, 0.42, r);
  }
  for (let k = 0; k < 5; k++) { const a = k * 1.26; c.voile(6, 4, (u, w) => { const x = u * Math.PI * 2, y = w * Math.PI; return [T[0] + Math.cos(a) * 0.03 + Math.cos(x) * Math.sin(y) * 0.018, T[1] - 0.055 + Math.cos(y) * 0.022, T[2] + Math.sin(a) * 0.03 + Math.sin(x) * Math.sin(y) * 0.018]; }, () => [0, 0.5, 0.12, COEUR], true); }
  return c.geo();
};
const bananier = (n: number, nu: number, nv: number) => {
  const c = new Corps(), r = hasard(23);
  tige(c, [0, -0.03, 0], [0.01, 0.42, 0], 0.045, 0.026, 6, 2, 0, 0.1);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n, a: Axe = { base: [0, 0.36 + 0.05 * r(), 0], az: k * 2.399 + r() * 0.6, elan: 1.42 - 1.05 * t, long: 0.66 + 0.24 * r(), chute: 0.75 + 0.7 * t }, g = r() * 9;
    // Le vent a fendu les bords : chaque lanière tombe à sa façon.
    feuille(c, a, (u) => (u < 0.14 ? 0.012 : 0.165 * Math.sin(Math.min(1, ((u - 0.12) / 0.88) ** 0.8) * Math.PI) ** 0.55 + 0.004), 0.32, nu, nv, (s, u) => -0.55 * Math.abs(Math.sin(u * 17 + g + s)) ** 3 - 0.35);
  }
  return c.geo();
};
const monstera = (n: number, lobes: number) => {
  const c = new Corps(), r = hasard(37);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n, az = k * 2.399 + r() * 0.5, h = 0.75 - 0.55 * t + 0.15 * r(), d = 0.16 + 0.34 * t, pied: V = [Math.cos(az) * d, h, Math.sin(az) * d];
    c.voile(1, 4, (u, w) => [pied[0] * w ** 1.3 - Math.sin(az) * (u - 0.5) * 0.014, pied[1] * w ** 0.8, pied[2] * w ** 1.3 + Math.cos(az) * (u - 0.5) * 0.014], (_u, w) => [0, w, 0.7 * w, BOIS]);
    const L = 0.36 + 0.16 * r(), a: Axe = { base: pied, az: az + (r() - 0.5) * 0.7, elan: 0.15 - 0.5 * r(), long: L, chute: 0.5 + 0.4 * r() }, sx = -Math.sin(a.az), sz = Math.cos(a.az), fx = Math.cos(a.az), fz = Math.sin(a.az);
    // Des lobes partis de la nervure, séparés par des fentes.
    for (const s of [-1, 1]) for (let i = 0; i < lobes; i++) {
      const t0 = i / lobes, t1 = (i + 1) / lobes, w = 0.52 * Math.sin(Math.min(1, 0.32 + 0.68 * ((i + 0.5) / lobes)) * Math.PI) ** 0.6 + 0.07, p0 = axe(a, t0), p1 = axe(a, t1), av = 0.05 + 0.24 * t0 - (i ? 0 : 0.22);
      const bout = (f: number, o: number): V => { const m = p0.map((v, q) => v + (p1[q] - v) * f) as V; return [m[0] + sx * s * w * L * o + fx * av * L * o, m[1] + (0.12 * o - 0.34 * o * o) * L, m[2] + sz * s * w * L * o + fz * av * L * o]; };
      const f = 0.75, q = [c.pt(p0, [0, t0, f, LIMBE]), c.pt(p1, [0, t1, f, LIMBE]), c.pt(bout(0.12, 0.62), [s * 0.6, t0, f, LIMBE]), c.pt(bout(0.98, 0.62), [s * 0.6, t1, f, LIMBE]), c.pt(bout(0.72, 1), [s, t1, f, LIMBE])];
      for (const [x, y, z] of [[0, 1, 2], [1, 3, 2], [2, 3, 4]]) if (s > 0) c.tri(q[x], q[z], q[y]); else c.tri(q[x], q[y], q[z]);
    }
  }
  return c.geo();
};
/** Une fleur à cinq pétales ouverts, tournée vers `d`. */
const fleur = (c: Corps, o: V, d: THREE.Vector3, R: number, petales: number, creux: number, tour: number, pas: number) => {
  const u = new THREE.Vector3(d.z, 0.01, -d.x).normalize(), v = u.clone().cross(d).negate();
  const P = (a: number, l: number, h: number): V => [0, 1, 2].map((k) => o[k] + (u.getComponent(k) * Math.cos(a) + v.getComponent(k) * Math.sin(a)) * l + d.getComponent(k) * h) as V;
  for (let k = 0; k < petales; k++) {
    const a = tour + (k / petales) * 6.283, l = 3.3 / petales;
    c.voile(pas > 2 ? 4 : 2, pas, (x, t) => {
      const s = x * 2 - 1, b = 1 - 0.13 * s * s * t, w = (0.16 + 0.95 * Math.sin(Math.min(1, t * 0.72 + 0.06) * Math.PI) ** 1.1) * l * R, r = R * t * b;
      return P(a + (s * w) / Math.max(r, R * 0.34), r, creux * R * (t - 0.62 * t * t) + 0.05 * R * s + 0.05 * R * t * Math.sin(s * 5 + k));
    }, (x, t) => [x * 2 - 1, t, 0.8, PETALE]);
  }
  const b = c.pt(P(0, 0, creux * R * 0.9 + R * 0.35), [0, 1, 0.8, COEUR]), e = [0, 1, 2].map((k) => c.pt(P(k * 2.094, R * 0.09, 0), [0, 0, 0.8, COEUR]));
  for (let k = 0; k < 3; k++) c.tri(b, e[k], e[(k + 1) % 3]);
};
const fleuri = (feuilles: number, fleurs: number, pas: number) => {
  const c = new Corps(), r = hasard(43), d = new THREE.Vector3();
  const sur = (k: number, n: number, f: number) => { const h = 0.08 + 0.92 * ((k + 0.5) / n), a = k * 2.399 + r() * 0.4, s = Math.sqrt(1 - h * h); d.set(Math.cos(a) * s, h * 0.85 + 0.1, Math.sin(a) * s).normalize(); return f * (0.86 + 0.24 * r()); };
  for (let k = 0; k < feuilles; k++) {
    const R = sur(k, feuilles, 0.5), a = Math.atan2(d.z, d.x) + (r() - 0.5) * 1.4;
    feuille(c, { base: [d.x * R * 0.72, d.y * R * 0.9 + 0.05, d.z * R * 0.72], az: a, elan: d.y * 0.7 + (r() - 0.4) * 0.6, long: 0.2 + 0.12 * r(), chute: 0.8 }, (t) => 0.27 * Math.sin(Math.min(1, t ** 0.8) * Math.PI) ** 0.8 + 0.004, 0.35, 2, pas, () => 0, LIMBE, 0.6);
  }
  for (let k = 0; k < fleurs; k++) { const R = sur(k, fleurs, 0.56); fleur(c, [d.x * R, d.y * R + 0.05, d.z * R], d.clone(), 0.07 + 0.045 * r(), 5, 0.62, r() * 6, pas > 2 ? 4 : 2); }
  return c.geo();
};
const nenuphar = (bord: number, fleurs: number, petales: number) => {
  const c = new Corps(), r = hasard(97);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.399, D = k ? 0.42 * Math.sqrt(k) + 0.08 * r() : 0, x = Math.cos(a) * D, z = Math.sin(a) * D, R = 0.2 + 0.14 * r(), t = r() * 6.283, y = 0.012 + 0.012 * r();
    const o = c.pt([x, y, z], [0, 0, 0, LIMBE]), q: number[] = [];
    for (let i = 0; i <= bord; i++) { const an = t + 0.16 + (i / bord) * (6.283 - 0.32); q.push(c.pt([x + Math.cos(an) * R, y + 0.014 + 0.01 * Math.sin(an * 5 + k), z + Math.sin(an) * R], [Math.sin(an * 9), 1, 0, LIMBE])); }
    for (let i = 0; i < bord; i++) c.tri(o, q[i + 1], q[i]);
  }
  const h = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < fleurs; k++) { const a = 1.1 + k * 2.5, p: V = [Math.cos(a) * 0.36, 0.05, Math.sin(a) * 0.36]; fleur(c, p, h, 0.17, petales, 0.75, 0, 2); fleur(c, p, h, 0.12, petales - 1, 1.3, 0.4, 2); }
  return c.geo();
};

export const maillesFeuillages: Record<Plante, () => THREE.BufferGeometry[]> = {
  fougere: () => [fougere(12, 17), fougere(9, 8), fougere(6, 5)],
  palmier: () => [palmier(17, 26, 8), palmier(13, 12, 5)],
  bananier: () => [bananier(9, 4, 14), bananier(7, 2, 6)],
  monstera: () => [monstera(15, 6), monstera(10, 3)],
  fleuri: () => [fleuri(130, 13, 4), fleuri(64, 11, 2)],
  nenuphar: () => [nenuphar(14, 2, 9), nenuphar(7, 1, 6)],
};

/** Verts de chaque plante : à l'ombre, au soleil, ce qui la traverse ; puis brillance et part d'inclinaison de la pente. */
const VERTS: Record<Plante, [string, string, string, number, number]> = {
  fougere: ['.034, .085, .014', '.10, .175, .024', '.24, .40, .045', 0.25, 0.75],
  palmier: ['.036, .070, .016', '.095, .135, .030', '.24, .33, .05', 0.6, 0.12],
  bananier: ['.036, .095, .020', '.10, .175, .034', '.30, .46, .05', 0.8, 0.3],
  monstera: ['.018, .060, .018', '.045, .115, .026', '.13, .29, .035', 1.1, 0.6],
  fleuri: ['.020, .058, .015', '.050, .110, .024', '.15, .28, .035', 0.55, 0.7],
  nenuphar: ['.030, .080, .026', '.080, .140, .036', '.10, .17, .03', 1, 0],
};

export const matiereFeuillage = (eau: Uniformes, e: Plante) => { const [ombre, clair, passe, poli, pente] = VERTS[e]; return matiere(eau, /* glsl */ `
in vec4 aV; in vec4 iA; in vec4 iB; in vec4 iC;
centroid out vec4 vL; flat out vec3 vI;
void main(){
  vec3 pied = iA.xyz; float s = iB.x * garde(pied, iB.y);
  mat3 r = repere(normalize(mix(vec3(0., 1., 0.), iC.xyz, ${pente.toFixed(2)})));
  vec3 q = position, n = normal; q.xz = tourne(iA.w) * q.xz; n.xz = tourne(iA.w) * n.xz;
  vec3 p = r * q * s; vN = normalize(r * n);
  // Une brise : l'ensemble ploie, chaque feuille tremble un peu.
  float o = uTemps * 1.3 - dot(pied.xz, vec2(.21, .13)), f = aV.z;
  p += (courant(pied.xz) * (.022 + .012 * sin(o)) + vec3(0., 1., 0.) * .012 * sin(o * 1.9 + iB.w * 6.3 + position.x * 7. + position.z * 5.)) * f * s;
  ${e === 'nenuphar' ? 'p.y += .012 * sin(uTemps * .9 + pied.x + position.x * 2.) + .008 * sin(uTemps * 1.3 + pied.z + position.z * 3.);' : ''}
  vP = pied + p; vec3 ec = vP - uCam; vP += ec * .5 * exp(-dot(ec, ec) * 1.4) * step(.01, f);
  vL = aV; vI = iB.zwy;
  vSol = soleilA(vP) * ombreSimple(vP + uSoleil * .35); baigner(vP);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, /* glsl */ `
centroid in vec4 vL; flat in vec3 vI;
/* Rouge, magenta, orangé, blanc rosé. */
vec3 petale(float k){ return k < .5 ? vec3(.58, .020, .035) : k < 1.5 ? vec3(.56, .055, .27) : k < 2.5 ? vec3(.80, .27, .070) : vec3(.74, .55, .56); }
void main(){
  vec3 V = normalize(uCam - vP), n = normalize(vN); float k = hash21(vI.xy * 53.);
  if (vL.w > .5 && vL.w < 1.5) {
    if (!gl_FrontFacing) n = -n;
    vec3 a = ${e === 'palmier' ? 'mix(vec3(.13, .10, .07), vec3(.24, .19, .14), .5 + .5 * sin(vL.y * 150.))' : 'vec3(.055, .095, .026)'};
    rendre(a * (vSol * maille(vP) * max(dot(n, uSoleil), 0.) * .318 + ambiante(vP, n))); return;
  }
  if (vL.w > 1.5) {
    vec3 c = petale(vI.x), t; float pe = step(vL.w, 2.5);
    // Gorge sombre, veines fines, bord plus pâle.
    float ve = sin(vL.x * 16. + vL.y * 2.) * .5 + .5; vec3 go = vI.x > 1.5 && vI.x < 2.5 ? vec3(.45, .02, .03) : c * c * .5;
    c = mix(mix(go, c, adouci(.10, .52, vL.y + ve * .10)), mix(c, vec3(.9, .86, .82), .30), adouci(.62, 1., vL.y + .15 * abs(vL.x))) * (.86 + .14 * ve);
    c = mix(c, ${e === 'palmier' ? 'vec3(.10, .055, .02)' : 'vec3(.80, .48, .05)'}, 1. - pe);
    t = c * c * 1.3 + c * .25; rendre(lame(c, t * pe, n, V, vSol * maille(vP), 1.15)); return;
  }
  float nerv = adouci(.10, .02, abs(vL.x)), t = clamp(k * .75 + .35 * vL.y, 0., 1.);
  vec3 a = mix(vec3(${ombre}), vec3(${clair}), t), b = vec3(${passe}) * mix(.7, 1.25, k);
  ${e === 'bananier' || e === 'monstera' ? 'float cote = sin(vL.y * 70. + abs(vL.x) * 9.) * .5 + .5; a *= .86 + .2 * cote; b *= .8 + .25 * cote;' : ''}
  a = mix(a, a * 1.7 + .01, nerv * .6); b *= 1. - .35 * nerv;
  vec3 sol = vSol * maille(vP), c = lame(a, b, n, V, sol, mix(.34, 1., vL.z));
  // Le vernis des feuilles : un peu de ciel, un trait de soleil.
  vec3 m = dot(n, V) < 0. ? -n : n, R = reflect(-V, m); float fr = .035 + .2 * pow(1. - max(dot(m, V), 0.), 5.);
  c += (reflet(vP, R) * fr * .8 + sol * pow(max(dot(m, normalize(uSoleil + V)), 0.), 34.) * .055) * ${poli.toFixed(2)};
  rendre(c);
}`, PORTEE_FEUILLAGES); };
