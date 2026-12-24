/** Coraux, gorgones et éponges : modelés ici par le calcul, puis plantés par colonies. */
import * as THREE from 'three';
import type { Uniformes } from '../matieres';
import type { Portee } from './champ';
import { adouci } from '../plan';
import { hasard } from './lieux';
import { matiere } from './lumiere';

export const PORTEE_CORAUX: Portee = { plein: 20, fin: 74, reste: 0.26 };

type V = [number, number, number];
const plus = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const croix = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unite = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Points, normales, et aV : occlusion, bout (0 pied, 1 pointe), souplesse, part du motif. */
class Forme {
  p: number[] = []; n: number[] = []; v: number[] = []; i: number[] = [];
  pt(p: V, n: V, v: number[]) { this.p.push(...p); this.n.push(...n); this.v.push(...v); return this.p.length / 3 - 1; }
  /** Tube le long d'un chemin, fermé en pointe arrondie. */
  tube(c: V[], r: number[], cotes: number, v: (k: number) => number[], bout = true) {
    let av = -1;
    let ref: V = [0.31, 0.2, 0.93];
    c.forEach((q, k) => {
      const t = unite(plus(c[Math.min(k + 1, c.length - 1)], c[Math.max(k - 1, 0)], -1));
      const a = unite(croix(t, ref)), b = croix(a, t);
      ref = b;
      const o = this.p.length / 3;
      for (let s = 0; s < cotes; s++) {
        const an = (s / cotes) * Math.PI * 2, n = unite(plus([a[0] * Math.cos(an), a[1] * Math.cos(an), a[2] * Math.cos(an)], b, Math.sin(an)));
        this.pt(plus(q, n, r[k]), n, v(k));
      }
      if (av >= 0) for (let s = 0; s < cotes; s++) { const e = (s + 1) % cotes; this.i.push(av + s, o + s, av + e, av + e, o + s, o + e); }
      av = o;
      if (bout && k === c.length - 1) {
        const f = this.pt(plus(q, t, r[k] * 0.9), t, v(k));
        for (let s = 0; s < cotes; s++) this.i.push(o + s, f, o + ((s + 1) % cotes));
      }
    });
  }
  /** Surface de révolution déformée : `f` rend le point, la normale est calculée après. */
  nappe(nu: number, nv: number, f: (u: number, v: number) => V, v: (u: number, w: number) => number[]) {
    const o = this.p.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
      const e = 1e-3, u = i / nu, w = j / nv, p = f(u, w);
      const du = plus(f(u + e, w), f(u - e, w), -1), dv = plus(f(u, Math.min(1, w + e)), f(u, Math.max(0, w - e)), -1);
      // Au pôle, la surface se referme sur un point : la normale y est l'axe.
      const n = croix(du, dv);
      this.pt(p, Math.hypot(...n) < 1e-9 ? [0, 1, 0] : unite(n), v(u, w));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = o + j * nu + i, b = o + j * nu + ((i + 1) % nu);
      this.i.push(a, b, a + nu, b, b + nu, a + nu);
    }
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aV', new THREE.Float32BufferAttribute(this.v, 4));
    g.setIndex(this.i);
    return g;
  }
}

/**
 * Gorgone : un éventail dans un seul plan, en travers du courant. Chaque branche se partage le secteur
 * de sa mère, si bien que l'éventail se remplit sans que rien ne se croise.
 */
const gorgone = (niveaux: number, pas: number, cotes: number, gras: number, brindilles: boolean) => {
  const r = hasard(9), F = new Forme();
  const lieu = (a: number, q: number): V => [Math.sin(a) * q * 0.62, 0.02 + q * (0.42 + 0.58 * Math.cos(a * 0.72)), 0.06 * Math.sin(a * 2.1 + 1) * q + 0.025 * Math.sin(q * 9 + a * 5)];
  const branche = (a: number, q0: number, g0: number, g1: number, n: number) => {
    // Le secteur se coupe rarement en deux parts égales.
    const cible = g0 + (g1 - g0) * (0.5 + (r() - 0.5) * 0.3), q1 = n === 0 ? (0.86 + 0.16 * r()) * (1 - 0.05 * Math.abs(cible)) : q0 + (0.93 - q0) * (n === niveaux ? 0.1 : (0.2 + 0.16 * r()) * (n < 3 ? 1.45 : 1));
    const e0 = gras * 0.0034 * 1.42 ** n, c: V[] = [], e: number[] = [];
    for (let k = 0; k <= pas; k++) { const t = k / pas; c.push(lieu(a + (cible - a) * adouci(0, 1, t ** 0.8), q0 + (q1 - q0) * t)); e.push(e0 * (1 - 0.22 * t)); }
    F.tube(c, e, cotes, (k) => [1, c[k][1], c[k][1] ** 2, n < 3 ? 1 : 0], false);
    if (brindilles && n < 4) for (let k = 0; k < 4; k++) {
      const t = 0.2 + 0.2 * k, s = k % 2 ? 1 : -1, x = a + (cible - a) * adouci(0, 1, t ** 0.8), q = q0 + (q1 - q0) * t, b = lieu(x, q);
      F.tube([b, lieu(x + (s * 0.035) / q, q + 0.028 + 0.02 * r())], [gras * 0.0036, gras * 0.002], 2, () => [1, b[1], b[1] ** 2, 1], false);
    }
    if (!n) return;
    branche(cible, q1, g0, cible, n - 1);
    branche(cible, q1, cible, g1, n - 1);
  };
  branche(0, 0, -1.5, 1.5, niveaux);
  return F.geo();
};

/** Corail branchu : des doigts qui se divisent en montant. */
const branchu = (niveaux: number, cotes: number) => {
  const r = hasard(21), F = new Forme();
  const pousse = (p: V, d: V, e: number, l: number, n: number) => {
    const c: V[] = [p], ray = [e];
    let q = p, t = d;
    for (let k = 1; k <= 2; k++) {
      t = unite([t[0] + (r() - 0.5) * 0.35, t[1] + 0.16, t[2] + (r() - 0.5) * 0.35]);
      q = plus(q, t, l / 2); c.push(q); ray.push(e * (1 - 0.16 * k));
    }
    F.tube(c, ray, cotes, (k) => [Math.min(1, 0.3 + c[k][1] * 1.5), n === 0 ? k / 2 : 0, 0, 1], n === 0);
    if (n <= 0) return;
    const m = n > 1 ? 3 : 2 + Math.round(r());
    for (let k = 0; k < m; k++) {
      const a = (k / m) * 6.283 + r() * 1.4, o = 0.5 + 0.35 * r();
      pousse(plus(q, t, -e * 0.5), unite([t[0] + Math.cos(a) * o, t[1] * 0.9 + 0.12, t[2] + Math.sin(a) * o]), e * 0.76, l * (0.72 + 0.2 * r()), n - 1);
    }
  };
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + r() * 0.5, o = 0.45 + 0.5 * r();
    pousse([Math.cos(a) * 0.05, -0.05, Math.sin(a) * 0.05], unite([Math.cos(a) * o, 0.8, Math.sin(a) * o]), 0.05, 0.3, niveaux);
  }
  return F.geo();
};

/** Corail en table : un plateau large et mince sur un pied court, le dessus hérissé. */
const table = (nu: number, nv: number) => {
  const F = new Forme();
  const bord = (a: number) => 0.86 + 0.1 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7) + 0.04 * Math.sin(a * 13 + 2);
  F.nappe(nu, nv, (u, w) => {
    const a = -u * Math.PI * 2, R = bord(a);
    let q: number, y: number;
    if (w <= 0.5) { const t = w / 0.5; q = 0.1 + 0.9 * t ** 2.2; y = 0.05 + 0.36 * Math.min(1, t * 1.25) ** 0.7 + 0.05 * t; } else { const t = (w - 0.5) / 0.5; q = 1 - t; y = 0.52 - 0.05 * t + 0.03 * Math.sin(a * 5 + q * 9) * q; }
    return [Math.cos(a) * q * R, y, Math.sin(a) * q * R];
  }, (_u, w) => (w < 0.49 ? [0.35 + 0.8 * w, 0.2 * w, 0, 0] : [1, w < 0.72 ? 1 : 0.35, 0, 1]));
  return F.geo();
};

/** Corail cerveau et rocher : une boule bosselée, posée. */
const boule = (nu: number, nv: number, plat: number, bosse: number, graine: number) => {
  const F = new Forme(), s = graine;
  F.nappe(nu, nv, (u, w) => {
    const a = -u * Math.PI * 2, b = (0.62 - 0.62 * w) * Math.PI, x = Math.cos(a) * Math.sin(b), y = Math.cos(b), z = Math.sin(a) * Math.sin(b);
    const k = 1 + bosse * (Math.sin(x * 2.7 + s) * Math.cos(z * 3.1 + s * 2) + 0.6 * Math.sin(y * 4.3 + x * 3.7 + s * 3) + 0.35 * Math.sin(z * 8.1 + x * 5.3 + s) * Math.sin(y * 7 + s));
    return [x * k, (y * k) * plat, z * k];
  }, (_u, w) => [0.3 + 0.7 * Math.min(1, w * 1.7), w, 0, 1]);
  return F.geo();
};

/** Éponge en tonneau et bouquet d'éponges en tubes : parois épaisses, creuses, côtelées. */
const vase = (F: Forme, nu: number, nv: number, c: V, r: number, h: number, pente: V, cotes: number, galbe: number, relief: number) => {
  F.nappe(nu, nv, (u, w) => {
    const a = -u * Math.PI * 2, dedans = w > 0.7, t = dedans ? 1 - ((w - 0.7) / 0.3) * 0.75 : w / 0.7;
    const cote = 1 + relief * (Math.cos(a * cotes + 1.6 * Math.sin(t * 2.4) + 2 * Math.sin(a * 3)) + 0.5 * Math.sin(a * 5 + t * 4)) * (dedans ? 0.3 : 1);
    const R = r * (0.56 + galbe * Math.sin((t * 0.62 + 0.08) * Math.PI)) * cote * (dedans ? 0.7 * (0.5 + 0.5 * t) + 0.02 : 1);
    return [c[0] + Math.cos(a) * R + pente[0] * t * h, c[1] + t * h * (1 + 0.03 * Math.sin(a + c[0] * 30)), c[2] + Math.sin(a) * R + pente[2] * t * h];
  }, (_u, w) => (w > 0.7 ? [1 - 0.9 * ((w - 0.7) / 0.3) ** 0.5, 0.6, 0, 0] : [0.35 + 0.65 * Math.min(1, w * 2.2), w / 0.7, 0, 1]));
};
const tonneau = (nu: number, nv: number) => { const F = new Forme(); vase(F, nu, nv, [0, -0.08, 0], 0.42, 1.25, [0.06, 0, 0.03], Math.min(13, nu / 3), 0.5, 0.06); return F.geo(); };
const tubes = (nu: number, nv: number) => {
  const F = new Forme(), r = hasard(4);
  for (let k = 0; k < 6; k++) {
    const a = k * 2.399, d = 0.09 + 0.05 * k * 0.6;
    vase(F, nu, nv, [Math.cos(a) * d, -0.05, Math.sin(a) * d], 0.08 + 0.035 * r(), 0.45 + 0.55 * r(), [Math.cos(a) * 0.22 * r(), 0, Math.sin(a) * 0.22 * r()], 3, 0.3, 0.025);
  }
  return F.geo();
};

/** Anémone : une couronne de bras souples autour d'une bouche, le bout plus clair. */
const anemone = (bras: number, cotes: number, pas: number) => {
  const F = new Forme(), r = hasard(88);
  F.tube([[0, -0.1, 0], [0, 0.12, 0], [0, 0.2, 0]], [0.34, 0.3, 0.24], 9, (k) => [0.35 + 0.2 * k, 0, 0, 0]);
  for (let b = 0; b < bras; b++) {
    const a = b * 2.399, q = Math.sqrt((b + 0.6) / bras), l = 0.55 + 0.35 * r(), o = 0.25 + 1.0 * q, c: V[] = [], e: number[] = [];
    for (let k = 0; k <= pas; k++) {
      const t = k / pas, h = 0.27 * q + l * Math.sin(o) * (t - 0.18 * t * t) * 0.85, d = a + 0.35 * t * (r() - 0.5);
      c.push([Math.cos(d) * h, 0.16 + l * Math.cos(o * (0.75 + 0.5 * t)) * t, Math.sin(d) * h]); e.push(0.036 * (1 - 0.5 * t));
    }
    F.tube(c, e, cotes, (k) => [0.35 + 0.65 * (k / pas), k / pas, (k / pas) ** 1.5 * 1.6, 1]);
  }
  return F.geo();
};

/** Genres, dans l'ordre des champs : le motif de surface en dépend. */
export const GENRES = ['roche', 'gorgone', 'branchu', 'table', 'cerveau', 'tonneau', 'tubes', 'anemone'] as const;
export type Genre = (typeof GENRES)[number];
export const maillesCoraux: Record<Genre, () => THREE.BufferGeometry[]> = {
  roche: () => [boule(22, 12, 0.72, 0.13, 1.7), boule(10, 6, 0.72, 0.13, 1.7)],
  gorgone: () => [gorgone(6, 2, 3, 1, true), gorgone(5, 1, 2, 1.5, false)],
  branchu: () => [branchu(2, 5), branchu(1, 3)],
  table: () => [table(30, 12), table(14, 6)],
  cerveau: () => [boule(26, 14, 0.8, 0.045, 4.1), boule(12, 7, 0.8, 0.045, 4.1)],
  tonneau: () => [tonneau(51, 14), tonneau(14, 7)],
  tubes: () => [tubes(12, 10), tubes(5, 4)],
  anemone: () => [anemone(46, 5, 5), anemone(15, 3, 2)],
};

export const matiereCorail = (eau: Uniformes, genre: Genre) => matiere(eau, /* glsl */ `
in vec4 aV; in vec4 iA; in vec4 iB; in vec4 iC;
centroid out vec4 vV; centroid out vec3 vO; flat out vec2 vI;
uniform float uGenre;
void main(){
  vec3 pied = iA.xyz; float g = garde(pied, iB.y), d = distance(pied, uCam), E = iB.x * g;
  mat3 R = repere(normalize(iC.xyz)); vec3 p = position, n = normal;
  if (uGenre == 1.) p += n * d * .0006;
  // Rien n'est tout à fait identique : chacun est un peu étiré à sa façon.
  vec3 et = vec3(1. + .22 * sin(iB.w * 40.), 1. + .2 * cos(iB.w * 57.), 1.);
  if (uGenre == 0.) et *= vec3(1.15, .8 + .5 * iB.w, .9);
  p *= et; n /= et;
  p.xz = tourne(iA.w) * p.xz; n.xz = tourne(iA.w) * n.xz;
  p = R * p * E; n = normalize(R * n);
  p += courant(pied.xz) * aV.z * E * (.1 + .05 * sin(uTemps * 1.3 + iB.w * 9.));
  vP = pied + p; vN = n; vO = position * iB.x; vV = aV; vI = iB.zw;
  vSol = soleilA(vP) * ombreSimple(vP + n * .25);
  baigner(vP);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, /* glsl */ `
centroid in vec4 vV; centroid in vec3 vO; flat in vec2 vI;
uniform float uGenre;
/* Peu de couleurs, mais franches : l'eau en mange une bonne part. */
vec3 palette(float k){
  const vec3 P[13] = vec3[13](vec3(.62, .05, .22), vec3(.62, .26, .05), vec3(.85, .13, .07), vec3(.27, .10, .34), vec3(.72, .20, .40), vec3(.55, .42, .07), vec3(.50, .40, .24),
    // Ivoire, bleu, rose pâle, vert tendre, jaune franc, turquoise.
    vec3(.66, .64, .58), vec3(.10, .17, .58), vec3(.80, .42, .46), vec3(.24, .42, .10), vec3(.84, .56, .05), vec3(.07, .44, .42));
  return P[int(clamp(k + .5, 0., 12.))];
}
void main(){
  vec3 V = uCam - vP; float d = length(V); V /= d;
  vec3 n0 = normalize(vN); if (uGenre != 1. && dot(n0, V) < -.2 && !gl_FrontFacing) n0 = -n0;
  float pres = adouci(24., 3., d), ao = vV.x;
  vec3 q = vO + vI.y * 7.;
  Relief B = relief(q, n0, .42);
  vec3 ton = palette(vI.x) * mix(.8, 1.2, vI.y), alb = ton, bosse = B.n * .5, phos = vec3(0.); float lueur = .035;
  if (uGenre == 0.) {
    // Le rocher : pierre sombre, encroûtée de rose et de brun, algue rase dessus.
    Relief C = relief(q, n0, .13);
    alb = mix(vec3(.12, .12, .11), vec3(.30, .27, .21), adouci(.3, .7, B.t));
    alb = mix(alb, vec3(.42, .10, .20), adouci(.50, .60, C.t * .6 + B.t * .4) * .8);
    alb = mix(alb, vec3(.40, .22, .05), adouci(.56, .64, C.h * .5 + B.h * .5) * .7);
    alb = mix(alb, vec3(.05, .12, .04), adouci(.35, .9, n0.y) * adouci(.44, .56, C.h) * .7);
    alb *= .5 + 1.1 * B.h; bosse = B.n * 1.1 + C.n * .8; lueur = 0.;
  } else if (uGenre == 1.) {
    // Petits polypes clairs le long des rameaux fins.
    float po = step(.52, hash31(floor(vO * 90.))) * vV.w * pres;
    alb = mix(ton * (.55 + .5 * vV.y), mix(ton, vec3(.9, .8, .62), .55), po * .5); lueur = .05;
  } else if (uGenre == 2.) {
    alb = mix(ton * .6, mix(ton, vec3(.95, .9, .8), .7), pow(vV.y, 1.5));
    vec3 f = fract(q * 26.) - .5; float g = adouci(.45, .1, length(f)); bosse += (f * -2.) * g * .55 * pres; alb *= mix(1., .75 + .5 * g, pres);
  } else if (uGenre == 3.) {
    vec2 e = q.xz * 17., f = fract(e) - .5 + (hash22(floor(e)) - .5) * .5; float g = adouci(.42, .1, length(f)) * vV.w;
    alb = mix(ton * .55, mix(ton, vec3(.85, .74, .55), .15 + .55 * vV.y * vV.y), .35 + .5 * mix(.5, g, pres)); bosse += vec3(-f.x, .2, -f.y) * 1.1 * vV.w * pres;
  } else if (uGenre == 4.) {
    // Sillons en méandres.
    float a = B.t * 9. + dot(q, vec3(26., 31., 23.)), m = sin(a + 2.6 * sin(q.x * 27. + 2. * sin(q.z * 23.)) + 2.4 * sin(q.z * 29. + 1.7 * sin(q.y * 25.)));
    float s = adouci(-.6, .5, m); alb = mix(ton * .42, mix(ton, vec3(.8, .75, .5), .35), mix(.6, s, pres)); ao *= mix(1., .55 + .45 * s, pres); bosse *= .6;
  } else if (uGenre == 7.) {
    // Chair translucide ; le bout des bras luit doucement dans le noir.
    vec3 vif = vI.x < 6.5 ? vec3(.10, .62, .55) : vI.x < 7.5 ? vec3(.62, .20, .60) : vec3(.70, .46, .14);
    alb = mix(vif * .22, mix(vif, vec3(.9), .35), pow(vV.y, 1.6)); lueur = 0.; bosse *= .3;
    phos = vif * pow(vV.y, 3.) * vV.w;
  } else {
    // Éponge : pores, côtes sombres dans les creux, lèvre claire.
    float po = adouci(.36, .5, B.h); alb = ton * mix(.5, 1.05, po) * mix(.75, 1.15, vV.y); alb = mix(alb, vec3(.5, .46, .36), adouci(.6, .75, B.t) * .3);
    bosse *= 1.3; lueur = .03;
  }
  vec3 n = normalize(n0 + (bosse - n0 * dot(bosse, n0)) * mix(.35, .9, pres));
  float nl = max(dot(n, uSoleil), 0.) * .82 + .18 * max(dot(n0, uSoleil) * .5 + .5, 0.);
  vec3 sol = vSol * maille(vP);
  vec3 c = alb * (sol * nl * .318 + ambiante(vP, n) * ao * 1.15);
  // Chair fine : la lumière traverse les rameaux ; et une légère fluorescence de près.
  if (uGenre == 1.) c += ton * sol * pow(max(dot(-V, uSoleil), 0.), 3.) * .22;
  c += ton * lueur * ao * exp(uKd.z * vP.y);
  if (uGenre == 7.) c = c * 1.25 + phos * (.05 + .16 * (uAbri > .001 ? abri(enGrotte(vP)) : 0.));
  rendre(c);
}`, PORTEE_CORAUX, { uGenre: { value: GENRES.indexOf(genre) } }, { side: genre === 'roche' || genre === 'cerveau' ? THREE.FrontSide : THREE.DoubleSide });
