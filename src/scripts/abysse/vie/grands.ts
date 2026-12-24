/** Les grands nageurs : raies manta, tortue, baleine. Modelés par sections, animés dans le shader. */
import * as THREE from 'three';
import type { Uniformes } from '../matieres';
import type { Monde } from '../monde';
import { adouci, fondDe } from '../plan';
import { Corps, courbe, type V } from './corps';
import { large, versMonde } from '../grotte';
import { type Lieu, bois, degage, proche } from './lieux';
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

/** Baleine à bosse, un mètre étalon. aV : x travers, y le long, z haut, w partie (0 corps, 1 pectorale, 2 caudale). */
const baleine = () => {
  const c = new Corps();
  const h = courbe([[0, 0.012], [0.06, 0.042], [0.2, 0.085], [0.36, 0.1], [0.55, 0.078], [0.75, 0.042], [0.9, 0.019], [1, 0.008]]);
  c.voile(16, 22, (u, w) => {
    const a = u * Math.PI * 2, s = Math.sin(a), r = h(w), gorge = s < 0 ? 1 + 0.32 * Math.exp(-(((w - 0.22) / 0.16) ** 2)) : 0.86;
    const bosse = 0.022 * Math.exp(-(((w - 0.66) / 0.03) ** 2)) * Math.max(0, s) ** 6;
    return [Math.cos(a) * r * 0.95, s * r * gorge + bosse + 0.012 * w, 0.5 - w];
  }, (u, w) => [Math.cos(u * Math.PI * 2), w, Math.sin(u * Math.PI * 2), 0], true);
  const cp = courbe([[0, 0.05], [0.3, 0.062], [0.7, 0.045], [1, 0.006]]);
  for (const s of [-1, 1]) for (const f of [1, -1]) {
    c.voile(3, 9, (u, w) => [s * (0.075 + 0.2 * w), -0.045 - 0.075 * w + f * 0.007 * Math.sin(u * Math.PI) * (1 - 0.7 * w), 0.235 - 0.16 * w * w + (0.5 - u) * cp(w) + 0.004 * Math.sin(w * 32)], (u, w) => [s, w, u, 1], false, s * f > 0);
    c.voile(3, 7, (u, w) => [s * 0.155 * w, 0.012 + f * 0.005 * Math.sin(u * Math.PI) * (1 - w), -0.485 - 0.05 * w ** 1.4 + 0.02 * Math.sin(w * 3.1) + (0.5 - u) * (0.062 * (1 - w) ** 0.7 + 0.004)], (u, w) => [s, w, u, 2], false, s * f > 0);
  }
  return c.geo();
};

const SORTIE = /* glsl */ `
  vP = (modelMatrix * vec4(p, 1.)).xyz; vN = normalize(mat3(modelMatrix) * n); vV = aV; vO = position;
  vSol = soleilA(vP) * ombreSimple(vP + uSoleil * .4); baigner(vP);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);`;
const TETE = `in vec4 aV; centroid out vec4 vV; centroid out vec3 vO; uniform float uPhase;\n`;

const matManta = (eau: Uniformes, phase: number) => matiere(eau, TETE + /* glsl */ `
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
centroid in vec4 vV; centroid in vec3 vO; uniform float uPhase;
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
  vec3 sol = vSol * maille(vP); float s = dot(n, uSoleil), nl = max(s, 0.);
  vec3 c = alb * (sol * nl * .318 + ambiante(vP, n) * (vV.z < 0. ? 2.6 : 1.));
  // Pointes minces : la lumière passe un peu.
  c += vec3(.10, .12, .11) * sol * max(-s, 0.) * .16 * adouci(.45, 1., a);
  vec3 hh = normalize(uSoleil + V), R = reflect(-V, n); float fr = .03 + .5 * pow(1. - max(dot(n, V), 0.), 4.);
  c += sol * pow(max(dot(n, hh), 0.), 40.) * .10 * step(0., vV.z) + reflet(vP, R) * fr * .5;
  rendre(c);
}`, null, { uPhase: { value: phase } });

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
centroid in vec4 vV; centroid in vec3 vO; uniform float uPhase;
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
}`.replace('    if (i_bord(vV.x)) { }\n', ''), null, { uPhase: { value: 0 } });

const matBaleine = (eau: Uniformes) => matiere(eau, TETE + /* glsl */ `
void main(){
  vec3 p = position, n = normal; float k = .5 - p.z, o = uTemps * .75 - k * 3.2, am = .055 * k * k;
  p.y += sin(o) * am; n.z += n.y * cos(o) * am * -3.2;
  if (aV.w > .5 && aV.w < 1.5) p.y += sin(uTemps * .4 + 1.) * .05 * aV.y;
  if (aV.w > 1.5) p.y += sin(o - .7) * .02 * aV.y;
  ${SORTIE}
}`, /* glsl */ `
centroid in vec4 vV; centroid in vec3 vO; uniform float uPhase;
void main(){
  vec3 V = normalize(uCam - vP), n = normalize(vN); if (!gl_FrontFacing) n = -n;
  Relief B = relief(vO * 9., vec3(0., 1., 0.), .3);
  vec3 alb = mix(vec3(.030, .038, .046), vec3(.075, .085, .09), B.t);
  if (vV.w < .5) { float g = adouci(-.15, -.6, vV.z) * adouci(.6, .3, vV.y); alb = mix(alb, vec3(.42, .44, .43) * (.65 + .35 * sin(atan(vV.x, -vV.z) * 26.)), g * .8); }
  else if (vV.w < 1.5) alb = mix(alb, vec3(.5), .55 + .3 * B.t);
  float nl = max(dot(n, uSoleil), 0.);
  rendre(alb * (vSol * maille(vP) * nl * .318 + ambiante(vP, n) * 1.1));
}`, null, { uPhase: { value: 0 } });

interface Nageur {
  m: THREE.Mesh; mat: THREE.ShaderMaterial;
  /** Boucle : direction et distance de son centre depuis la merveille, rayon, hauteur, allure (m/s), taille (m). */
  cote: number; loin: number; rayon: number; haut: number; allure: number; phase: number; lacet: number;
  chez: Lieu | null; y: number; cap: number;
}

export class Grands {
  private nageurs: Nageur[] = [];
  private baleine: THREE.Mesh;
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private m = new THREE.Matrix4();
  private haut = new THREE.Vector3();
  private tour = -1;
  private route = new THREE.Vector4();

  constructor(monde: Monde) {
    const { scene, eau } = monde, gm = manta(), gt = tortue();
    const ajoute = (g: THREE.BufferGeometry, mat: THREE.ShaderMaterial, taille: number, reste: Omit<Nageur, 'm' | 'mat' | 'chez' | 'y' | 'cap'>) => {
      const m = new THREE.Mesh(g, mat);
      m.scale.setScalar(taille);
      scene.add(m);
      this.nageurs.push({ m, mat, ...reste, chez: null, y: 0, cap: 0 });
    };
    for (const g of [gm, gt]) { g.computeBoundingSphere(); g.boundingSphere!.radius *= 1.25; }
    ajoute(gm, matManta(eau, 0), 2.5, { cote: 2.75, loin: 8, rayon: 17, haut: 15, allure: 1.5, phase: 0.6, lacet: 0.3 });
    ajoute(gm, matManta(eau, 2.4), 2.1, { cote: -1.75, loin: 16, rayon: 14, haut: 11.5, allure: -1.35, phase: 2.2, lacet: 0.4 });
    if (monde.qualite.nom !== 'basse') ajoute(gm, matManta(eau, 4.3), 2.8, { cote: 1.7, loin: 24, rayon: 16, haut: 16, allure: 1.4, phase: 4.1, lacet: 0.35 });
    ajoute(gt, matTortue(eau), 1.25, { cote: 1.55, loin: 14, rayon: 8, haut: 4, allure: 0.75, phase: 1, lacet: 0.5 });
    const g = baleine();
    g.computeBoundingSphere();
    this.baleine = new THREE.Mesh(g, matBaleine(eau));
    this.baleine.scale.setScalar(15);
    this.baleine.visible = false;
    scene.add(this.baleine);
  }

  /** Point de la boucle au temps t. Une rosace douce, pas un cercle de manège. */
  private lieu(n: Nageur, l: Lieu, t: number, v: THREE.Vector3) {
    const a = n.phase + (t * n.allure) / n.rayon, c = l.cap + n.cap, D = l.tour + n.loin;
    const r = n.rayon * (1 + n.lacet * 0.5 * Math.sin(a * 2 + n.phase) + 0.14 * Math.sin(a * 3));
    // La tortue de Pétra habite la salle, entre la gorge et la façade.
    if (l.id === 'petra' && n.haut < 8) { const [x, z] = versMonde(2, 52); return v.set(x + Math.cos(a) * r, 0, z + Math.sin(a) * r); }
    return v.set(l.x + Math.sin(c) * D + Math.cos(a) * r, 0, l.z + Math.cos(c) * D + Math.sin(a) * r);
  }
  private altitude(n: Nageur, l: Lieu, x: number, z: number, t: number) {
    if (l.id === 'petra' && n.haut < 8) return -6 + 1.6 * Math.sin(t * 0.13);
    const h = n.haut;
    return Math.min(-4, Math.max(l.y + h + 2.2 * Math.sin(t * 0.13 + n.phase * 3), fondDe(x, z) + 3 + (n.haut > 8 ? 13 * bois(x, z) : 0)));
  }

  suivre(t: number, dt: number, c: THREE.Vector3) {
    const pres = proche(c.x, c.z), { a, b, m, haut } = this;
    for (const n of this.nageurs) {
      // On ne change de merveille que hors de vue.
      const neuf = !n.chez || (n.chez !== pres && n.m.position.distanceTo(c) > 90);
      if (neuf) { n.chez = pres; n.cap = degage(pres, n.cote, pres.tour + n.loin, n.rayon * 0.8); }
      const l = n.chez!;
      this.lieu(n, l, t, a); this.lieu(n, l, t + 0.6, b);
      const y = this.altitude(n, l, a.x, a.z, t);
      const avant = n.y;
      n.y = neuf ? y : n.y + (y - n.y) * (1 - Math.exp(-dt * 0.55));
      const monte = neuf || dt < 1e-4 ? 0 : Math.max(-0.5, Math.min(0.5, (n.y - avant) / dt));
      // Virage : inclinaison vers l'intérieur.
      const x1 = b.x - a.x, z1 = b.z - a.z;
      this.lieu(n, l, t + 1.2, haut);
      const tourne = Math.max(-0.7, Math.min(0.7, ((haut.x - b.x) * z1 - (haut.z - b.z) * x1) * 1.6));
      const lo = Math.hypot(x1, z1) || 1;
      haut.set((z1 / lo) * tourne, 1, (-x1 / lo) * tourne).normalize();
      a.y = n.y; b.y = n.y - monte * 0.6;
      // Le nez est vers +z : on regarde depuis l'arrière.
      m.lookAt(b.set(2 * a.x - b.x, b.y, 2 * a.z - b.z).negate().addScaledVector(a, 2), a, haut);
      n.m.position.copy(a);
      n.m.quaternion.setFromRotationMatrix(m);
      n.m.visible = a.distanceToSquared(c) < 12000;
    }
    this.passage(t, c);
  }

  /** La baleine : toutes les quatre minutes, au loin, presque une ombre. */
  private passage(t: number, c: THREE.Vector3) {
    const T = 240, d = (t + 212) % T, k = Math.floor((t + 212) / T), o = this.baleine;
    o.visible = d < 78;
    if (!o.visible) return;
    if (k !== this.tour) {
      this.tour = k;
      // Seize routes possibles autour de la caméra ; on garde celle qui a le plus d'eau sous elle.
      let m = Infinity;
      for (let q = 0; q < 16; q++) {
        const a = k * 2.399 + q * 0.3927, x = c.x + Math.sin(a) * 52, z = c.z + Math.cos(a) * 52, dx = Math.cos(a), dz = -Math.sin(a);
        let h = -99;
        for (let s = -80; s <= 80; s += 10) h = Math.max(h, (large(x + dx * s, z + dz * s) < 4 ? 8 : fondDe(x + dx * s, z + dz * s)) + Math.max(0, Math.abs(s) - 50) * -0.15);
        if (h < m) { m = h; this.route.set(x, z, dx, dz); }
      }
    }
    const r = this.route, s = (d - 39) * 2.3;
    o.position.set(r.x + r.z * s, -8.5 + 1.2 * Math.sin(t * 0.11), r.y + r.w * s);
    o.rotation.set(0.05 * Math.cos(t * 0.11), Math.atan2(r.z, r.w), 0.06);
  }
}
export type { Lieu };
