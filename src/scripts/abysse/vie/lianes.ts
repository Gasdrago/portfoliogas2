/** Lianes : des tiges souples pendues aux corniches et au bord des puits, feuilles traversées par le jour. */
import * as THREE from 'three';
import type { Uniformes } from '../matieres';
import type { Portee } from './champ';
import { hasard } from './lieux';
import { matiere } from './lumiere';

export const PORTEE_LIANES: Portee = { plein: 40, fin: 118, reste: 0.35 };

/** position : x travers, y le long, z genre (0 tige, 1 feuille). aL : place sur la tige, azimut, longueur, rang. */
const liane = (feuilles: number, pas: number, seg: number) => {
  const r = hasard(63), p: number[] = [], a: number[] = [], idx: number[] = [], N = 72;
  const pt = (x: number, y: number, z: number, l: number[]) => { p.push(x, y, z); a.push(...l); return p.length / 3 - 1; };
  let av = [pt(-1, 0, 0, [0, 0, 1, 0]), pt(1, 0, 0, [0, 0, 1, 0])];
  for (let i = 1; i <= seg; i++) { const l = [i / seg, 0, 1, 0], n = [pt(-1, i / seg, 0, l), pt(1, i / seg, 0, l)]; idx.push(av[0], av[1], n[0], av[1], n[1], n[0]); av = n; }
  for (let i = 0; i < N; i++) {
    const l = [0.02 + (0.98 * (i + r() * 0.8)) / N, i * 2.399 + r() * 1.2, 0.6 + 0.6 * r(), ((i * 23) % N) / N];
    if (l[3] >= feuilles / N) continue;
    let q = [pt(0, 0, 1, l)];
    for (let k = 1; k <= pas; k++) {
      const n = k === pas ? [pt(0, 1, 1, l)] : [pt(-1, k / pas, 1, l), pt(1, k / pas, 1, l)];
      if (q.length === 1 && n.length === 2) idx.push(q[0], n[1], n[0]);
      else if (n.length === 2) idx.push(q[0], q[1], n[0], q[1], n[1], n[0]);
      else if (q.length === 2) idx.push(q[0], q[1], n[0]);
      q = n;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(a, 4));
  g.setIndex(idx);
  return g;
};
export const maillesLianes = () => [liane(72, 7, 16), liane(40, 2, 7), liane(22, 2, 4)];

export const matiereLianes = (eau: Uniformes) => matiere(eau, /* glsl */ `
in vec4 aL; in vec4 iA; in vec4 iB; in vec4 iC;
centroid out vec3 vL; flat out vec3 vI;
vec3 tige(float t, float H, float ph, vec3 cou){
  float l = t * H, o = uTemps * .5 + ph * 6.28;
  // Elle s'écarte de la paroi, puis pend.
  vec3 p = vec3(iC.x, min(iC.y, 0.) * .3, iC.z) * (1. - exp(-l * 1.6)) * .5;
  p += cou * t * t * H * .10;
  p.x += sin(l * .55 - o) * .16 * smoothstep(0., .5, t) + sin(l * 1.7 + ph * 30.) * .05;
  p.z += cos(l * .48 - o * .9 + ph * 9.) * .16 * smoothstep(0., .5, t) + cos(l * 1.4 + ph * 17.) * .05;
  p.y -= l; return p;
}
void main(){
  vec3 pied = iA.xyz; float g = garde(pied, iB.y), d = distance(pied, uCam), H = iB.x * mix(.3, 1., g), ph = iB.w;
  vec3 cou = courant(pied.xz); float t = aL.x, u = position.x, v = position.y;
  vec3 c = tige(t, H, ph, cou), T = normalize(tige(t + .02, H, ph, cou) - c), vue = normalize(uCam - pied - c), p, n;
  if (position.z < .5) {
    vec3 s = normalize(cross(T, vue)); p = c + s * u * (.012 + d * .0004) * g; n = vue;
  } else {
    float az = aL.y + iA.w, L = .36 * aL.z * mix(1., .55, t) * g * adouci(.7, 1.6, distance(pied + c, uCam)) * mix(1., 1.9, adouci(14., 80., d)), o = uTemps * 1.1 + az * 3. + ph * 9.;
    vec3 r = vec3(cos(az), 0., sin(az));
    vec3 D = normalize(r * .9 + vec3(0., -.35 - .9 * v + .12 * sin(o), 0.) + cou * .25), S = normalize(cross(D, vec3(0., 1., 0.) + r * .2)), N = cross(S, D);
    // Feuille en cœur allongé.
    float w = pow(max(sin(pow(v, .66) * 3.14159), 0.), .8) * .27;
    p = c + D * L * v + S * u * w * L + N * L * (.10 * u * u - .12 * v * v);
    n = normalize(N + S * u * .5);
  }
  vP = pied + p; vN = n; vL = vec3(u, v, t); vI = vec3(iB.zw, position.z);
  vSol = soleilA(vP) * ombreSimple(vP + uSoleil * .35);
  baigner(vP);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, /* glsl */ `
centroid in vec3 vL; flat in vec3 vI;
void main(){
  vec3 V = normalize(uCam - vP), n = normalize(vN); float k = hash21(vI.xy * 41.);
  vec3 alb = mix(vec3(.030, .080, .026), vec3(.085, .115, .030), k), passe = mix(vec3(.085, .24, .045), vec3(.27, .31, .05), k);
  // Quelques pieds rouges, comme des algues de profondeur.
  if (vI.x > .5) { alb = mix(vec3(.13, .028, .04), vec3(.18, .05, .035), k); passe = mix(vec3(.26, .035, .05), vec3(.34, .09, .04), k); }
  // Et des bougainvillées : les bractées roses l'emportent vers le bout.
  if (vI.x > 1.5) { float ro = step(hash21(vI.xy * 7. + floor(vL.zz * 72.) * .37), .15 + .75 * vL.z); alb = mix(mix(vec3(.030, .080, .026), vec3(.085, .115, .030), k), vec3(.50, .035, .22), ro); passe = mix(vec3(.12, .26, .04), vec3(.66, .06, .30), ro); }
  if (vI.z < .5) { alb *= .6; passe *= .3; }
  float nerv = 1. - adouci(.0, .14, abs(vL.x)); passe *= 1. - .4 * nerv; alb *= mix(.7, 1.15, vL.y);
  rendre(lame(alb, passe, n, V, vSol * maille(vP), mix(1., .75, vL.z)) * 1.1);
}`, PORTEE_LIANES);
