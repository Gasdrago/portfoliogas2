/** Herbiers de posidonie, et algues plumeuses au pied du varech. */
import * as THREE from 'three';
import type { Uniformes } from '../matieres';
import type { Portee } from './champ';
import { hasard } from './lieux';
import { matiere } from './lumiere';

export const PORTEE_HERBES: Portee = { plein: 8, fin: 62, reste: 0.1 };
export const PORTEE_ALGUES: Portee = { plein: 14, fin: 58, reste: 0.14 };

const assembler = (p: number[], a: number[], idx: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(a, 4));
  g.setIndex(idx);
  return g;
};

/** Touffe de rubans. aL : azimut, longueur, écart, rang. */
const touffe = (brins: number, pas: number) => {
  const r = hasard(31), p: number[] = [], a: number[] = [], idx: number[] = [];
  for (let b = 0; b < 16; b++) {
    const l = [b * 2.399 + r(), 0.5 + 0.5 * r(), 0.15 + 0.85 * r(), b / 16];
    if (b >= brins) continue;
    const o = p.length / 3;
    for (let i = 0; i <= pas; i++) for (let k = 0; k < (i === pas ? 1 : 2); k++) { p.push(i === pas ? 0 : k * 2 - 1, i / pas, 0); a.push(...l); }
    for (let i = 0; i < pas; i++) {
      const q = o + i * 2;
      if (i === pas - 1) idx.push(q, q + 1, q + 2);
      else idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }
  return assembler(p, a, idx);
};
export const maillesHerbes = () => [touffe(16, 5), touffe(6, 3)];

/** Buisson de frondes : un axe et des folioles alternées. position : x travers, y le long de la foliole, z le long de l'axe. */
const fronde = (axes: number, folioles: number) => {
  const r = hasard(57), p: number[] = [], a: number[] = [], idx: number[] = [];
  for (let b = 0; b < axes; b++) {
    const l = [b * 2.399 + r() * 0.8, 0.55 + 0.45 * r(), (b + 0.6) / axes], pt = (x: number, y: number, z: number, c: number) => { p.push(x, y, z); a.push(l[0], l[1], l[2], c); return p.length / 3 - 1; };
    // L'axe, en trois morceaux.
    let av = [pt(-1, 0, 0, 0), pt(1, 0, 0, 0)];
    for (let i = 1; i <= 3; i++) { const n = [pt(-1, 0, i / 3, 0), pt(1, 0, i / 3, 0)]; idx.push(av[0], av[1], n[0], av[1], n[1], n[0]); av = n; }
    for (let f = 0; f < folioles; f++) {
      const z = 0.12 + (0.86 * (f + r() * 0.5)) / folioles, c = f % 2 ? 1 : -1;
      const o = [pt(0, 0, z, c), pt(-1, 0.45, z, c), pt(1, 0.45, z, c), pt(0, 1, z, c)];
      idx.push(o[0], o[2], o[1], o[1], o[2], o[3]);
    }
  }
  return assembler(p, a, idx);
};
export const maillesAlgues = () => [fronde(8, 18), fronde(4, 7)];

export const matiereAlgues = (eau: Uniformes) => matiere(eau, /* glsl */ `
in vec4 aL; in vec4 iA; in vec4 iB; in vec4 iC;
centroid out vec3 vL; flat out vec3 vI;
void main(){
  vec3 pied = iA.xyz; float g = garde(pied, iB.y), d = distance(pied, uCam);
  float az = aL.x + iA.w, z = position.z, L = iB.x * aL.y * g;
  vec3 r = vec3(cos(az), 0., sin(az)), cou = courant(pied.xz);
  float o = uTemps * 1.35 - dot(pied.xz, vec2(.5, .3)) + iB.w * 6.;
  vec3 d0 = normalize(r * (.25 + 1.05 * aL.z) + vec3(0., 1.1, 0.) + iC.xyz * .4);
  vec3 b = cou * (.6 + .25 * sin(o)) + r * .35 * aL.z + vec3(0., -.5, 0.);
  vec3 p = L * (d0 * z + b * z * z * .5), T = normalize(d0 + b * z);
  vec3 S = normalize(cross(T, vec3(.02, 1., .01) + r * .3)), N = cross(S, T);
  float tw = sin(az * 3.) * .7 + z * .8; S = S * cos(tw) + N * sin(tw); N = cross(S, T);
  float c = aL.w, e = 1. + d * .05;
  if (c == 0.) { p += S * position.x * .006 * e * (1. - z * .7); vN = N; }
  else {
    // Folioles longues au milieu de la fronde, courtes au bout ; elles battent un peu.
    float l = L * .21 * sin(min(z * 1.25 + .28, 1.) * 3.0) + .012;
    vec3 D = normalize(S * c + T * .75 + N * .3 * sin(o * 1.6 + z * 7. + az)), W = normalize(cross(D, N));
    p += D * l * position.y + W * position.x * l * .075 * e;
    vN = normalize(cross(W, D) + D * (position.y - .5) * .5);
  }
  vP = pied + p; vL = vec3(position.y, z, aL.z); vI = vec3(iB.zw, aL.y);
  vec3 ec = vP - uCam; vP += vec3(ec.x, 0., ec.z) / max(length(ec.xz), .05) * .4 * z * exp(-dot(ec, ec) * 1.2);
  vSol = soleilA(vP) * mix(.1, 1., ombreSimple(vP + uSoleil * .3)) * mix(.15, 1., z);
  baigner(vP);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, /* glsl */ `
centroid in vec3 vL; flat in vec3 vI;
void main(){
  vec3 V = normalize(uCam - vP), n = normalize(vN); float k = vI.y;
  // Brun doré, rouge sombre ou vert mousse : une teinte par pied.
  vec3 a = vI.x < .5 ? mix(vec3(.10, .065, .014), vec3(.16, .11, .02), k) : vI.x < 1.5 ? mix(vec3(.12, .018, .026), vec3(.20, .034, .040), k) : mix(vec3(.040, .055, .018), vec3(.085, .090, .026), k);
  // Dans la grotte, des fougères plus claires : vert tendre, ou bleu pâle.
  if (vI.x > 3.5) a = mix(vec3(.07, .16, .14), vec3(.15, .26, .21), k); else if (vI.x > 2.5) a = mix(vec3(.085, .18, .04), vec3(.20, .27, .055), k);
  vec3 passe = a * vec3(2.6, 2.3, 2.);
  a *= mix(.7, 1.3, vL.x * vL.y); passe *= mix(.6, 1.3, vL.x);
  rendre(lame(a, passe, n, V, vSol * maille(vP), mix(.14, 1., vL.y)));
}`, PORTEE_ALGUES);

export const matiereHerbes = (eau: Uniformes) => matiere(eau, /* glsl */ `
in vec4 aL; in vec4 iA; in vec4 iB; in vec4 iC;
centroid out vec3 vL; flat out vec3 vI;
void main(){
  vec3 pied = iA.xyz; float g = garde(pied, iB.y), d = distance(pied, uCam);
  float az = aL.x + iA.w, v = position.y, u = position.x, L = iB.x * aL.y * g;
  vec3 r = vec3(cos(az), 0., sin(az));
  vec3 cou = courant(pied.xz);
  float o = uTemps * 1.5 - dot(pied.xz, vec2(.55, .3)) + iB.w * 2.;
  vec3 base = pied + r * (.05 + .13 * aL.z) * (1. + .012 * d) ;
  vec3 d0 = normalize(r * .34 * aL.z + vec3(0., 1., 0.) + iC.xyz * .3);
  vec3 b = cou * (.72 + .15 * iB.w) * (1. + .5 * sin(o)) + r * .2 + vec3(0., -.42 - .3 * aL.z, 0.);
  vec3 p = base + L * (d0 * v + b * v * v * .6) + r.zyx * vec3(-1., 0., 1.) * sin(v * 5. - o * 1.4) * .05 * v * L;
  vec3 D = normalize(d0 + b * v * 1.2);
  vec3 S = normalize(cross(D, r + vec3(.01, .02, 0.)));
  float tw = (aL.z - .5) * 2.4 * v + aL.w * 3.; vec3 N = cross(S, D);
  S = S * cos(tw) + N * sin(tw); N = cross(S, D);
  float prof = pow(max(1. - v * v * v, 0.), .6);
  float e = .0062 * (1. + d * .15);
  p += S * u * e * prof * iB.x * g;
  vP = p; vN = normalize(N + S * u * .5);
  vec3 ec = vP - uCam; vP += vec3(ec.x, 0., ec.z) / max(length(ec.xz), .05) * .5 * v * exp(-dot(ec, ec) * .9);
  vL = vec3(u, v, d); vI = vec3(aL.w, aL.z, iB.w);
  vSol = soleilA(vP) * mix(.12, 1., ombreSimple(vP + uSoleil * .3)) * mix(.12, 1., v);
  baigner(vP);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, /* glsl */ `
centroid in vec3 vL; flat in vec3 vI;
void main(){
  vec3 V = normalize(uCam - vP), n = normalize(vN); float v = vL.y, k = vI.y;
  // Vert profond au pied, tirant vers l'olive ; vieilles pointes brunes et couvertes de dépôts.
  float t = hash21(vI.xz * 37.);
  vec3 alb = mix(vec3(.018, .046, .016), mix(vec3(.050, .085, .022), vec3(.095, .105, .028), t), v), passe = mix(vec3(.05, .13, .02), vec3(.20, .26, .035), t);
  float vieux = adouci(.55, 1., v + (vI.z - .5) * .4) * step(.35, t); alb = mix(alb, vec3(.20, .17, .10), vieux * .8); passe *= 1. - .6 * vieux;
  vec3 c = lame(alb, passe, n, V, vSol * maille(vP), mix(.16, 1., v));
  rendre(c);
}`, PORTEE_HERBES);
