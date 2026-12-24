/**
 * Le lac de la grotte : le seul endroit où l'eau se voit d'en haut. La façade et la voûte s'y reflètent
 * (la salle est redessinée à l'envers, sous la surface), et le fond se devine au travers.
 * D'en dessous, c'est la même surface que partout ailleurs, sauf qu'elle ouvre sur la voûte.
 */
import * as THREE from 'three';
import { BRUIT, EAU } from './glsl';
import { REPERE, SALLE, surLeLac } from './grotte';
import { AIR, type Uniformes } from './matieres';
import type { Qualite } from './types';

/** Couche des objets qui se reflètent. */
export const MIROIR = 2;

export class Lac {
  eau: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  private cible: THREE.WebGLRenderTarget;
  private cam = new THREE.PerspectiveCamera();
  private part: number;

  constructor(eau: Uniformes, q: Qualite) {
    this.part = q.nom === 'haute' ? 0.6 : q.nom === 'moyenne' ? 0.5 : 0.4;
    this.cible = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
    // Une ellipse un peu plus grande que la salle : son bord se perd dans la roche.
    const g = new THREE.CircleGeometry(1, 72);
    g.rotateX(-Math.PI / 2);
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      side: THREE.DoubleSide,
      uniforms: { ...eau, tMiroir: { value: this.cible.texture }, uMiroir: { value: new THREE.Matrix4() } },
      vertexShader: /* glsl */ `
uniform mat4 uMiroir; out vec3 vP; out vec4 vM;
void main(){ vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vM = uMiroir * p; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: /* glsl */ `
precision highp float; precision highp int; in vec3 vP; in vec4 vM; out vec4 sortie;
uniform sampler2D tMiroir;
${BRUIT}
${EAU}
${AIR}
void main(){
  vec3 rd = vP - uCam; float d = length(rd); rd /= d; vec2 p = vP.xz;
  if (uCam.y > 0.) {
    // Un clapot discret, plus calme au loin ; des risées qui passent.
    float risee = .55 + .9 * adouci(.35, .7, texture(tDetail, p * .013 + uTemps * .004).a);
    vec2 s = (texture(tEau, p / 13.).ba - .5) * .9 + (texture(tEau, p.yx / 31. + .3).ba - .5) * .7 + (texture(tEau, mat2(.8, .6, -.6, .8) * p / 3.7).ba - .5) * .5 * exp(-d * .05);
    s *= risee / (1. + d * .035);
    vec3 n = normalize(vec3(-s.x * .22, 1., -s.y * .22));
    vec2 u = vM.xy / vM.w + n.xz * vec2(.42, .7) / (1. + d * .03);
    vec3 r = texture(tMiroir, clamp(u, vec2(.002), vec2(.998))).rgb;
    float f = .022 + .978 * pow(1. - clamp(dot(n, -rd), 0., 1.), 5.);
    // Paillettes de soleil, là seulement où il tombe.
    float sp = pow(max(dot(normalize(vec3(-s.x * .8, 1., -s.y * .8)), normalize(uSoleil - rd)), 0.), 420.);
    float jour = sp > .002 ? ombre(vP + vec3(0., .05, 0.), vec3(0., 1., 0.)) : 0.;
    sortie = vec4(r * f + uLumiere * sp * jour * 1.6, f);
    return;
  }
  // D'en dessous : la fenêtre de Snell donne sur la voûte et son ouverture ; au-delà, un miroir.
  float loin = 1. / (1. + d * .012);
  vec2 s = (texture(tEau, p / 17.).ba - .5) * 1.1 + (texture(tEau, p.yx / 61. + .3).ba - .5) * 1. + (texture(tEau, p / 5.1 + .6).ba - .5) * .7 + (texture(tEau, mat2(.8, .6, -.6, .8) * p / 1.7).ba - .5) * .4 * exp(-d * .05);
  vec3 n = normalize(vec3(-s.x * loin, -1., -s.y * loin)), t = refract(rd, n, 1.333), rr = reflect(rd, n);
  vec3 dedans = diffusion(vP, rr, 40.) * 1.15 + uTeinte * .12 * adouci(.1, .9, -rr.y);
  // Le plafond d'eau renvoie le sable éclairé, avec ses mailles de lumière.
  vec3 rc = reflect(rd, normalize(vec3(-s.x * loin * .3, -1., -s.y * loin * .3)));
  float vers = 3. / max(-rc.y, .06); vec2 sable = vP.xz + rc.xz * vers; float la = flaque(enGrotte(vec3(sable.x, 0., sable.y)).xz) * exp(-vers * .012);
  if (la > .01) dedans += vec3(.42, .46, .36) * uLumiere * exp(-uSigma * vers) * .15 * la * (.35 + min(texture(tEau, sable / 7.1).g * 8.6, 3.) * .6);
  vec3 c = dedans;
  if (dot(t, t) > .01) {
    vec3 l = enGrotte(vP), v = versGrotte(t); vec2 q = l.xz + v.xz * ((31. - l.y) / max(v.y, .05));
    float trou = 1. - adouci(OUVERT.z * .92, OUVERT.z * 1.1, length(q - OUVERT.xy) + 5. * (texture(tDetail, q * .02).a - .5));
    float tc = texture(tDetail, q * .03).b, pl = adouci(.45, .6, texture(tDetail, q * .017 + .4).a);
    vec3 roche = mix(vec3(.74, .40, .25), vec3(.26, .36, .13), pl * .8) * (uCiel + uLumiere * .05) * (.22 + .8 * exp(-length(q - OUVERT.xy) * .04)) * (.5 + tc);
    c = mix(mix(roche, cielVu(t), trou), dedans, .02 + .98 * pow(1. - clamp(t.y, 0., 1.), 2.2));
  }
  sortie = vec4(voile(c, vP, 1.), 1.);
}`,
    });
    this.eau = new THREE.Mesh(g, this.mat);
    const { x, z, rx, rz } = SALLE, { c, s } = REPERE;
    this.eau.position.set(REPERE.x + x * c + z * s, 0, REPERE.z - x * s + z * c);
    this.eau.rotation.y = Math.atan2(s, c);
    this.eau.scale.set(rx + 6, 1, rz + 6);
    this.eau.renderOrder = 12;
    this.eau.updateMatrixWorld();
    this.cam.layers.set(MIROIR);
  }

  taille(l: number, h: number) { this.cible.setSize(Math.max(2, Math.round(l * this.part)), Math.max(2, Math.round(h * this.part))); }

  /** Redessine la salle vue de sous la surface. Rien à faire tant qu'on est sous l'eau. */
  refleter(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    const q = cam.position;
    this.eau.visible = Math.hypot(q.x - this.eau.position.x, q.z - this.eau.position.z) < 150;
    if (q.y <= 0 || !surLeLac(q.x, q.z)) return;
    const m = this.cam;
    D.set(0, 0, -1).applyQuaternion(cam.quaternion);
    H.set(0, 1, 0).applyQuaternion(cam.quaternion);
    m.position.set(q.x, -q.y, q.z);
    m.up.set(H.x, -H.y, H.z);
    m.lookAt(q.x + D.x, -q.y - D.y, q.z + D.z);
    m.updateMatrixWorld();
    m.projectionMatrix.copy(cam.projectionMatrix);
    (this.mat.uniforms.uMiroir.value as THREE.Matrix4).set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // Le plan proche se couche sur la surface : rien de ce qui est franchement sous l'eau ne se reflète (Lengyel, « Oblique near-plane clipping »).
    PLAN.setComponents(0, 1, 0, 0.5).applyMatrix4(m.matrixWorldInverse);
    const c = C4.set(PLAN.normal.x, PLAN.normal.y, PLAN.normal.z, PLAN.constant), e = m.projectionMatrix.elements;
    const Q = Q4.set((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    c.multiplyScalar(2 / c.dot(Q));
    e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    r.setRenderTarget(this.cible);
    r.clear();
    r.render(scene, m);
  }

  detruire() { this.cible.dispose(); }
}
const D = new THREE.Vector3();
const H = new THREE.Vector3();
const PLAN = new THREE.Plane();
const C4 = new THREE.Vector4();
const Q4 = new THREE.Vector4();
