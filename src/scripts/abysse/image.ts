/** De la scène à l'écran : rayons dans l'eau, éclat des reflets, étalonnage. */
import * as THREE from 'three';
import { BRUIT, EAU } from './glsl';
import type { Uniformes } from './matieres';
import { Passe } from './textures';
import type { Qualite } from './types';

const demi = (depthBuffer = false) => ({ type: THREE.HalfFloatType, depthBuffer, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

export class Image {
  scene: THREE.WebGLRenderTarget;
  private rais: THREE.WebGLRenderTarget;
  private raisB: THREE.WebGLRenderTarget;
  private eclats: THREE.WebGLRenderTarget[] = [];
  private pRais: Passe;
  private pFlou: Passe;
  private pBas: Passe;
  private pHaut: Passe;
  private pFin: Passe;
  private l = 1;
  private h = 1;

  constructor(private r: THREE.WebGLRenderer, eau: Uniformes, q: Qualite) {
    this.scene = new THREE.WebGLRenderTarget(4, 4, { ...demi(true), samples: q.msaa });
    this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.rais = new THREE.WebGLRenderTarget(4, 4, demi());
    this.raisB = new THREE.WebGLRenderTarget(4, 4, demi());
    for (let i = 0; i < 5; i++) this.eclats.push(new THREE.WebGLRenderTarget(4, 4, demi()));

    // Rayons : on avance dans l'eau et on regarde, à chaque pas, si le soleil passe.
    this.pRais = new Passe(/* glsl */ `
precision highp float; precision highp int; in vec2 vUv; out vec4 sortie;
${BRUIT}
${EAU}
uniform highp sampler2D tProf; uniform mat4 uInv; uniform float uForce; uniform float uTour;
float clair(vec3 p){ vec4 s = uOmbre * vec4(p, 1.); vec3 c = s.xyz * .5 + .5;
  if (any(lessThan(c.xy, vec2(.01))) || any(greaterThan(c.xy, vec2(.99)))) return 1.;
  return texture(tOmbre, vec3(c.xy, c.z - .002)); }
void main(){
  float z = texture(tProf, vUv).r;
  vec4 w = uInv * vec4(vUv * 2. - 1., z * 2. - 1., 1.); vec3 p = w.xyz / w.w;
  vec3 rd = p - uCam; float d = length(rd); rd /= d;
  // Le regard s'arrête à la surface, d'où qu'il vienne.
  if (abs(rd.y) > .002 && uCam.y * rd.y < 0.) d = min(d, -uCam.y / rd.y);
  d = min(d, 72.);
  float dt = d / float(${q.rayons});
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uTour * .618);
  vec3 s = vec3(0.);
  for (int i = 0; i < ${q.rayons}; i++){
    float t = (float(i) + j) * dt; vec3 x = uCam + rd * t;
    vec2 u = versSurface(x);
    float a = textureLod(tEau, u / 34., 2.).g * textureLod(tEau, mat2(.8, .6, -.6, .8) * u / 83. + .21, 2.).g * 74.;
    float f = adouci(.55, 2.6, a) * 1.5;
    // À l'air, un faisceau franc où flotte un peu de poussière.
    if (uCam.y > 0.) { s += clair(x) * (.55 + .9 * texture(tDetail, x.xz * .021 + vec2(x.y * .017, uTemps * .004)).a) * dt; continue; }
    s += clair(x) * f * exp(-uSigma * t * .9) * exp(uKd * min(x.y, 0.) / uSoleil.y) * dt;
  }
  float mu = max(dot(rd, uSoleil), 0.);
  if (uCam.y > 0.) { sortie = vec4(s * uLumiere * uForce * .00009 * (.5 + 1.6 * mu * mu * mu), 1.); return; }
  vec3 eau = teinteVers(rd.y); eau = mix(eau, vec3(dot(eau, vec3(.3333))), .35);
  sortie = vec4(s * eau * uLumiere * uForce * .0125 * (.35 + 1.5 * pow(mu, 3.)), 1.);
}`, { ...eau, tProf: { value: this.scene.depthTexture }, uInv: { value: new THREE.Matrix4() }, uForce: { value: 1 }, uTour: { value: 0 } });

    this.pFlou = new Passe(/* glsl */ `
precision highp float; in vec2 vUv; out vec4 sortie; uniform sampler2D t; uniform vec2 uPas;
void main(){ vec3 c = texture(t, vUv).rgb * .29; 
  c += (texture(t, vUv + uPas * 1.4).rgb + texture(t, vUv - uPas * 1.4).rgb) * .235;
  c += (texture(t, vUv + uPas * 3.3).rgb + texture(t, vUv - uPas * 3.3).rgb) * .12; sortie = vec4(c, 1.); }`,
      { t: { value: null }, uPas: { value: new THREE.Vector2() } });

    this.pBas = new Passe(/* glsl */ `
precision highp float; in vec2 vUv; out vec4 sortie; uniform sampler2D t; uniform vec2 uPas; uniform float uSeuil;
vec4 k(vec2 o){ vec3 c = clamp(texture(t, vUv + o * uPas).rgb, vec3(0.), vec3(16.)); float m = max(c.r, max(c.g, c.b)); c *= max(m - uSeuil, 0.) / max(m, 1e-3); float w = 1. / (1. + m * uSeuil); return vec4(c * w, w); }
void main(){ vec4 a = k(vec2(-1, -1)) + k(vec2(1, -1)) + k(vec2(-1, 1)) + k(vec2(1, 1)); sortie = vec4(a.rgb / a.a, 1.); }`,
      { t: { value: null }, uPas: { value: new THREE.Vector2() }, uSeuil: { value: 0 } });

    this.pHaut = new Passe(/* glsl */ `
precision highp float; in vec2 vUv; out vec4 sortie; uniform sampler2D t; uniform vec2 uPas;
void main(){ vec3 c = texture(t, vUv).rgb * .25;
  for (int x = -1; x <= 1; x += 2) for (int y = -1; y <= 1; y += 2) c += texture(t, vUv + vec2(x, y) * uPas).rgb * .1875; sortie = vec4(c * .8, 1.); }`,
      { t: { value: null }, uPas: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });

    this.pFin = new Passe(/* glsl */ `
precision highp float; in vec2 vUv; out vec4 sortie;
uniform sampler2D tScene, tRais, tEclat; uniform float uExpo, uNoir, uGoutte, uAspect;
${BRUIT}
float nappe(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1)), f.x), f.y); }
void main(){
  vec2 uv = vUv;
  // On sort de l'eau : un film ruisselle sur l'objectif, puis s'efface.
  if (uGoutte > .004) {
    vec2 q = vec2(vUv.x * uAspect * 7., vUv.y * 2.6 + (1. - uGoutte) * 3.4), e = vec2(.02, 0.);
    float n = nappe(q);
    uv += vec2(nappe(q + e.xy) - n, nappe(q + e.yx) - n) / e.x * .020 * uGoutte * uGoutte * adouci(-.15, .75, vUv.y + uGoutte * .9 - .35 * nappe(q * .4));
    uv = clamp(uv, .001, .999);
  }
  vec3 c = texture(tScene, uv).rgb + texture(tRais, uv).rgb;
  c += texture(tEclat, uv).rgb * .16;
  c *= uExpo;
  // Courbe : ombres tenues, hautes lumières qui se posent sans virer.
  vec3 x = max(c - .003, 0.);
  c = (x * (2.35 * x + .11)) / (x * (2.18 * x + .56) + .13);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = clamp(mix(vec3(l), c, 1.1), 0., 1.);
  c = mix(1.055 * pow(c, vec3(1. / 2.4)) - .055, c * 12.92, vec3(lessThan(c, vec3(.0031308))));
  c += (hash21(gl_FragCoord.xy) - .5) / 255.;
  sortie = vec4(c * (1. - uNoir), 1.);
}`, { tScene: { value: this.scene.texture }, tRais: { value: null }, tEclat: { value: this.eclats[0].texture }, uExpo: { value: 1 }, uNoir: { value: 0 }, uGoutte: { value: 0 }, uAspect: { value: 1.78 } });
  }

  taille(l: number, h: number) {
    if (l === this.l && h === this.h) return;
    this.l = l; this.h = h;
    this.scene.setSize(l, h);
    this.pFin.mat.uniforms.uAspect.value = l / h;
    const a = Math.max(2, Math.round(l / 3)), b = Math.max(2, Math.round(h / 3));
    this.rais.setSize(a, b);
    this.raisB.setSize(a, b);
    this.eclats.forEach((e, i) => e.setSize(Math.max(2, l >> (i + 1)), Math.max(2, h >> (i + 1))));
  }

  set exposition(v: number) { this.pFin.mat.uniforms.uExpo.value = v; }
  set goutte(v: number) { this.pFin.mat.uniforms.uGoutte.value = v; }
  set noir(v: number) { this.pFin.mat.uniforms.uNoir.value = v; }
  set force(v: number) { this.pRais.mat.uniforms.uForce.value = v; }

  finir(cam: THREE.PerspectiveCamera, tour: number, vers: THREE.WebGLRenderTarget | null = null) {
    const { r } = this;
    const u = this.pRais.mat.uniforms;
    (u.uInv.value as THREE.Matrix4).copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).invert();
    u.uTour.value = tour % 32;
    this.pRais.rendre(r, this.rais);
    const f = this.pFlou.mat.uniforms;
    f.t.value = this.rais.texture;
    f.uPas.value.set(1 / this.rais.width, 0);
    this.pFlou.rendre(r, this.raisB);
    f.t.value = this.raisB.texture;
    f.uPas.value.set(0, 1 / this.rais.height);
    this.pFlou.rendre(r, this.rais);
    this.pFin.mat.uniforms.tRais.value = this.rais.texture;

    const b = this.pBas.mat.uniforms;
    let avant: THREE.WebGLRenderTarget = this.scene;
    this.eclats.forEach((e, i) => {
      b.t.value = avant.texture;
      b.uPas.value.set(0.5 / avant.width, 0.5 / avant.height).multiplyScalar(i ? 1 : 1);
      b.uSeuil.value = i ? 0 : 0.85;
      this.pBas.rendre(r, e);
      avant = e;
    });
    const h = this.pHaut.mat.uniforms;
    const garde = r.autoClear;
    r.autoClear = false;
    for (let i = this.eclats.length - 1; i > 0; i--) {
      h.t.value = this.eclats[i].texture;
      h.uPas.value.set(1 / this.eclats[i].width, 1 / this.eclats[i].height);
      this.pHaut.rendre(r, this.eclats[i - 1]);
    }
    r.autoClear = garde;
    this.pFin.rendre(r, vers);
  }

  detruire() {
    [this.scene, this.rais, this.raisB, ...this.eclats].forEach((t) => t.dispose());
    [this.pRais, this.pFlou, this.pBas, this.pHaut, this.pFin].forEach((p) => p.mat.dispose());
  }
}
