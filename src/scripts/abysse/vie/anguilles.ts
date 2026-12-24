/** Anguilles jardinières : la moitié du corps hors du sable, face au courant, elles rentrent quand on approche. */
import * as THREE from 'three';
import type { Uniformes } from '../matieres';
import type { Portee } from './champ';
import { matiere } from './lumiere';

export const PORTEE_ANGUILLES: Portee = { plein: 30, fin: 64, reste: 0.4 };

/** position : x autour, y le long, z libre. */
const tige = (nu: number, nv: number) => {
  const p: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) p.push(i / nu, j / nv, 0);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + ((i + 1) % nu); idx.push(a, b, a + nu, b, b + nu, a + nu); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  return g;
};
export const maillesAnguilles = () => [tige(8, 22), tige(4, 9)];

export const matiereAnguilles = (eau: Uniformes) => matiere(eau, /* glsl */ `
in vec4 iA; in vec4 iB; in vec4 iC;
centroid out vec2 vL; flat out vec2 vI;
vec3 echine(float v, float L, vec3 face, float t){
  // Droite au sortir du sable, puis le cou se plie et la tête regarde le courant.
  float cou = adouci(.45, 1., v);
  vec3 lat = vec3(-face.z, 0., face.x);
  return vec3(0., v * L - .16 * L * cou * cou, 0.) + face * L * (.10 * v * v + .30 * cou * cou * cou) + lat * L * .07 * sin(v * 5. - t) * v + face * L * .05 * sin(v * 3.5 - t * .8 + 1.) * v;
}
void main(){
  float d = distance(iA.xyz, uCam), g = garde(iA.xyz, iB.y), peur = adouci(1.5, 5., d + iB.w * 1.6);
  float L = iB.x * g * mix(.04, 1., peur), v = position.y, a = position.x * 6.2832, t = uTemps * (1.3 + .5 * iB.w) + iB.w * 40.;
  // Le courant change lentement de sens ; chacune lui fait face à sa manière.
  vec3 face = -normalize(courant(iA.xz) + vec3(cos(iA.w), 0., sin(iA.w)) * .35);
  vec3 c = echine(v, L, face, t), T = normalize(echine(v + .03, L, face, t) - c + vec3(0., 1e-4, 0.)), S = normalize(cross(T, vec3(face.z, .01, -face.x))), N = cross(S, T);
  float r = (.0150 + .005 * adouci(.80, .93, v)) * sqrt(max(1. - pow(max(v - .9, 0.) * 10., 2.), .0)) * (.75 + .45 * iB.x) + d * .00035;
  vN = normalize(S * cos(a) + N * sin(a)); vP = iA.xyz + c + vN * r * step(v, .999);
  vL = vec2(position.x, v); vI = iB.zx;
  vSol = soleilA(vP) * ombreSimple(vP); baigner(vP);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, /* glsl */ `
centroid in vec2 vL; flat in vec2 vI;
void main(){
  vec3 n = normalize(vN); float v = vL.y; vec3 blanc = vec3(.62, .60, .54), alb;
  // Annelée orange et blanc, ou crème pointillée de noir.
  if (vI.x < .5) alb = mix(vec3(.72, .27, .04), blanc, adouci(.30, .38, abs(fract(v * 9.) - .5)));
  else { alb = blanc; vec2 q = vec2(vL.x * 6., v * 34.); vec2 h = hash22(floor(q)); alb = mix(alb, vec3(.03), adouci(.34, .24, length(fract(q) - .5 - (h - .5) * .3)) * step(.35, h.y)); alb = mix(alb, vec3(.03), adouci(.05, .03, length(vec2(min(vL.x, 1. - vL.x) - .25, (v - .74) * 1.5))) ); }
  float o = length(vec2((min(vL.x, 1. - vL.x) - .02) * .10, (v - .945) * .75)); alb = mix(alb, vec3(.006), adouci(.013, .010, o));
  float nl = max(dot(n, uSoleil), 0.);
  rendre(alb * (vSol * maille(vP) * (nl * .85 + .1) * .318 + ambiante(vP, n) * mix(.5, 1.15, adouci(0., .2, v))));
}`, PORTEE_ANGUILLES);
