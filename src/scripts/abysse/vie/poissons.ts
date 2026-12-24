/** Bancs de poissons : chaque poisson suit sa trajectoire, calculée entièrement dans le shader. */
import * as THREE from 'three';
import type { Monde } from '../monde';
import { SITES, fondDe } from '../plan';
import type { Portee } from './champ';
import { Corps, courbe } from './corps';
import { versMonde } from '../grotte';
import { LIEUX, degage, hasard } from './lieux';
import { matiere } from './lumiere';
import { devantOeil, hauteurVue, milieu } from './milieux';
import type { Uniformes } from '../matieres';

/** Un mètre de long, nez vers +z. aV : 0 corps ou 1 nageoire, hauteur (-1 ventre, 1 dos), le long (0 nez, 1 queue). */
export const poisson = (sections: number, cotes: number, trapu = 1): THREE.BufferGeometry => {
  const c = new Corps();
  const h = courbe([[0, 0.008], [0.06, 0.052], [0.18, 0.1], [0.36, 0.13], [0.55, 0.112], [0.74, 0.062], [0.86, 0.026], [0.92, 0.024]]);
  const l = courbe([[0, 0.006], [0.06, 0.03], [0.18, 0.052], [0.36, 0.062], [0.55, 0.05], [0.74, 0.026], [0.86, 0.01], [0.92, 0.006]]);
  c.voile(cotes, sections, (u, w) => {
    const t = 0.92 * w ** 1.15, a = u * Math.PI * 2 + Math.PI / 2, s = Math.sin(a), q = Math.cos(a);
    return [-q * l(t) * trapu ** 0.4, s * h(t) * trapu * (s < 0 ? 1.08 : 0.95) - 0.006, 0.5 - t];
  }, (u, w) => [0, Math.sin(u * Math.PI * 2 + Math.PI / 2), 0.92 * w ** 1.15, 0], true, true);
  const n = (p: [number, number, number], y: number, t: number) => c.pt(p, [1, y, t, 0]);
  // Queue fourchue.
  const q0 = n([0, 0.022, -0.4], 0.3, 0.9), q1 = n([0, -0.026, -0.4], -0.3, 0.9), q2 = n([0, 0.0, -0.475], 0, 0.97), q3 = n([0, 0.15 * trapu ** 0.5, -0.57], 1, 1.07), q4 = n([0, -0.15 * trapu ** 0.5, -0.57], -1, 1.07);
  c.tri(q0, q3, q2); c.tri(q1, q2, q4); c.tri(q0, q2, q1);
  if (cotes > 4) {
    const d = [n([0, 0.1 * trapu, 0.18], 0.7, 0.32), n([0, 0.19 * trapu, 0.07], 1.4, 0.43), n([0, 0.1 * trapu, -0.12], 0.7, 0.62), n([0, 0.12 * trapu, -0.13], 1.1, 0.63)];
    c.tri(d[0], d[1], d[2]); c.tri(d[1], d[3], d[2]);
    const v = [n([0, -0.1 * trapu, -0.02], -0.7, 0.52), n([0, -0.165 * trapu, -0.1], -1.4, 0.6), n([0, -0.05 * trapu, -0.24], -0.7, 0.74)];
    c.tri(v[0], v[2], v[1]);
    for (const s of [-1, 1]) c.tri(n([s * 0.05, -0.02, 0.24], 0, 0.26), n([s * 0.13, -0.075, 0.1], 0, 0.4), n([s * 0.05, -0.05, 0.2], 0, 0.3));
  }
  return c.geo();
};

export const PORTEE_ANCRES: Portee = { plein: 16, fin: 44, reste: 0.3 };

const NAGE = /* glsl */ `
in vec4 aV;
centroid out vec4 vV; flat out vec2 vI;
/* Silhouette selon le genre : poisson-ange haut et plat, barracuda en flèche. */
vec2 silhouette(float g){ return g < 2.5 ? vec2(1.) : g < 3.5 ? vec2(.72, 1.75) : g < 5.5 ? vec2(1.) : vec2(.62, .55); }
float genre = 0.;
/* Pose le poisson : la vague part de la tête et grandit vers la queue. */
void nager(vec3 ici, vec3 ap, float E, float rythme, float roulis, float ph){
  vec3 av = normalize(ap - ici + vec3(1e-4)); av.y *= .7; av = normalize(av);
  vec3 co = normalize(cross(vec3(0., 1., 0.), av)), ha = cross(av, co);
  float c = cos(roulis), s = sin(roulis); vec3 co2 = co * c + ha * s; ha = ha * c - co * s; co = co2;
  vec3 p = position, n = normal; float k = aV.z; p.xy *= silhouette(genre);
  float o = k * 5.2 - uTemps * rythme + ph * 6.28, am = .012 + .075 * k * k;
  p.x += sin(o) * am; n.z += n.x * (cos(o) * am * 5.2 + sin(o) * .15 * k) ;
  vP = ici + (co * p.x + ha * p.y + av * p.z) * E;
  vN = normalize(co * n.x + ha * n.y + av * n.z); vV = aV;
}`;

const ECAILLES = /* glsl */ `
centroid in vec4 vV; flat in vec2 vI;
void main(){
  vec3 V = uCam - vP; float d = length(V); V /= d; vec3 n = normalize(vN); if (dot(n, V) < 0. && vV.x > .5) n = -n;
  float y = vV.y, t = vV.z, pres = adouci(16., 3., d);
  vec3 dos, flanc, trait; float miroir = .75;
  if (vI.x < .5) { dos = vec3(.035, .075, .085); flanc = vec3(.20, .25, .26); trait = flanc; }
  else if (vI.x < 1.5) { dos = vec3(.03, .10, .20); flanc = vec3(.16, .23, .29); trait = vec3(.95, .62, .04); }
  else if (vI.x < 2.5) { dos = vec3(.85, .16, .03); flanc = vec3(.95, .30, .10); trait = vec3(.75, .10, .28); miroir = .12; }
  else if (vI.x < 3.5) { dos = vec3(.88, .50, .02); flanc = vec3(.92, .62, .05); trait = vec3(.012); miroir = .08; }
  else if (vI.x < 4.5) { dos = vec3(.42, .05, .40); flanc = vec3(.88, .22, .46); trait = vec3(.95, .60, .12); miroir = .16; }
  else if (vI.x < 5.5) { dos = vec3(.36, .19, .02); flanc = vec3(.80, .50, .10); trait = vec3(.95, .72, .20); miroir = .45; }
  else { dos = vec3(.045, .065, .070); flanc = vec3(.30, .34, .34); trait = flanc; }
  // Dos sombre, flanc argenté, ventre clair : invisible d'en haut comme d'en bas.
  vec3 alb = mix(flanc, dos, adouci(.25, .62, y)); alb = mix(alb, vec3(.42), adouci(-.45, -.95, y) * .7);
  if (vI.x < 2.5 || vI.x > 3.5) alb = mix(alb, trait, adouci(.13, .05, abs(y - .32)) * step(.12, t) * .9);
  if (vI.x > .5 && vI.x < 5.5) alb = mix(alb, vI.x > 2.5 && vI.x < 3.5 ? flanc : trait, adouci(.86, .93, t));
  // Trois bandes noires sur l'ange ; des chevrons sur le dos du barracuda.
  if (vI.x > 2.5 && vI.x < 3.5 && vV.x < .5) alb = mix(alb, vec3(.010), max(max(adouci(.030, .018, abs(t - .105)), adouci(.050, .036, abs(t - .40))), adouci(.040, .028, abs(t - .72))));
  if (vI.x > 5.5) alb = mix(alb, dos, adouci(.30, .20, abs(fract(t * 17. - abs(y) * .7) - .5)) * step(-.25, y) * step(.2, t) * .8);
  float ec = sin(t * 150. + y * 9.) * sin(y * 22. - t * 40.) * pres; alb *= 1. + .14 * ec;
  if (vV.x > .5) { alb = mix(vI.x < .5 ? vec3(.16, .19, .19) : trait, alb, .25); miroir *= .15; }
  // Ouïe et œil.
  alb *= 1. - .4 * adouci(.018, .0, abs(t - .215 - .03 * y * y)) * pres * step(vV.x, .5);
  vec2 e = vec2((t - .085) * 1.05, y * .062 - .012); float r = length(e);
  if (vV.x < .5) { alb = mix(alb, vec3(.8, .78, .6), adouci(.026, .022, r)); alb = mix(alb, vec3(.01), adouci(.017, .013, r)); miroir *= adouci(.02, .03, r); }
  vec3 sol = vSol * maille(vP); float nl = max(dot(n, uSoleil), 0.);
  vec3 c = alb * (sol * (nl * .85 + .08) * .318 + ambiante(vP, n) * 1.1);
  if (vV.x > .5) c += alb * sol * .1 * adouci(0., 1., dot(-V, uSoleil));
  // L'argent : le flanc renvoie l'eau claire et, un instant, le soleil.
  vec3 R = reflect(-V, normalize(n + vec3(0., .06 * ec, 0.))); float dosseul = adouci(.75, .2, y);
  c += miroir * dosseul * (reflet(vP, R) * .5 + sol * (pow(max(dot(R, uSoleil), 0.), 14.) * .9 + pow(max(dot(R, uSoleil), 0.), 3.) * .09));
  rendre(c);
}`;

/** Petits poissons de récif, attachés à une colonie de coraux (semés avec la flore). */
export const matiereAncres = (eau: Uniformes) => matiere(eau, /* glsl */ `
in vec4 iA; in vec4 iB; in vec4 iC;
${NAGE}
vec3 lieu(float t){
  float a = iA.w, v = .22 + .12 * iB.w;
  // Chacun tourne autour de son poste, avec de brusques écarts.
  vec3 q = vec3(sin(t * v * 2.1 + a) + .5 * sin(t * v * 3.7 + a * 5.), .55 * sin(t * v * 1.7 + a * 3.), cos(t * v * 1.9 + a * 2.) + .5 * cos(t * v * 3.1 + a * 7.));
  vec3 p = iA.xyz + q * (.35 + .4 * iB.w) + courant(iA.xz) * .25;
  vec3 e = p - uCam; float d = length(e); return p + e / d * 1.4 * exp(-d * d * .5);
}
void main(){
  float g = garde(iA.xyz, iB.y); vec3 p = lieu(uTemps); genre = iB.z;
  nager(p, lieu(uTemps + .12), iB.x * g, 11. + 4. * iB.w, 0., iB.w); vI = vec2(iB.z, iB.w);
  vSol = soleilA(vP) * ombreSimple(vP); baigner(vP);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, ECAILLES, PORTEE_ANCRES);

interface Rade { x: number; y: number; z: number; genre: number; n: number; forme: [number, number, number, number]; vitesse: number; taille: number; d: number; pris: boolean }

/** Les bancs du monde. Quelques-uns seulement existent à la fois : les plus proches de la caméra. */
export class Bancs {
  private rades: Rade[] = [];
  private bancs: { proche: THREE.Mesh; loin: THREE.Mesh; mat: THREE.ShaderMaterial; r: Rade | null }[] = [];

  constructor(monde: Monde) {
    const { scene, eau, qualite } = monde;
    LIEUX.forEach((l, i) => {
      // Les écoles du lieu, posées devant l'œil de l'affiche ; celle de Pétra tourne dans le lac.
      if (l.id === 'petra') { const [x, z] = versMonde(-9, 60); this.rade(x, -6.4, z, 0, 420, [2.6, 3.6, 4, 1], 1.7, 0.36); }
      for (const e of milieu(l).ecoles) {
        const [x, z] = devantOeil(l, e.f, e.c * e.f * l.m), h = e.forme[2] * 0.6;
        this.rade(x, Math.min(-2.5 - h, Math.max(hauteurVue(l, e.f, e.v), fondDe(x, z) + h + 1)), z, e.genre, e.n, e.forme, e.allure, e.taille);
      }
      // Un ruban qui file derrière la merveille, un autre à mi-chemin de la suivante.
      const E = l.tour + 17, b = l.cap + degage(l, Math.PI + (i % 2 ? -0.5 : 0.5), E, 14), g = milieu(l).hotes[0] === 5 ? 5 : 1;
      this.rade(l.x + Math.sin(b) * E, l.y + 13, l.z + Math.cos(b) * E, g, 360, [16, 5, 4, 0.42], 2.1, 0.44);
      const n = SITES[i + 1];
      // Vers Pétra, il croise devant la gorge.
      if (n) this.rade((l.x + n.x) / 2 + (n.id === 'petra' ? 22 : 0), Math.max((l.y + n.y) / 2 + 11, -20), (l.z + n.z) / 2, i % 2, 420, [11, 6, 5, 0.55], 1.9, 0.38);
    });
    const max = Math.ceil(640 * Math.max(qualite.vie, 0.4)), r = hasard(404), t = new Float32Array(max * 4).map(() => r());
    const graines = new THREE.InstancedBufferAttribute(t, 4);
    const inst = (g: THREE.BufferGeometry) => {
      const i = new THREE.InstancedBufferGeometry();
      i.index = g.index;
      for (const [k, a] of Object.entries(g.attributes)) i.setAttribute(k, a);
      i.setAttribute('iS', graines);
      return i;
    };
    const pres = poisson(7, 6), loin = poisson(3, 4);
    for (let k = 0; k < 5; k++) {
      const mat = matiere(eau, /* glsl */ `
in vec4 iS;
uniform vec3 uCentre; uniform vec4 uForme; uniform vec3 uNage;
${NAGE}
float angle;
vec3 lieu(float t){
  float R = uForme.x, plein = step(.95, uForme.w), souffle = 1. + .22 * sin(t * .17 + uCentre.x);
  float r = max(R + uForme.y * (sqrt(iS.y) - .62) * souffle, .7);
  // La boule garde la même allure partout ; le ruban tourne d'un bloc et ondule.
  float a = iS.x * 6.2832 * uForme.w + t * uNage.x / mix(R, r, plein); angle = a;
  float h = uForme.z * (iS.z - .5) * mix(.35 + .65 * sin(3.1416 * iS.x), 1.15 - .1 * r, plein) * (2. - souffle);
  float serre = mix(sin(3.1416 * iS.x) * .75 + .25, 1., plein); r = mix(R + (r - R) * serre, r, plein);
  vec3 p = vec3(cos(a) * r, h + (1. - .5 * plein) * (1.3 * sin(a * 2. + t * .11) + .6 * sin(a * 3. - t * .23)), sin(a) * r);
  p.xz *= 1. + (1. - plein) * vec2(.35 * sin(a * 1.0 + uCentre.z), .2 * cos(a * 2.));
  p += .22 * vec3(sin(t * (.6 + iS.w) + iS.x * 40.), sin(t * (.5 + iS.y) + iS.z * 40.), cos(t * (.7 + iS.z) + iS.w * 40.));
  p += uCentre;
  // On s'approche : le banc s'ouvre.
  vec3 e = p - uCam; float d = length(e);
  return p + e / max(d, .1) * 4.2 * exp(-d * d * .045);
}
void main(){
  vec3 p = lieu(uTemps), q = lieu(uTemps + .15); lieu(uTemps); float a = angle;
  // Un frisson parcourt le banc : les flancs basculent et s'allument l'un après l'autre.
  float eclair = pow(max(sin(a * 2. - uTemps * .9 + iS.z * 1.2), 0.), 10.) + step(.985, sin(uTemps * .7 + iS.w * 300.)) ;
  float g = adouci(94., 78., distance(p, uCam)); genre = uNage.z;
  nager(p, q, uNage.y * (.75 + .5 * iS.w) * g, 9. + 3. * iS.y, (iS.z - .5) * .5 - .9 * eclair, iS.y); vI = vec2(uNage.z, iS.w);
  vSol = soleilA(vP); baigner(vP);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, ECAILLES, null, { uCentre: { value: new THREE.Vector3() }, uForme: { value: new THREE.Vector4() }, uNage: { value: new THREE.Vector3() } });
      const [a, b] = [new THREE.Mesh(inst(pres), mat), new THREE.Mesh(inst(loin), mat)];
      for (const m of [a, b]) {
        m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);
        m.visible = false;
        scene.add(m);
      }
      this.bancs.push({ proche: a, loin: b, mat, r: null });
    }
    this.part = qualite.vie;
  }
  private part: number;

  private rade(x: number, y: number, z: number, genre: number, n: number, forme: [number, number, number, number], vitesse: number, taille: number) {
    this.rades.push({ x, y: Math.min(y, -6), z, genre, n, forme, vitesse, taille, d: 0, pris: false });
  }

  suivre(c: THREE.Vector3) {
    for (const r of this.rades) r.d = Math.hypot(r.x - c.x, r.z - c.z);
    for (const b of this.bancs) {
      if (b.r && b.r.d > 125) { b.r.pris = false; b.r = null; }
      if (!b.r) {
        let m: Rade | null = null;
        for (const r of this.rades) if (!r.pris && r.d < 118 && (!m || r.d < m.d)) m = r;
        if (m) {
          b.r = m; m.pris = true;
          const u = b.mat.uniforms;
          u.uCentre.value.set(m.x, m.y, m.z); u.uForme.value.set(...m.forme); u.uNage.value.set(m.vitesse, m.taille, m.genre);
          const n = Math.ceil(m.n * Math.max(this.part, 0.3));
          for (const q of [b.proche, b.loin]) {
            q.position.set(m.x, m.y, m.z); q.updateMatrixWorld();
            q.geometry.boundingSphere!.radius = m.forme[0] * 1.4 + m.forme[1] + 4;
            (q.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
          }
        }
      }
      const pres = !!b.r && this.part > 0.3 && b.r.d - b.r.forme[0] < 9;
      b.proche.visible = !!b.r && pres; b.loin.visible = !!b.r && !pres;
    }
  }
}
