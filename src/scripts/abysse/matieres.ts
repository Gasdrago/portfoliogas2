/**
 * Une seule écriture de la lumière pour tout le monde sous-marin.
 * Géométrie attendue : position, normal ; facultatifs : color (rgb teinte linéaire, a occlusion),
 * uv en unités d'assise (1 = une pierre) pour dessiner les joints.
 */
import * as THREE from 'three';
import { BRUIT, EAU } from './glsl';
import { REPERE } from './grotte';

export type Uniformes = Record<string, THREE.IUniform>;

export const uniformesEau = (): Uniformes => ({
  uCam: { value: new THREE.Vector3() },
  uTemps: { value: 0 },
  uSoleil: { value: new THREE.Vector3(0.1, 0.8, 0.59).normalize() },
  uLumiere: { value: new THREE.Vector3(6, 5.4, 4.6) },
  uTeinte: { value: new THREE.Vector3(0.05, 0.36, 0.5) },
  uHaut: { value: new THREE.Vector3(0.05, 0.36, 0.5) },
  uCiel: { value: new THREE.Vector3(0.34, 0.66, 0.78) },
  uSigma: { value: new THREE.Vector3(0.042, 0.0155, 0.0135) },
  uKd: { value: new THREE.Vector3(0.03, 0.017, 0.013) },
  tEau: { value: null },
  tDetail: { value: null },
  tOmbre: { value: null },
  uOmbre: { value: new THREE.Matrix4() },
  uTexel: { value: 1 / 2048 },
  uGrotte: { value: new THREE.Vector4(REPERE.x, REPERE.z, REPERE.c, REPERE.s) },
  uAbri: { value: 0 },
});

export interface Pierre {
  /** Dépasse de l'eau : caché par la surface quand on le regarde du large. */
  emerge?: boolean;
  /** Teinte multipliée à la couleur des sommets. Linéaire. */
  teinte?: [number, number, number];
  /** Échelle du relief : 1 pour un grand monument, 2 à 4 pour une pièce fine. */
  relief?: number;
  /** Force du relief, 0 à 2. */
  bosse?: number;
  /** Joints entre les pierres, d'après les uv. */
  joints?: number;
  /** Algues, croûtes et sable déposés : 0 (neuf) à 1 (englouti depuis longtemps). */
  vie?: number;
  /** 0 pierre, 1 métal nu. */
  metal?: number;
  /** 0 mat, 1 miroir. */
  poli?: number;
  /** Hauteur du sol, pour l'ensablement du pied. */
  sol?: number;
  /** Terrain : sable, rides et roche selon la pente. */
  terrain?: boolean;
  double?: boolean;
  /** Feuillage : la lumière traverse, les palmes ondulent. */
  feuille?: boolean;
}

const VERT = /* glsl */ `
#ifdef FEUILLE
uniform float uTemps;
#endif
#ifdef USE_COULEUR
in vec4 color;
#endif
out vec3 vP; out vec3 vO; out vec3 vN; out vec4 vC; out vec2 vU;
void main(){
  vec4 p = vec4(position, 1.); vec3 n = normal;
  #ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  vec4 w = modelMatrix * p;
  #ifdef FEUILLE
  {
    vec4 pied = vec4(0., 0., 0., 1.);
    #ifdef USE_INSTANCING
    pied = instanceMatrix * pied;
    #endif
    pied = modelMatrix * pied;
    float l = min(length(w.xz - pied.xz), 3.), ph = uTemps * .8 + pied.x * .31 + pied.z * .23;
    w.xyz += l * vec3(.045 * sin(ph + w.y * .4), .035 * sin(ph * 1.3 + l), .03 * cos(ph * .8 + w.x * .3));
  }
  #endif
  vP = w.xyz; vO = w.xyz; vN = normalize(mat3(modelMatrix) * n);
  #ifdef USE_COULEUR
  vC = color;
  #else
  vC = vec4(1.);
  #endif
  vU = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
precision highp float; precision highp int;
in vec3 vP; in vec3 vO; in vec3 vN; in vec4 vC; in vec2 vU;
out vec4 sortie;
${BRUIT}
${EAU}
uniform vec3 uTon; uniform float uRelief, uBosse, uJoints, uVie, uMetal, uPoli, uSol;

void main(){
#ifdef EMERGE
  if (horsDeVue(vP)) discard;
#endif
  vec3 n0 = normalize(vN);
  #ifdef DOUBLE
  if (!gl_FrontFacing) n0 = -n0;
  #endif
  vec3 V = uCam - vP; float d = length(V); V /= d;
  Relief A = relief(vO, n0, .055 * uRelief);
  Relief B = relief(vO + 3.1, n0, .27 * uRelief);
  Relief C = relief(vO + 7.7, n0, 1.35 * uRelief);
  float gros = texture(tDetail, vO.xz * .011 + vO.y * .017).a;
  float h = A.h * .45 + B.h * .35 + C.h * .2;
  float pres = adouci(60., 8., d);
  vec3 bosse = A.n * .5 + B.n * .75 + C.n * .8 * pres;
  float creux = 1.;
  vec3 alb; float poli = uPoli, metal = uMetal; float bosseF = uBosse;

  #ifdef TERRAIN
  float pente = 1. - n0.y;
  float roche = adouci(.16, .36, pente + (A.h - .5) * .35);
  // Rides de sable, en travers du courant.
  float phase = vO.x * 1.5 + vO.z * .62 + 5. * (gros - .5) * 3. + B.t * 2.4 + 2.2 * sin(vO.z * .11);
  float ride = sin(phase * 2.6); float fin = adouci(46., 10., d);
  vec3 sable = mix(vec3(.45, .40, .30), vec3(.62, .57, .45), B.t) * (.8 + .3 * C.h) * (.93 + .08 * ride * fin);
  sable = mix(sable, vec3(.22, .24, .17), adouci(.5, .72, gros * .7 + A.t * .35) * .55);
  float couche = fract(vO.y * .35 + A.h * 1.4 + gros * 3.);
  vec3 roc = mix(vec3(.13, .14, .14), vec3(.32, .29, .24), adouci(.3, .75, A.t)) * mix(.72, 1.12, couche);
  roc = mix(roc, vec3(.27, .11, .12), adouci(.56, .68, B.t * .6 + gros * .42) * .7);
  roc = mix(roc, vec3(.06, .15, .08), adouci(.2, .8, n0.y) * adouci(.4, .6, B.t) * .8);
  alb = mix(sable, roc * (.45 + 1.1 * h), roche);
  bosse = mix(B.n * .22 + C.n * .3 * pres + vec3(.55, 0., .23) * cos(phase * 2.6) * .22 * fin, bosse * 1.5, roche);
  bosseF = 1.;
  #else
  alb = vC.rgb * uTon * (.62 + .72 * h) * mix(.86, 1.1, A.t);
  #ifdef JOINTS
  {
    // Appareil : une assise sur deux décalée d'une demi-pierre, teinte propre à chaque bloc.
    vec2 u = vU; float rang = floor(u.y); u.x += .5 * mod(rang, 2.) + .13 * hash21(vec2(rang, 3.));
    vec2 id = floor(u), f = fract(u) + (B.n.xy) * .012;
    vec2 l = fwidth(vU) + 1e-4; vec2 b = min(f, 1. - f);
    vec2 larg = vec2(.022, .035) + .018 * vec2(B.h);
    vec2 j = 1. - smoothstep(larg, larg + l * 1.4 + .02, b);
    float joint = max(j.x, j.y) * uJoints * clamp(1.6 - max(l.x, l.y) * 2.2, 0., 1.);
    float bloc = hash21(id + 17.);
    alb *= mix(1., .8 + .36 * bloc, uJoints) * (1. - .62 * joint);
    creux *= 1. - .4 * joint;
    // Arête adoucie de chaque pierre.
    vec2 bord = (smoothstep(vec2(.0), vec2(.09), f) - 1.) + (1. - smoothstep(vec2(.91), vec2(1.), f)) * -1. + 1.;
    vec3 t = normalize(cross(vec3(0., 1., 0.), n0) + 1e-4);
    bosse += (t * (step(f.x, .09) * -1. + step(.91, f.x)) + vec3(0., 1., 0.) * (step(f.y, .09) * -1. + step(.91, f.y))) * .3 * uJoints * pres;
  }
  #endif
  {
    // Hors de l'eau, plus rien de marin : de la mousse, et une frange mouillée au ras du lac.
    float noye = 1. - adouci(-.22, .16, vP.y + (B.h - .5) * .5);
    // Ce que la mer dépose : algues sur le dessus, croûtes par taches, sable au pied.
    float haut = adouci(-.1, .75, n0.y);
    float tache = B.t * .55 + gros * .5;
    float algue = haut * adouci(.42, .62, tache) + .5 * adouci(.62, .72, tache);
    alb = mix(alb, mix(vec3(.085, .15, .028), vec3(.045, .13, .06), noye) * (.6 + .9 * C.h), clamp(algue, 0., 1.) * mix(.5, .72, noye) * uVie);
    float croute = adouci(.6, .67, A.t * .5 + C.t * .35 + gros * .22) * adouci(14., 1., vP.y - uSol) ;
    vec3 cr = mix(vec3(.42, .10, .16), vec3(.52, .30, .08), adouci(.45, .6, gros + (B.t - .5) * .5));
    croute *= noye; alb = mix(alb, cr * (.55 + .8 * C.h), croute * .8 * uVie);
    float sab = adouci(.62, .93, n0.y + (B.h - .5) * .3) * mix(.35, 1., adouci(10., 0., vP.y - uSol));
    sab = max(sab, adouci(1.1, -.2, vP.y - uSol + (B.h - .5) * 1.6) * .85);
    sab *= noye; alb = mix(alb, vec3(.55, .50, .39) * (.8 + .3 * C.h), sab * .85 * uVie);
    if (vP.y > -.3) { float m = adouci(.85, .1, vP.y + (B.h - .5) * .7); alb *= 1. - .5 * m * (1. - noye * .6); poli = max(poli, m * .45 * (1. - noye)); }
    float couvert = clamp(algue * .8 + croute + sab, 0., 1.) * uVie;
    metal *= 1. - couvert; poli *= 1. - couvert;
  }
  #endif

  vec3 n = normalize(n0 + (bosse - n0 * dot(bosse, n0)) * bosseF);
  float ao = vC.a * mix(.62, 1., adouci(.25, .6, h)) * creux;
  float nl = max(dot(n, uSoleil), 0.) * adouci(-.05, .2, dot(n0, uSoleil));
  float om = nl > 0. ? ombre(vP, n0) : 0.;
  #ifdef FEUILLE
  float envers = max(-dot(n0, uSoleil), 0.);
  if (envers > 0.) om = ombre(vP, -n0);
  #endif
  vec3 sol = soleilA(vP) * om * caustique(vP, d);
  vec3 lum = sol * nl * .318 + ambiante(vP, n) * ao;
  #ifdef FEUILLE
  lum += sol * envers * vec3(.42, .5, .16);
  #endif
  vec3 c = alb * lum * (1. - metal);
  if (poli > .001 || metal > .001) {
    vec3 r = reflect(-V, n);
    float f0 = mix(.04, .9, metal), nv = max(dot(n, V), 0.);
    float fr = f0 + (1. - f0) * pow(1. - nv, 5.);
    vec3 hh = normalize(uSoleil + V);
    float e = mix(12., 240., poli * poli);
    float sp = pow(max(dot(n, hh), 0.), e) * (e + 8.) * .04;
    vec3 tm = mix(vec3(1.), alb, metal);
    c += tm * fr * (reflet(vP, r) * ao * mix(.55, 1., poli) + sol * sp * nl);
  }
  sortie = vec4(voile(c, vP, 1.), 1.);
}`;

export const creerPierre = (eau: Uniformes, o: Pierre = {}, couleur = false): THREE.ShaderMaterial => {
  const defines: Record<string, string> = {};
  if (couleur) defines.USE_COULEUR = '';
  if (o.joints) defines.JOINTS = '';
  if (o.terrain) defines.TERRAIN = '';
  if (o.double) defines.DOUBLE = '';
  if (o.feuille) defines.FEUILLE = '';
  if (o.emerge) defines.EMERGE = '';
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines,
    side: o.double ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      ...eau,
      uTon: { value: new THREE.Vector3(...(o.teinte ?? [1, 1, 1])) },
      uRelief: { value: o.relief ?? 1 },
      uBosse: { value: o.bosse ?? 1 },
      uJoints: { value: o.joints ?? 0 },
      uVie: { value: o.vie ?? 1 },
      uMetal: { value: o.metal ?? 0 },
      uPoli: { value: o.poli ?? 0 },
      uSol: { value: o.sol ?? 0 },
    },
  });
};

/** Ce qu'il faut envoyer pour retrouver, après étalonnage (image.ts), la couleur exacte de l'affiche. */
const avantCourbe = (c: THREE.Color): THREE.Color => {
  const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  const inverse = (y: number) => {
    let a = 0, b = 20;
    for (let i = 0; i < 40; i++) {
      const x = (a + b) / 2;
      if ((x * (2.35 * x + 0.11)) / (x * (2.18 * x + 0.56) + 0.13) < y) a = x;
      else b = x;
    }
    return a + 0.003;
  };
  return new THREE.Color().setRGB(...(['r', 'g', 'b'] as const).map((k) => inverse(Math.min(0.97, Math.max(0, l + (c[k] - l) / 1.1)))) as [number, number, number]);
};

/** Les lettres : pierre peinte à la couleur de l'affiche, lisible de loin, qui s'éclaire quand tout s'aligne. */
export const creerLettre = (eau: Uniformes, couleur: string, alignee = couleur, emerge = false): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    defines: emerge ? { EMERGE: '' } : {},
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
precision highp float; precision highp int;
in vec3 vP; in vec3 vO; in vec3 vN; in vec4 vC; in vec2 vU;
out vec4 sortie;
${BRUIT}
${EAU}
uniform vec3 uTon, uPlat; uniform float uAligne;
void main(){
#ifdef EMERGE
  if (horsDeVue(vP)) discard;
#endif
  vec3 n0 = normalize(vN); vec3 V = uCam - vP; float d = length(V);
  Relief B = relief(vO + 3.1, n0, .16), C = relief(vO + 7.7, n0, .9);
  float h = B.h * .55 + C.h * .45; float gros = texture(tDetail, vO.xy * .021 + vO.z * .013).a;
  float use = adouci(.60, .70, B.t * .5 + gros * .34 + C.t * .2) * (1. - .85 * uAligne);
  vec3 alb = mix(uTon * (.72 + .5 * h), vec3(.16, .18, .16) * (.5 + h), use * .75);
  alb = mix(alb, vec3(.05, .14, .07), adouci(.3, .8, n0.y) * adouci(.46, .6, gros) * .6 * (1. - uAligne));
  vec3 n = normalize(n0 + (B.n + C.n * .8 - n0 * dot(B.n + C.n * .8, n0)) * .55 * (1. - .7 * uAligne));
  float nl = max(dot(n, uSoleil), 0.);
  vec3 sol = soleilA(vP) * ombre(vP, n0) * mix(caustique(vP, d), vec3(1.), uAligne * .6);
  vec3 c = alb * (sol * nl * .318 + ambiante(vP, n) * 1.15);
  c += uTon * uTon * mix(.05, .1, uAligne) ;
  c = voile(c, vP, .62);
  // Alignées, elles reprennent la couleur franche de l'affiche.
  float face = adouci(.8, .99, dot(n0, vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])));
  c = mix(c, uPlat * (.8 + .4 * h), uAligne * mix(.3, .9, face));
  sortie = vec4(c, 1.);
}`,
    uniforms: { ...eau, uTon: { value: new THREE.Color(couleur) }, uPlat: { value: avantCourbe(new THREE.Color(alignee)) }, uAligne: { value: 0 } },
  });

/** Profondeur vue du soleil. */
export const creerOmbre = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: `void main(){ vec4 p = vec4(position, 1.);
#ifdef USE_INSTANCING
p = instanceMatrix * p;
#endif
gl_Position = projectionMatrix * modelViewMatrix * p; }`,
    fragmentShader: `precision mediump float; out vec4 s; void main(){ s = vec4(1.); }`,
    side: THREE.DoubleSide,
    colorWrite: false,
  });

/** Le ciel, vu à travers la surface puis à l'air. */
export const AIR = /* glsl */ `
vec3 cielVu(vec3 t){
  vec3 ciel = uCiel * mix(vec3(1.), vec3(.42, .60, .80), adouci(.1, .95, t.y));
  vec3 sol = normalize(vec3(uSoleil.x * 1.333, 0., uSoleil.z * 1.333) + vec3(0., sqrt(max(0., 1. - 1.777 * (1. - uSoleil.y * uSoleil.y))), 0.));
  float g = max(dot(t, sol), 0.);
  return ciel + uLumiere * (pow(g, 900.) * 26. + pow(g, 60.) * .7 + pow(g, 8.) * .16);
}
/* Un ciel d'été : bleu franc au-dessus, laiteux vers l'horizon, quelques cumulus qui passent. */
vec3 cielA(vec3 rd){
  float g = max(dot(rd, uSoleil), 0.);
  vec3 c = uCiel * mix(vec3(1.05, 1.02, .98), vec3(.20, .42, .84), adouci(.0, .75, rd.y));
  vec2 u = rd.xz / (rd.y + .35) * .16 + vec2(.0011, .0006) * uTemps;
  float n = texture(tDetail, u).a * .62 + texture(tDetail, u * 2.7 + .31).a * .26 + texture(tDetail, u * 7.1 + .67).a * .12;
  float e = texture(tDetail, u + uSoleil.xz * .012).a * .62 + texture(tDetail, (u + uSoleil.xz * .012) * 2.7 + .31).a * .38;
  float nu = adouci(.52, .68, n);
  c = mix(c, mix(vec3(.62, .68, .80), vec3(1.15, 1.08, 1.0), clamp(.6 + (n - e) * 6., 0., 1.)), nu * .9);
  return c + uLumiere * (pow(g, 1400.) * 22. + pow(g, 60.) * .16 + pow(g, 9.) * .05);
}
`;

/** Le fond : l'eau à perte de vue et la surface vue d'en dessous. */
export const creerFond = (eau: Uniformes): THREE.Mesh => {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 32),
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `out vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */ `
precision highp float; precision highp int; in vec3 vD; out vec4 sortie;
${BRUIT}
${EAU}
${AIR}
void main(){
  vec3 rd = normalize(vD); vec3 c = vec3(0.); float d = 400.;
  if (uCam.y > 0.) {
    // Hors de l'eau : le ciel par l'ouverture, le fond du lac sous le regard.
    sortie = vec4(rd.y > 0. ? cielA(rd) : diffusion(uCam, rd, d), 1.); return;
  }
  if (rd.y > .004) {
    d = -uCam.y / rd.y; vec3 p = uCam + rd * d;
    if (d < 400.) {
      float loin = 1. / (1. + d * .012);
      vec2 s = (texture(tEau, p.xz / 17.).ba - .5) * 1.5 + (texture(tEau, p.zx / 61. + .3).ba - .5) * 1.3 + (texture(tEau, p.xz / 5.1 + .6).ba - .5) * .5
        + (texture(tEau, mat2(.8, .6, -.6, .8) * p.xz / 1.7).ba - .5) * .55 * exp(-d * .05);
      vec3 n = normalize(vec3(-s.x * loin, -1., -s.y * loin));
      vec3 t = refract(rd, n, 1.333);
      // Au-delà de l'angle limite, la surface est un miroir : elle renvoie l'eau du dessous, plus claire vers le sable.
      vec3 rr = reflect(rd, n);
      vec3 dedans = diffusion(p, rr, 90.) * 1.15 + uTeinte * .16 * adouci(.1, .9, -rr.y);
      if (dot(t, t) < .01) c = dedans;
      else {
        float f = .02 + .98 * pow(1. - clamp(t.y, 0., 1.), 3.2);
        c = mix(cielVu(t), dedans, f);
      }
    } else d = 400.;
  }
  float part = d >= 400. ? 0. : 1.;
  sortie = vec4(c * exp(-uSigma * d) * part + diffusion(uCam, rd, d), 1.);
}`,
      uniforms: eau,
    }),
  );
  m.frustumCulled = false;
  m.layers.enable(2);
  m.renderOrder = 10;
  return m;
};
