/** Ce qui flotte : méduses, neige marine, bulles. */
import * as THREE from 'three';
import type { Uniformes } from '../matieres';
import type { Monde } from '../monde';
import type { Portee } from './champ';
import { Corps } from './corps';
import { hasard } from './lieux';
import { SOMMET, matiere } from './lumiere';
import { BRUIT, EAU } from '../glsl';

export const PORTEE_MEDUSES: Portee = { plein: 40, fin: 80, reste: 0.6 };
export const PORTEE_BULLES: Portee = { plein: 40, fin: 70, reste: 0.8 };

const VERRE: Partial<THREE.ShaderMaterialParameters> = {
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
};

/** aV : x autour, y le long, w partie (0 ombrelle, 1 bras, 2 filament). */
const meduse = (nu: number, nv: number, bras: number, filaments: number, pas: number) => {
  const c = new Corps(), r = hasard(8);
  c.voile(nu, nv, (u, w) => {
    const a = u * Math.PI * 2, b = w * 1.72, R = Math.sin(b) * (1 + 0.035 * Math.cos(a * 16) * w ** 6);
    return [Math.cos(a) * R, Math.cos(b) * 0.78, Math.sin(a) * R];
  }, (u, w) => [u, w, 0, 0], true, true);
  for (let k = 0; k < bras; k++) {
    const a = (k / bras) * Math.PI * 2;
    c.voile(1, pas, (u, w) => [Math.cos(a) * (0.16 + 0.05 * w), 0.25 - 2.1 * w, Math.sin(a) * (0.16 + 0.05 * w) + (u - 0.5) * 0.001], (u, w) => [a, w, u * 2 - 1, 1]);
  }
  for (let k = 0; k < filaments; k++) {
    const a = ((k + r() * 0.6) / filaments) * Math.PI * 2, l = 2.2 + 1.9 * r();
    c.voile(1, pas, (u, w) => [Math.cos(a) * 0.96, -0.1 - l * w, Math.sin(a) * 0.96 + (u - 0.5) * 0.001], (u, w) => [a, w, u * 2 - 1, 2]);
  }
  return c.geo();
};
export const maillesMeduses = () => [meduse(28, 11, 5, 18, 12), meduse(12, 6, 4, 7, 5)];

export const matiereMeduses = (eau: Uniformes) => matiere(eau, /* glsl */ `
in vec4 aV; in vec4 iA; in vec4 iB; in vec4 iC;
centroid out vec4 vV; flat out vec2 vI;
void main(){
  float ph = iB.w * 6.283, t = uTemps * (.95 + .3 * iB.z) + ph, E = iB.x * garde(iA.xyz, iB.y);
  // L'ombrelle se serre vite et se rouvre lentement ; le corps avance à chaque battement.
  float o = t + .55 * sin(t), b = sin(o), av = -.12 * sin(o + .9);
  vec3 p = position, n = normal;
  if (aV.w < .5) { float w = aV.y; float s = 1. - (.17 * b + .05) * w * w; p.xz *= s; p.y += .13 * b * w * w * w; n.y += .2 * b * w; n = normalize(n); }
  else {
    float w = aV.y, l = aV.w < 1.5 ? .11 : .010 + distance(iA.xyz, uCam) * .0009;
    float r0 = aV.w < 1.5 ? 1. : 1. - .2 * sin(o - w * 2.2) * (1. - .4 * w); p.xz *= r0;
    vec2 q = vec2(sin(w * 6. - t * .8 + aV.x * 2.), cos(w * 5. - t * .7 + aV.x * 3.)) * .22 * w; p.xz += q;
    p.xz -= courant(iA.xz).xz * w * w * .8;
    float tw = aV.x + w * 5. * step(aV.w, 1.5) + sin(t * .4 + aV.x) ; float fr = 1. + .55 * sin(w * 34. + aV.x * 5.) * step(aV.w, 1.5);
    p += vec3(cos(tw), 0., sin(tw)) * aV.z * l * fr * (1. - w * .85) / max(E, .05) * E; n = vec3(-sin(tw), .2, cos(tw));
  }
  vec3 axe = normalize(vec3(.35 * sin(ph + uTemps * .05), 1., .35 * cos(ph * 1.7 + uTemps * .04)) + courant(iA.xz) * .25);
  mat3 R = repere(axe); vec3 lieu = iA.xyz + vec3(sin(uTemps * .06 + ph) * 1.6, sin(uTemps * .09 + ph * 2.) * 1.3 + av, cos(uTemps * .05 + ph) * 1.6);
  vP = lieu + R * p * E; vN = normalize(R * n); vV = aV; vI = iB.zw;
  vSol = soleilA(vP) * ombreSimple(vP); baigner(vP);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, /* glsl */ `
centroid in vec4 vV; flat in vec2 vI;
void main(){
  vec3 V = normalize(uCam - vP), n = normalize(vN); float f = pow(1. - abs(dot(n, V)), 2.2);
  vec3 ton = mix(vec3(.62, .42, .72), vec3(.85, .62, .50), vI.x); float a; vec3 c;
  vec3 lum = vSol * maille(vP) * .2 * (.45 + 1.1 * pow(max(dot(-V, uSoleil), 0.), 3.)) + ambiante(vP, vec3(0., 1., 0.)) * .9;
  if (vV.w < .5) {
    float w = vV.y, nerv = pow(abs(cos(vV.x * 50.27)), 18.) * adouci(.3, .9, w);
    // Quatre gonades en fer à cheval, vues à travers.
    float q = abs(fract(vV.x * 4.) - .5), go = adouci(.05, .02, abs(length(vec2(q * 1.3, w - .30)) - .16));
    a = .07 + .62 * f + .16 * nerv + .42 * go + .3 * adouci(.93, 1., w); c = mix(ton, vec3(1., .95, .95), .35 + .3 * f); c = mix(c, ton * vec3(1.2, .55, .8), go * .7);
  } else if (vV.w < 1.5) { a = (.42 + .3 * abs(vV.z)) * (1. - vV.y * .75); c = mix(ton, vec3(1.), .25); }
  else { a = .34 * (1. - vV.y); c = mix(ton, vec3(1.), .4); }
  a = clamp(a, 0., .9);
  sortie = vec4((min(c * lum, vec3(6.)) * vPasse + vVoile) * a, a);
}`, PORTEE_MEDUSES, {}, VERRE);

/** Une colonne de bulles : 46 bulles qui montent sans fin. aV : quatre tirages. */
export const mailleBulles = (n: number) => {
  const c = new Corps(), r = hasard(66);
  for (let k = 0; k < n; k++) {
    const v: [number, number, number, number] = [r(), r(), r(), k / n];
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => c.pt([x, y, 0], v));
    c.tri(q[0], q[1], q[2]); c.tri(q[0], q[2], q[3]);
  }
  return c.geo();
};
export const matiereBulles = (eau: Uniformes) => matiere(eau, /* glsl */ `
in vec4 aV; in vec4 iA; in vec4 iB; in vec4 iC;
out vec2 vU;
void main(){
  float H = max(-iA.y - .3, 1.), v = 1.15 + .5 * aV.x, T = 30.;
  // Par bouffées : les bulles partent en grappes, puis plus rien quelques secondes.
  float dep = floor(aV.w * 5.) * T / 5. + aV.y * 2.1, t = mod(uTemps + dep + iB.w * T, T), h = t * v;
  float vivant = step(h, H) * adouci(0., .4, h);
  float r = mix(.012, .055, pow(aV.z, 3.)) * iB.x * (1. + .5 * h / H) * vivant * garde(iA.xyz, iB.y);
  float s = .1 + .035 * h;
  vec3 p = iA.xyz + vec3(0., h, 0.); p.xz += vec2(cos(aV.x * 40.), sin(aV.x * 40.)) * s * aV.y + vec2(sin(h * 2.6 + aV.z * 9.), cos(h * 2.2 + aV.x * 9.)) * .05 * (1. + r * 14.) + courant(iA.xz).xz * h * .045;
  float d = distance(p, uCam); r = max(r, vivant * d * .0009);
  vec3 dr = normalize(cross(uCam - p, vec3(0., 1., 0.))), ha = normalize(cross(dr, uCam - p));
  float pl = adouci(.02, .05, r), be = sin(uTemps * 9. + aV.x * 30.) * .16 * pl;
  vP = p + dr * position.x * r * (1. + .35 * pl + be) - ha * position.y * r * (1. - .22 * pl - be);
  vN = normalize(uCam - p); vU = position.xy; vSol = soleilA(p); baigner(vP);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, /* glsl */ `
in vec2 vU;
void main(){
  float r = length(vU); if (r > 1.) discard;
  // Un miroir rond : bord brillant, cœur presque vide, un point de soleil.
  float b = adouci(.55, .97, r) * adouci(1., .93, r), e = adouci(.34, .0, length(vU - vec2(.28, .46))), f = adouci(.5, .1, length(vU + vec2(.25, .5))) * .35;
  vec3 c = reflet(vP, normalize(vec3(vU.x, vU.y + .35, .2))) * (.9 * b + f) + vSol * (e * .5 + b * .05);
  float a = clamp(.06 + b * .6 + e + f * .5, 0., 1.);
  sortie = vec4(min(c, vec3(6.)) * vPasse + vVoile * a, a);
}`, PORTEE_BULLES, {}, VERRE);

/** Neige marine : un nuage qui se replie autour de la caméra, éclairé par les mêmes rais que l'eau. */
export const neige = (monde: Monde): { points: THREE.Points; echelle: THREE.IUniform<number> } => {
  const n = Math.ceil(3600 * Math.max(monde.qualite.vie, 0.35)), r = hasard(12), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).map(() => r()), 3));
  g.setAttribute('aV', new THREE.BufferAttribute(new Float32Array(n * 2).map(() => r()), 2));
  const echelle = { value: 540 };
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    ...VERRE,
    uniforms: { ...monde.eau, uPortee: { value: new THREE.Vector3(1, 2, 1) }, uPart: { value: 1 }, uEchelle: echelle },
    vertexShader: SOMMET + /* glsl */ `
in vec2 aV; uniform float uEchelle; out float vA; out float vF;
void main(){
  const float B = 22.;
  vec3 dv = vec3(.10, -.035 - .05 * aV.x, .05) * uTemps + .35 * vec3(sin(uTemps * .21 + position.y * 30.), sin(uTemps * .17 + position.z * 30.), cos(uTemps * .19 + position.x * 30.));
  vec3 q = mod(position * B + dv - uCam, B) - B * .5; float d = length(q);
  vP = uCam + q; vN = vec3(0., 1., 0.);
  // La même lumière que les rayons de image.ts : un grain s'allume quand il les traverse.
  vec2 u = versSurface(vP);
  float c = textureLod(tEau, u / 34., 2.).g * textureLod(tEau, mat2(.8, .6, -.6, .8) * u / 83. + .21, 2.).g * 74.;
  float s = adouci(.55, 2.6, c) * ombreSimple(vP), mu = max(dot(normalize(q), uSoleil), 0.);
  vSol = soleilA(vP) * (.05 + .55 * s) * (.35 + 1.4 * mu * mu * mu) + ambiante(vP, vec3(0., 1., 0.)) * .9;
  baigner(vP);
  float r = mix(.0022, .0085, pow(aV.y, 5.)); float px = r * uEchelle / d;
  // Sous le pixel, le grain pâlit au lieu de scintiller.
  gl_PointSize = clamp(px * 2., 1.6, 9.); vA = min(1., px * px * 1.6) * adouci(.25, .9, d) * adouci(B * .5, B * .32, d) * step(vP.y, -.1); vF = px;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`,
    fragmentShader: `precision highp float; precision highp int;
${BRUIT}
${EAU}
centroid in vec3 vP; centroid in vec3 vN; centroid in vec3 vSol; centroid in vec3 vPasse; centroid in vec3 vVoile; in float vA; in float vF; out vec4 sortie;
void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = vA * adouci(1., .25, r) * .62; if (a < .004) discard;
  sortie = vec4((vec3(.72, .74, .68) * vSol * vPasse + vVoile) * a, a); }`,
  });
  const points = new THREE.Points(g, m);
  points.frustumCulled = false;
  points.renderOrder = 20;
  return { points, echelle };
};
