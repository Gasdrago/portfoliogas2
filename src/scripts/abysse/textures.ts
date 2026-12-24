/** Textures dessinées par la carte graphique au démarrage : aucune image à charger. */
import * as THREE from 'three';
import { BRUIT } from './glsl';

const PLEIN = /* glsl */ `out vec2 vUv; void main(){ vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vUv * 2. - 1., 0., 1.); }`;

/** Triangle plein écran : une seule géométrie pour toutes les passes. */
export class Passe {
  static geo = (() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    return g;
  })();
  scene = new THREE.Scene();
  cam = new THREE.Camera();
  mat: THREE.ShaderMaterial;
  constructor(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, options: Partial<THREE.ShaderMaterialParameters> = {}) {
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PLEIN, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...options });
    const m = new THREE.Mesh(Passe.geo, this.mat);
    m.frustumCulled = false;
    this.scene.add(m);
  }
  rendre(r: THREE.WebGLRenderer, cible: THREE.WebGLRenderTarget | null) {
    r.setRenderTarget(cible);
    r.render(this.scene, this.cam);
  }
}

/** Relief de pierre, répétable : rg pente, b hauteur, a taches. */
export const texturePierre = (r: THREE.WebGLRenderer, taille = 1024): THREE.WebGLRenderTarget => {
  const cible = new THREE.WebGLRenderTarget(taille, taille, {
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false,
  });
  cible.texture.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
  const p = new Passe(/* glsl */ `
precision highp float; in vec2 vUv; out vec4 sortie;
${BRUIT}
float b2(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  #define H(o) hash21(mod(i + o, n) + n * .37)
  return mix(mix(H(vec2(0)), H(vec2(1,0)), f.x), mix(H(vec2(0,1)), H(vec2(1)), f.x), f.y); }
float nappe(vec2 u, float n, int o){ float a = .5, s = 0., t = 0.; for (int i = 0; i < o; i++){ s += a * b2(u * n + float(i) * 5.7, n); t += a; n *= 2.; a *= .52; } return s / t; }
vec2 cellules(vec2 p, float n){ vec2 i = floor(p), f = fract(p); float d = 9., id = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++){ vec2 o = vec2(x, y); vec2 h = hash22(mod(i + o, n) + n); vec2 r = o + h - f; float l = dot(r, r); if (l < d){ d = l; id = h.x; } }
  return vec2(sqrt(d), id); }
float hauteur(vec2 u){
  vec2 w = u + .09 * (vec2(nappe(u, 4., 4), nappe(u + .41, 4., 4)) - .5);
  float f = nappe(w, 4., 8);
  float crete = 1. - abs(nappe(w + .23, 6., 6) * 2. - 1.);
  float fente = min(abs(nappe(w + .61, 5., 5) * 2. - 1.) * 8., 1.);
  vec2 c = cellules(w * 34., 34.);
  float trou = (1. - adouci(.0, .36, c.x)) * step(.6, c.y);
  return f * .52 + crete * crete * .22 + fente * .26 - trou * .09;
}
void main(){
  float e = 1. / ${taille}.;
  float h = hauteur(vUv);
  vec2 g = vec2(hauteur(vUv + vec2(e, 0.)) - hauteur(vUv - vec2(e, 0.)), hauteur(vUv + vec2(0., e)) - hauteur(vUv - vec2(0., e)));
  vec2 s = clamp(g * ${taille}. * .04, -1., 1.);
  sortie = vec4(-s * .5 + .5, h, nappe(vUv + .77, 4., 6));
}`, {});
  p.rendre(r, cible);
  p.mat.dispose();
  return cible;
};

/**
 * Surface animée, répétable. Les ondes sont une somme de sinus ; la caustique est la
 * concentration réelle des rayons qu'elles réfractent (inverse du déterminant). r caustique, ba pente.
 */
export class TextureEau {
  cible: THREE.WebGLRenderTarget;
  private passe: Passe;
  constructor(taille: number) {
    this.cible = new THREE.WebGLRenderTarget(taille, taille, {
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false,
    });
    this.cible.texture.anisotropy = 4;
    this.passe = new Passe(/* glsl */ `
precision highp float; in vec2 vUv; out vec4 sortie; uniform float uTemps;
const int N = 14;
const vec3 O[N] = vec3[N](vec3(1,2,1.), vec3(-2,1,1.), vec3(2,2,.8), vec3(3,-1,.72), vec3(-1,3,.7), vec3(-3,-3,.46), vec3(4,1,.42),
  vec3(-2,5,.34), vec3(5,-3,.27), vec3(3,6,.2), vec3(-6,2,.2), vec3(7,3,.13), vec3(-4,7,.12), vec3(8,-5,.08));
void ondes(vec2 u, out vec2 g, out vec3 H){
  g = vec2(0.); H = vec3(0.);
  for (int i = 0; i < N; i++){
    vec2 k = O[i].xy * 6.2831853; float w = .55 * sqrt(length(O[i].xy)) * (i % 2 == 0 ? 1. : -1.);
    float f = dot(k, u) + uTemps * w + float(i) * 1.93; float a = O[i].z * .0021;
    g += k * a * cos(f); float s = -a * sin(f); H += vec3(k.x * k.x, k.y * k.y, k.x * k.y) * s;
  }
}
void main(){
  vec2 g; vec3 H; vec2 u = vUv;
  const float D = .36;
  for (int i = 0; i < 3; i++){ ondes(u, g, H); u = vUv + D * g; }
  ondes(u, g, H);
  float det = abs((1. - D * H.x) * (1. - D * H.y) - D * D * H.z * H.z);
  float c = .13 / (det + .13);
  vec2 p; vec3 q; ondes(vUv, p, q);
  sortie = vec4(c * c * 1.5 + c * .12, c, p * 2.2 + .5);
}`, { uTemps: { value: 0 } });
  }
  rendre(r: THREE.WebGLRenderer, temps: number) {
    this.passe.mat.uniforms.uTemps.value = temps;
    this.passe.rendre(r, this.cible);
  }
}
