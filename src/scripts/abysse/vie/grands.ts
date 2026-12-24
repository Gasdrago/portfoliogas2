/** Les grands nageurs : raies et tortues modelées ici, requins, dauphins et baleines dans betes.ts ; leurs rondes et leurs voyages. */
import * as THREE from 'three';
import type { Uniformes } from '../matieres';
import type { Monde } from '../monde';
import { adouci, fondDe } from '../plan';
import { CORPS, matBete } from './betes';
import { Corps, courbe, type V } from './corps';
import type { Espece } from './milieux';
import { gabarit, routes, type Route } from './routes';
import { matiere } from './lumiere';

/** aV : x envergure (-1 à 1), y corde (0 bord d'attaque, 1 bord de fuite), z face (1 dos, -1 ventre), w partie (0 aile, 1 corne, 2 queue). */
const manta = () => {
  const c = new Corps();
  const attaque = courbe([[0, 0.43], [0.1, 0.43], [0.17, 0.4], [0.4, 0.31], [0.62, 0.17], [0.82, -0.04], [0.94, -0.22], [1, -0.34]]);
  const fuite = courbe([[0, -0.46], [0.08, -0.44], [0.2, -0.33], [0.42, -0.25], [0.66, -0.23], [0.86, -0.28], [1, -0.35]]);
  const epais = (a: number) => 0.078 * Math.exp(-((a / 0.2) ** 2)) + 0.042 * (1 - a) ** 1.4 + 0.003;
  const f = (face: number) => (u: number, w: number): V => {
    const s = u * 2 - 1, a = Math.abs(s), av = attaque(a), ar = fuite(a);
    const pr = Math.min(1, 2.9 * Math.sqrt(w) * (1 - w) ** 0.9);
    return [s * 1.12, epais(a) * pr * (face > 0 ? 1 : -0.62) + 0.02 * a, av + (ar - av) * w];
  };
  for (const face of [1, -1]) c.voile(36, 12, f(face), (u, w) => [u * 2 - 1, w, face, 0], false, face < 0);
  // Les cornes céphaliques, enroulées vers l'avant.
  for (const s of [-1, 1]) c.voile(3, 7, (u, w) => {
    const t = w, l = (0.085 - 0.05 * t) * Math.sin(Math.min(1, 0.35 + t * 1.2) * Math.PI * 0.6);
    return [s * (0.165 - 0.05 * t * t - 0.03 * u * t), 0.015 - 0.07 * t * t + (u - 0.5) * l * 1.5, 0.37 + 0.24 * t - 0.03 * u];
  }, (_u, w) => [0, w, s, 1]);
  c.voile(5, 9, (u, w) => {
    const r = 0.013 * (1 - w) + 0.0016, a = u * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r + 0.012, -0.42 - 0.62 * w];
  }, (_u, w) => [0, w, 1, 2], true, true);
  const d = [c.pt([0, 0.03, -0.36], [0, 0, 1, 2]), c.pt([0, 0.075, -0.45], [0, 0, 1, 2]), c.pt([0, 0.018, -0.46], [0, 0, 1, 2])];
  c.tri(d[0], d[1], d[2]);
  return c.geo();
};

/** aV : w partie (0 carapace, 1 plastron, 2 peau, 3 nageoire avant, 4 nageoire arrière) ; pour les nageoires, x côté, y le long, z travers. */
const tortue = () => {
  const c = new Corps();
  const demi = courbe([[0, 0.03], [0.07, 0.2], [0.22, 0.34], [0.42, 0.395], [0.62, 0.35], [0.82, 0.21], [0.95, 0.075], [1, 0.0]]);
  const dome = courbe([[0, 0.02], [0.12, 0.1], [0.35, 0.185], [0.55, 0.18], [0.8, 0.1], [1, 0.004]]);
  // Carapace en goutte, bord légèrement relevé et dentelé à l'arrière.
  c.voile(22, 18, (u, w) => {
    const s = u * 2 - 1, L = demi(w) * (1 + 0.025 * Math.sin(w * 40) * adouci(0.4, 0.8, w)), k = Math.max(0, 1 - s * s);
    return [s * L, dome(w) * k ** 0.62 + 0.012 * (1 - Math.min(1, Math.abs(s) * 9)) * k, 0.5 - w];
  }, (u, w) => [u * 2 - 1, w, 1, 0], false, false);
  c.voile(10, 10, (u, w) => { const s = u * 2 - 1; return [s * demi(w) * 0.985, -0.085 * Math.max(0, 1 - s ** 4) * Math.sin(Math.min(1, w * 1.05 + 0.08) * Math.PI) ** 0.5, 0.5 - w]; }, (u, w) => [u * 2 - 1, w, -1, 1], false, true);
  // Cou et tête, bec compris.
  const rt = courbe([[0, 0.085], [0.25, 0.075], [0.45, 0.072], [0.62, 0.088], [0.8, 0.07], [0.93, 0.036], [1, 0.004]]);
  c.voile(12, 12, (u, w) => {
    const a = u * Math.PI * 2, r = rt(w);
    return [Math.cos(a) * r * 0.92, Math.sin(a) * r * (0.92 + 0.1 * Math.sin(w * 3)) + 0.035 + 0.02 * w - 0.03 * adouci(0.8, 1, w), 0.4 + 0.36 * w];
  }, (u, w) => [Math.cos(u * Math.PI * 2), w, Math.sin(u * Math.PI * 2), 2], true);
  const aile = (s: number, base: V, dir: V, long: number, cordeF: (t: number) => number, part: number) => {
    for (const face of [1, -1]) c.voile(4, 11, (u, w) => {
      const l = cordeF(w), fl = 0.24 * w * w;
      const x = base[0] + dir[0] * long * w, z = base[2] + dir[2] * long * w - fl * long * (part === 3 ? 1 : 0.4) + (0.5 - u) * l;
      return [s * x, base[1] + face * 0.021 * Math.sin(Math.min(1, Math.max(0, u)) * Math.PI) * (1 - 0.8 * w), z];
    }, (u, w) => [s, w, face * (u + 0.01), part], false, s * face > 0);
  };
  const ca = courbe([[0, 0.13], [0.2, 0.17], [0.45, 0.165], [0.75, 0.115], [0.93, 0.05], [1, 0.004]]);
  const cr = courbe([[0, 0.09], [0.35, 0.13], [0.7, 0.15], [0.92, 0.09], [1, 0.01]]);
  for (const s of [-1, 1]) { aile(s, [0.24, 0.0, 0.27], [0.93, 0, 0.1], 0.66, ca, 3); aile(s, [0.15, -0.01, -0.32], [0.62, 0, -0.6], 0.3, cr, 4); }
  return c.geo();
};

/** Raie aigle : ailes en pointe, museau en bec, longue queue. Même usage de aV que la manta. */
const aigle = () => {
  const c = new Corps();
  const attaque = courbe([[0, 0.3], [0.1, 0.295], [0.2, 0.235], [0.42, 0.11], [0.68, -0.03], [0.88, -0.16], [1, -0.26]]);
  const fuite = courbe([[0, -0.33], [0.1, -0.29], [0.24, -0.2], [0.5, -0.135], [0.74, -0.15], [0.9, -0.21], [1, -0.27]]);
  const epais = (a: number) => 0.074 * Math.exp(-((a / 0.17) ** 2)) + 0.034 * (1 - a) ** 1.3 + 0.002;
  for (const face of [1, -1]) c.voile(32, 11, (u, w) => {
    const s = u * 2 - 1, a = Math.abs(s), av = attaque(a), ar = fuite(a), pr = Math.min(1, 2.8 * Math.sqrt(w) * (1 - w) ** 0.9);
    return [s * 1.1, epais(a) * pr * (face > 0 ? 1 : -0.6) + 0.03 * a, av + (ar - av) * w];
  }, (u, w) => [u * 2 - 1, w, face, 0], false, face < 0);
  const l = courbe([[0, 0.002], [0.12, 0.036], [0.3, 0.05], [0.55, 0.068], [1, 0.085]]), h = courbe([[0, 0.002], [0.1, 0.016], [0.3, 0.036], [0.55, 0.055], [1, 0.05]]);
  c.voile(14, 12, (u, w) => {
    const a = u * Math.PI * 2, s = Math.sin(a);
    return [Math.cos(a) * l(w), s * h(w) * (s > 0 ? 1 : 0.75) + 0.004 - 0.018 * (1 - w) ** 2, 0.5 - 0.34 * w];
  }, (u) => [Math.cos(u * Math.PI * 2) * 0.05, 0.12, Math.sin(u * Math.PI * 2) > -0.15 ? 1 : -1, 0], true);
  c.voile(5, 12, (u, w) => {
    const r = 0.011 * (1 - w) + 0.0014, a = u * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r + 0.008, -0.3 - 1.25 * w];
  }, (_u, w) => [0, w, 1, 2], true, true);
  return c.geo();
};

const SORTIE = /* glsl */ `
  vP = (modelMatrix * vec4(p, 1.)).xyz; vN = normalize(mat3(modelMatrix) * n); vV = aV; vO = position;
  vSol = soleilA(vP) * ombreSimple(vP + uSoleil * .4); baigner(vP, uCorps.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);`;
const TETE = `in vec4 aV; centroid out vec4 vV; centroid out vec3 vO; uniform vec3 uCorps;\n#define uPhase uCorps.x\n`;

const matManta = (eau: Uniformes, peau: number) => matiere(eau, TETE + /* glsl */ `
void main(){
  vec3 p = position, n = normal; float a = abs(aV.x), s = sign(aV.x);
  if (aV.w < .5) {
    // Le battement part de l'épaule et gagne la pointe avec retard ; un plané de temps en temps.
    float t = uTemps * 1.35 + uPhase, f = .62 + .38 * sin(uTemps * .23 + uPhase * 2.), o = t - a * 1.15 + aV.y * .55;
    float am = .40 * f, y = am * pow(a, 1.55) * sin(o) + .05 * a * a;
    float dy = am * (1.55 * pow(a, .55) * sin(o) - 1.15 * pow(a, 1.55) * cos(o)) / 1.12;
    float pente = clamp(dy, -.9, .9);
    p.x *= 1. - .16 * abs(y) * a; p.y += y;
    float cy = sqrt(1. - .45 * pente * pente); n = normalize(vec3(n.x * cy - s * pente * n.y, n.y * cy + s * pente * n.x, n.z - n.y * am * pow(a, 1.55) * cos(o) * .55 * 1.6));
  } else if (aV.w > 1.5) { p.x += sin(uTemps * .8 + uPhase - aV.y * 3.) * .05 * aV.y; p.y += sin(uTemps * 1.35 + uPhase - aV.y * 2.) * .03 * aV.y; }
  ${SORTIE}
}`, /* glsl */ `
centroid in vec4 vV; centroid in vec3 vO; uniform vec3 uCorps;
#define uPhase uCorps.x
uniform float uPeau;
void main(){
  vec3 V = uCam - vP; float d = length(V); V /= d; vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  float a = abs(vV.x); Relief B = relief(vO * 5. + uPhase, vec3(0., 1., 0.), .32);
  vec3 dos = vec3(.013, .018, .024) * (.7 + .6 * B.h), ventre = vec3(.62, .64, .62) * (.8 + .3 * B.h), alb;
  if (vV.w > 1.5) alb = dos;
  else if (vV.w > .5) alb = mix(dos, ventre * .5, .12);
  else if (vV.z > 0.) {
    // Épaulettes claires en crochet, tête sombre.
    vec2 q = vec2(abs(vO.x), vO.z); float e = q.y - .20 - .10 * sin(q.x * 6.) + (B.h - .5) * .05;
    float ep = adouci(.085, .02, abs(e)) * adouci(.09, .17, q.x) * adouci(.58, .30, q.x);
    alb = mix(dos, vec3(.24, .27, .28), ep * .8);
    alb = mix(alb, vec3(.2, .23, .24), adouci(.9, 1., a) * .5);
  } else {
    vec2 q = vec2(abs(vO.x), vO.z);
    // Ventre blanc, bord de fuite gris, taches propres à chaque raie, cinq fentes branchiales.
    alb = mix(ventre, dos * 2., adouci(.62, .98, max(vV.y * (.62 + .5 * a), a * .92) + (B.t - .5) * .25));
    vec2 g = vec2(vO.x + uPhase, vO.z) * 13.; vec2 h = hash22(floor(g)); float ta = adouci(.24, .16, length(fract(g) - .3 - .4 * h) * (1. + h.x)) * step(.72, h.y) * adouci(.34, .22, q.x) * adouci(.0, -.08, vO.z);
    alb = mix(alb, dos, ta);
    float f = fract((q.y - .02) / .052 - q.x * .8), br = adouci(.16, .06, abs(f - .5)) * adouci(.085, .10, q.x) * adouci(.215, .19, q.x) * step(.02, q.y) * step(q.y, .28);
    alb = mix(alb, dos, br * .85);
  }
  if (uPeau > .5) {
    // Raie aigle : dos ardoise semé de points et d'anneaux blancs, ventre blanc, museau sombre.
    alb = mix(vec3(.030, .042, .058), vec3(.055, .070, .088), B.h);
    if (vV.z < 0. && vV.w < 1.5) alb = mix(ventre, alb, adouci(.8, 1., max(vV.y, a)));
    else if (vV.w < 1.5) {
      vec2 g = vO.xz * 13.5 + uPhase; vec2 h = hash22(floor(g)); float l = length(fract(g) - .5 - (h - .5) * .35), an = step(.62, h.x);
      alb = mix(alb, vec3(.62, .66, .66), mix(adouci(.20, .13, l), adouci(.30, .25, l) * adouci(.13, .18, l), an) * adouci(.40, .30, vO.z) * adouci(1., .9, a));
      float o = length(vec2(vO.z - .385, vO.y - .012)); alb = mix(alb, vec3(.004), adouci(.012, .009, o) * step(.03, abs(vO.x)));
    }
  }
  vec3 sol = vSol * maille(vP); float s = dot(n, uSoleil), nl = max(s, 0.);
  vec3 c = alb * (sol * nl * .318 + ambiante(vP, n) * (vV.z < 0. ? 3. : 1.));
  // Pointes minces : la lumière passe un peu.
  c += vec3(.10, .12, .11) * sol * max(-s, 0.) * .16 * adouci(.45, 1., a);
  vec3 hh = normalize(uSoleil + V), R = reflect(-V, n); float fr = .03 + .5 * pow(1. - max(dot(n, V), 0.), 4.);
  c += sol * pow(max(dot(n, hh), 0.), 40.) * .10 * step(0., vV.z) + reflet(vP, R) * fr * .5;
  rendre(c);
}`, null, { uCorps: { value: new THREE.Vector3(0, 0, 1) }, uPeau: { value: peau } });

const matTortue = (eau: Uniformes) => matiere(eau, TETE + /* glsl */ `
void main(){
  vec3 p = position, n = normal; float t = uTemps * 1.15;
  if (aV.w > 2.5 && aV.w < 3.5) {
    // Vol sous-marin : la nageoire s'abaisse d'un coup, remonte lentement, en vrillant.
    float w = aV.y, o = t + .35 * sin(t), b = sin(o - w * .7), am = .62;
    float an = am * b * (.45 + .55 * w) + .05, x = abs(p.x) - .24, c = cos(an), s = sin(an);
    p.y += x * s; p.x = sign(p.x) * (.24 + x * c); p.z += x * .30 * sin(o + 1.1) ;
    float vr = .55 * cos(o - w * .7) * w; p.y += (position.z - .27 + .16 * w * w) * vr * .6;
    n = normalize(vec3(n.x * c - aV.x * n.y * s, n.y * c, n.z - vr * n.y));
  } else if (aV.w > 3.5) { p.y += sin(t * .5 + aV.x) * .06 * aV.y; p.x += aV.x * .03 * sin(t * .5) * aV.y; }
  else if (aV.w > 1.5) { p.x += sin(uTemps * .31) * .05 * aV.y; p.y += sin(uTemps * .43) * .03 * aV.y; }
  ${SORTIE}
}`, /* glsl */ `
centroid in vec4 vV; centroid in vec3 vO; uniform vec3 uCorps;
#define uPhase uCorps.x
/* Mosaïque d'écailles : distance au bord de la cellule. */
vec3 ecailles(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++){ vec2 o = vec2(x, y), h = hash22(i + o); float d = length(o + .5 + (h - .5) * .55 - f); if (d < a){ b = a; a = d; id = h.x; } else b = min(b, d); }
  return vec3(b - a, id, a); }
void main(){
  vec3 V = uCam - vP; float d = length(V); V /= d; vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  float pres = adouci(22., 4., d); vec3 alb; float poli = .25; vec3 bosse = vec3(0.);
  Relief B = relief(vO * 4., vec3(0., 1., 0.), .5);
  if (vV.w < .5) {
    // Treize grandes plaques : cinq au milieu, quatre de chaque côté, rayonnées d'ambre.
    vec2 q = vec2(abs(vO.x), vO.z); float a = 9., b = 9.; vec2 ce = vec2(0.);
    for (int i = 0; i < 9; i++){
      vec2 s = i < 5 ? vec2(0., .40 - .20 * float(i)) : vec2(.225 - .03 * float(i - 5), .27 - .185 * float(i - 5));
      vec2 e = (q - s) * (i < 5 ? vec2(1.18, 1.) : vec2(1., 1.)); float l = length(e); if (l < a){ b = a; a = l; ce = e; } else b = min(b, l); }
    if (i_bord(vV.x)) { }
    float j = adouci(.0, .022, b - a), ray = sin(atan(ce.y, ce.x) * 13. + a * 14. * (B.h - .3) + B.t * 16.) * .8;
    alb = mix(vec3(.075, .045, .018), vec3(.36, .20, .055), adouci(-.3, .8, ray + (B.h - .5) * 1.6) * adouci(.015, .11, a));
    alb = mix(vec3(.24, .20, .12), alb, .3 + .7 * j);
    alb = mix(alb, mix(vec3(.10, .06, .02), vec3(.40, .29, .12), step(.5, fract(vV.y * 13.))), adouci(.86, .93, abs(vV.x)) * .8);
    alb = mix(alb, vec3(.07, .12, .05), adouci(.55, .75, B.t) * .45); poli = .5; bosse = vec3(ce.x, 0., ce.y) * (1. - j) * -3.;
  } else if (vV.w < 1.5) alb = vec3(.58, .50, .31) * (.8 + .3 * B.h);
  else {
    vec2 q = vV.w < 2.5 ? vec2(atan(vV.z, vV.x) * 2.2, vV.y * 8.) : vec2(abs(vV.z) * 4.5, vV.y * (vV.w < 3.5 ? 13. : 7.));
    vec3 e = ecailles(q); float j = adouci(.03, .16, e.x);
    float bas = vV.w < 2.5 ? adouci(.1, -.5, vV.z) : step(vV.z, 0.) * .8;
    alb = mix(vec3(.34, .29, .18), mix(vec3(.085, .060, .032), vec3(.17, .11, .05), e.y), j * (1. - bas * .85));
    if (vV.w < 2.5) { float o = length(vec2((vO.z - .662) * 1.1, vO.y - .066)); alb = mix(alb, vec3(.012), adouci(.014, .010, o)); poli = mix(poli, 1., adouci(.014, .010, o)); }
  }
  n = normalize(n + bosse * pres);
  vec3 sol = vSol * maille(vP); float nl = max(dot(n, uSoleil), 0.);
  vec3 c = alb * (sol * nl * .318 + ambiante(vP, n) * 1.1), hh = normalize(uSoleil + V);
  c += sol * pow(max(dot(n, hh), 0.), 50.) * .22 * poli + reflet(vP, reflect(-V, n)) * poli * (.03 + .4 * pow(1. - max(dot(n, V), 0.), 5.));
  rendre(c);
}`.replace('    if (i_bord(vV.x)) { }\n', ''), null, { uCorps: { value: new THREE.Vector3(0, 0, 1) } });

interface Membre { m: THREE.Mesh; mat: THREE.ShaderMaterial; retard: number; cote: number; haut: number; phase: number }
interface Vol extends Route {
  membres: Membre[];
  /** Compagnie : chemin fait, allure du moment, et si elle est en route ou attend le nageur. */
  fait: number; vit: number; enRoute: boolean; pret: boolean;
  /** Sa route, tous les deux mètres, et l'endroit où en est le nageur. */
  bornes: THREE.Vector3[]; nageur: number; elan: number;
}
const AU_LOIN = 118;
/** Une compagnie entre par le côté, prend cette avance sur le nageur et règle son allure sur la sienne. */
const ENTREE = 20, AVANCE = 24;

export class Grands {
  private vols: Vol[] = [];
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private d = new THREE.Vector3();
  private m = new THREE.Matrix4();
  private haut = new THREE.Vector3();
  private tan = new THREE.Vector3();
  private t = 0;

  constructor(monde: Monde) {
    const { scene, eau } = monde, geos: Partial<Record<Espece, THREE.BufferGeometry>> = {}, q = monde.qualite.nom;
    const formes: Record<Espece, () => THREE.BufferGeometry> = { manta, aigle, tortue, ...CORPS };
    const groupe = (qui: Espece, n: number, taille: number, e: [number, number, number], petit?: number): Membre[] => {
      const geo = (geos[qui] ??= formes[qui]());
      if (!geo.boundingSphere) { geo.computeBoundingSphere(); geo.boundingSphere!.radius *= 1.25; }
      const k = petit ? n : q === 'basse' ? Math.ceil(n * 0.5) : q === 'moyenne' ? Math.ceil(n * 0.75) : n;
      return Array.from({ length: k }, (_, j) => {
        const mat = qui === 'manta' ? matManta(eau, 0) : qui === 'aigle' ? matManta(eau, 1) : qui === 'tortue' ? matTortue(eau) : matBete(eau, qui);
        const m = new THREE.Mesh(geo, mat), rang = Math.ceil(j / 2), cote = j % 2 ? 1 : -1, sur = Math.sin(j * 12.9898) * 0.5;
        // Les raies se comptent en envergure : leur modèle fait 2,2 m d'une pointe à l'autre.
        m.scale.setScalar((taille / (qui === 'manta' || qui === 'aigle' ? 2.2 : 1)) * (petit && j ? petit : 1 - 0.14 * Math.abs(sur)));
        m.visible = false;
        scene.add(m);
        mat.uniforms.uCorps.value.x = j * 1.7 + taille;
        return { m, mat, retard: rang * e[0] * (1 + 0.3 * sur), cote: rang * cote * e[1] * (1 + 0.3 * sur), haut: j ? e[2] * (petit ? 1 : Math.sin(j * 2.4)) : 0, phase: j * 2.1 };
      });
    };
    for (const r of routes()) this.vols.push({ ...r, membres: groupe(r.qui, r.n, r.taille, r.ecarts, r.petit), fait: 0, vit: r.allure, enRoute: !r.depart, pret: true, bornes: r.depart ? r.ligne.getSpacedPoints(Math.ceil(r.long / 2)) : [], nageur: 0, elan: 0 });
  }

  /** Où se trouve un membre du groupe à l'instant t. Faux si sa route est finie ou pas commencée. */
  private lieu(v: Vol, n: Membre, t: number, p: THREE.Vector3): boolean {
    let u = ((v.depart ? v.fait + (t - this.t) * v.vit : t * v.allure) - n.retard) / v.long;
    if (v.depart) { if (u < 0 || u > 1) return false; } else u -= Math.floor(u);
    v.ligne.getPointAt(u, p); v.ligne.getTangentAt(u, this.tan);
    const l = Math.hypot(this.tan.x, this.tan.z) || 1, e = n.cote * (1 + 0.22 * Math.sin(t * 0.13 + n.phase));
    p.x -= (this.tan.z / l) * e; p.z += (this.tan.x / l) * e;
    p.y = Math.min(-1.6, Math.max(p.y + n.haut + 0.35 * Math.sin(t * 0.31 + n.phase), fondDe(p.x, p.z) + 0.8 + gabarit(v.qui, v.taille)));
    return true;
  }

  /** La compagnie nage devant ; si le nageur s'arrête, elle s'éloigne, s'il file, elle se laisse dépasser. */
  private accompagner(v: Vol, dt: number, c: THREE.Vector3) {
    const e = v.depart!.distanceTo(c);
    if (!v.enRoute) {
      if (e > 70) v.pret = true;
      if (!v.pret || e > 12) return;
      v.enRoute = true; v.pret = false; v.fait = ENTREE; v.vit = v.allure * 1.4; v.elan = 0; v.nageur = NaN;
    }
    let s = 0, pres = Infinity;
    v.bornes.forEach((q, i) => { const k = q.distanceToSquared(c); if (k < pres) { pres = k; s = i; } });
    s *= v.long / (v.bornes.length - 1);
    if (Number.isNaN(v.nageur)) v.nageur = s;
    const pas = Math.min(1, dt * 1.6), avant = v.nageur;
    v.nageur += (s - avant) * Math.min(1, dt * 4);
    if (dt > 0) v.elan += ((v.nageur - avant) / dt - v.elan) * pas;
    const voulue = Math.max(0.85, Math.min(2.5, (v.elan + (AVANCE - v.fait + v.nageur) * 0.4) / v.allure)) * v.allure;
    v.vit += (voulue - v.vit) * pas;
    v.fait += v.vit * dt;
    if (v.fait > v.long + 40) v.enRoute = false;
    for (const n of v.membres) n.mat.uniforms.uCorps.value.x += (v.vit / v.allure - 1) * 0.9 * dt;
  }

  suivre(t: number, dt: number, c: THREE.Vector3) {
    const { a, b, d, m, haut } = this;
    this.t = t;
    for (const v of this.vols) {
      if (v.depart) this.accompagner(v, dt, c);
      const loin = !v.enRoute || v.c.distanceTo(c) > v.r + AU_LOIN;
      for (const n of v.membres) {
        n.m.visible = false;
        if (loin || !this.lieu(v, n, t, a) || !this.lieu(v, n, t + 0.4, b)) continue;
        const dist = a.distanceTo(c);
        if (dist > AU_LOIN) continue;
        if (!this.lieu(v, n, t + 1, d)) d.copy(b).multiplyScalar(2.5).addScaledVector(a, -1.5);
        // Virage : on s'incline vers l'intérieur et l'échine se courbe.
        const x1 = b.x - a.x, z1 = b.z - a.z, x2 = d.x - b.x, z2 = d.z - b.z, l1 = Math.hypot(x1, z1) || 1, l2 = Math.hypot(x2, z2) || 1;
        const tourne = Math.max(-0.6, Math.min(0.6, ((x2 * z1 - z2 * x1) / (l1 * l2)) * 2.6 / 0.7 * 0.5));
        haut.set((z1 / l1) * tourne, 1, (-x1 / l1) * tourne).normalize();
        // Le nez est vers +z : on regarde depuis l'arrière.
        m.lookAt(b, a, haut);
        n.m.position.copy(a);
        n.m.quaternion.setFromRotationMatrix(m);
        n.m.visible = true;
        const u = n.mat.uniforms.uCorps.value as THREE.Vector3;
        u.y = tourne * 0.28;
        u.z = (1 - adouci(AU_LOIN - 28, AU_LOIN - 4, dist)) * (v.depart ? adouci(0, 6, v.fait - n.retard) * (1 - adouci(v.long - 12, v.long - 1, v.fait - n.retard)) : 1);
      }
    }
  }
}
