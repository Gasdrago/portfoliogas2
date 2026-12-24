/** Requins, dauphins, baleines : des corps en sections et des nageoires profilées, une seule matière pour toutes les peaux. */
import * as THREE from 'three';
import type { Uniformes } from '../matieres';
import { Corps, courbe, type V } from './corps';
import { matiere } from './lumiere';

type C = [number, number][];
/** Corps d'un mètre, nez en z = 0,5. aV : partie (0 corps, 1 dorsale, 2 pectorale, 3 caudale, 4 marteau), le long, haut ou corde, travers. */
const tronc = (c: Corps, nu: number, nv: number, long: number, haut: C, bas: C, large: C, axe: C = [[0, 0], [1, 0]]) => {
  const h = courbe(haut), b = courbe(bas), l = courbe(large), y = courbe(axe);
  c.voile(nu, nv, (u, w) => {
    const t = w ** 1.35, a = u * Math.PI * 2, s = Math.sin(a);
    return [Math.cos(a) * l(t), y(t) + s * (s > 0 ? h(t) : b(t)), 0.5 - long * t];
  }, (u, w) => [0, w ** 1.35, Math.sin(u * Math.PI * 2), Math.cos(u * Math.PI * 2)], true);
};
interface Aile {
  /** Attache du bord d'attaque, direction de l'envergure, longueur. */
  o: V; d: V; l: number;
  /** Bord d'attaque et bord de fuite le long de l'envergure, en recul depuis l'attache. */
  av: C; ar: C;
  /** Épaisseur et normale. */
  e: number; n: V; part: number; nu?: number; nv?: number; ride?: number;
}
const aile = (c: Corps, a: Aile, cotes: number[] = [1]) => {
  const av = courbe(a.av), ar = courbe(a.ar);
  for (const s of cotes) for (const f of [1, -1]) c.voile(a.nu ?? 5, a.nv ?? 9, (u, w) => {
    const g = -av(w) + (a.ride ?? 0) * Math.sin(w * 44) * (1 - u) ** 3 * w, z = a.o[2] + g + (-ar(w) - g) * u, p = f * a.e * 2.6 * Math.sqrt(u) * (1 - u) ** 0.9 * (1 - 0.86 * w);
    return [s * (a.o[0] + a.d[0] * a.l * w + a.n[0] * p), a.o[1] + a.d[1] * a.l * w + a.n[1] * p, z + a.d[2] * a.l * w];
  }, (u, w) => [a.part, w, u, s * f], false);
};

const requinBaleine = () => {
  const c = new Corps();
  tronc(c, 34, 40, 0.93,
    [[0, 0.001], [0.006, 0.011], [0.03, 0.024], [0.1, 0.045], [0.25, 0.074], [0.42, 0.084], [0.6, 0.062], [0.8, 0.031], [0.92, 0.017], [1, 0.008]],
    [[0, 0.001], [0.006, 0.013], [0.03, 0.03], [0.1, 0.052], [0.25, 0.076], [0.42, 0.077], [0.6, 0.054], [0.8, 0.026], [0.92, 0.014], [1, 0.008]],
    [[0, 0.004], [0.006, 0.058], [0.03, 0.079], [0.09, 0.089], [0.2, 0.095], [0.42, 0.085], [0.6, 0.056], [0.8, 0.032], [0.92, 0.022], [1, 0.006]]);
  aile(c, { o: [0, 0.066, -0.03], d: [0, 1, 0], l: 0.1, av: [[0, 0], [0.5, 0.055], [1, 0.115]], ar: [[0, 0.12], [0.5, 0.105], [1, 0.13]], e: 0.009, n: [1, 0, 0], part: 1 });
  aile(c, { o: [0, 0.026, -0.235], d: [0, 1, 0], l: 0.04, av: [[0, 0], [1, 0.045]], ar: [[0, 0.055], [1, 0.055]], e: 0.004, n: [1, 0, 0], part: 1, nv: 5 });
  aile(c, { o: [0, -0.022, -0.25], d: [0, -1, 0], l: 0.032, av: [[0, 0], [1, 0.04]], ar: [[0, 0.045], [1, 0.047]], e: 0.004, n: [1, 0, 0], part: 1, nv: 5 });
  aile(c, { o: [0.072, -0.042, 0.215], d: [0.93, -0.36, 0], l: 0.19, av: [[0, 0], [0.5, 0.045], [1, 0.135]], ar: [[0, 0.1], [0.5, 0.115], [1, 0.15]], e: 0.011, n: [0.36, 0.93, 0], part: 2 }, [1, -1]);
  aile(c, { o: [0.04, -0.05, -0.1], d: [0.7, -0.71, 0], l: 0.05, av: [[0, 0], [1, 0.04]], ar: [[0, 0.055], [1, 0.055]], e: 0.004, n: [0.7, 0.7, 0], part: 2, nv: 5 }, [1, -1]);
  aile(c, { o: [0, 0, -0.375], d: [0, 1, 0], l: 0.2, av: [[0, 0], [0.4, 0.05], [1, 0.155]], ar: [[0, 0.06], [0.3, 0.075], [1, 0.17]], e: 0.009, n: [1, 0, 0], part: 3 });
  aile(c, { o: [0, 0.004, -0.375], d: [0, -1, 0], l: 0.115, av: [[0, 0], [1, 0.085]], ar: [[0, 0.06], [0.5, 0.07], [1, 0.1]], e: 0.008, n: [1, 0, 0], part: 3 });
  return c.geo();
};

const marteau = () => {
  const c = new Corps();
  tronc(c, 22, 28, 0.9,
    [[0, 0.002], [0.03, 0.02], [0.1, 0.044], [0.25, 0.07], [0.38, 0.076], [0.6, 0.053], [0.8, 0.025], [0.92, 0.013], [1, 0.006]],
    [[0, 0.002], [0.03, 0.018], [0.1, 0.038], [0.25, 0.06], [0.4, 0.062], [0.6, 0.044], [0.8, 0.02], [0.92, 0.011], [1, 0.006]],
    [[0, 0.02], [0.05, 0.04], [0.1, 0.045], [0.25, 0.058], [0.4, 0.058], [0.6, 0.041], [0.8, 0.018], [0.92, 0.01], [1, 0.003]]);
  // Le marteau : une aile épaisse, à peine échancrée au milieu, un œil à chaque bout.
  const av = courbe([[0, 0.505], [0.2, 0.51], [0.5, 0.5], [0.85, 0.478], [1, 0.458]]), ar = courbe([[0, 0.4], [0.35, 0.422], [0.8, 0.43], [1, 0.438]]);
  for (const f of [1, -1]) c.voile(20, 8, (u, w) => {
    const s = u * 2 - 1, a = Math.abs(s), g = av(a), p = 2.4 * Math.sqrt(w) * (1 - w) ** 0.8 * Math.sqrt(1 - a ** 10);
    return [s * 0.142, 0.004 + f * p * (0.015 * (1 - a) ** 0.6 + 0.009), g + (ar(a) - g) * w];
  }, (u, w) => [4, w, f, u * 2 - 1]);
  aile(c, { o: [0, 0.058, 0.185], d: [0, 1, 0], l: 0.155, av: [[0, 0], [0.5, 0.055], [1, 0.135]], ar: [[0, 0.115], [0.45, 0.1], [1, 0.145]], e: 0.008, n: [1, 0, 0], part: 1 });
  aile(c, { o: [0, 0.021, -0.225], d: [0, 1, 0], l: 0.026, av: [[0, 0], [1, 0.035]], ar: [[0, 0.04], [1, 0.05]], e: 0.003, n: [1, 0, 0], part: 1, nv: 5 });
  aile(c, { o: [0, -0.018, -0.215], d: [0, -1, 0], l: 0.036, av: [[0, 0], [1, 0.042]], ar: [[0, 0.045], [1, 0.05]], e: 0.003, n: [1, 0, 0], part: 1, nv: 5 });
  aile(c, { o: [0.045, -0.035, 0.225], d: [0.9, -0.43, 0], l: 0.15, av: [[0, 0], [0.5, 0.035], [1, 0.105]], ar: [[0, 0.085], [0.5, 0.09], [1, 0.115]], e: 0.008, n: [0.43, 0.9, 0], part: 2 }, [1, -1]);
  aile(c, { o: [0.026, -0.042, -0.06], d: [0.7, -0.71, 0], l: 0.05, av: [[0, 0], [1, 0.035]], ar: [[0, 0.05], [1, 0.05]], e: 0.004, n: [0.7, 0.7, 0], part: 2, nv: 5 }, [1, -1]);
  aile(c, { o: [0, 0, -0.355], d: [0, 1, 0], l: 0.17, av: [[0, 0], [0.4, 0.05], [1, 0.16]], ar: [[0, 0.045], [0.25, 0.07], [1, 0.175]], e: 0.007, n: [1, 0, 0], part: 3 });
  aile(c, { o: [0, 0.004, -0.355], d: [0, -1, 0], l: 0.075, av: [[0, 0], [1, 0.07]], ar: [[0, 0.045], [0.5, 0.055], [1, 0.082]], e: 0.006, n: [1, 0, 0], part: 3 });
  return c.geo();
};

const dauphin = () => {
  const c = new Corps();
  tronc(c, 24, 34, 0.95,
    [[0, 0.002], [0.01, 0.009], [0.06, 0.013], [0.088, 0.017], [0.115, 0.044], [0.16, 0.063], [0.28, 0.083], [0.42, 0.088], [0.6, 0.068], [0.8, 0.037], [0.93, 0.02], [1, 0.006]],
    [[0, 0.002], [0.01, 0.009], [0.06, 0.015], [0.1, 0.029], [0.16, 0.05], [0.28, 0.074], [0.42, 0.079], [0.6, 0.058], [0.8, 0.031], [0.93, 0.017], [1, 0.006]],
    [[0, 0.002], [0.01, 0.01], [0.06, 0.017], [0.1, 0.03], [0.16, 0.054], [0.28, 0.072], [0.42, 0.073], [0.6, 0.049], [0.8, 0.021], [0.93, 0.009], [1, 0.004]]);
  aile(c, { o: [0, 0.074, 0.055], d: [0, 1, 0], l: 0.1, av: [[0, 0], [0.5, 0.075], [1, 0.16]], ar: [[0, 0.135], [0.45, 0.112], [1, 0.165]], e: 0.01, n: [1, 0, 0], part: 1 });
  aile(c, { o: [0.052, -0.045, 0.25], d: [0.8, -0.6, 0], l: 0.14, av: [[0, 0], [0.5, 0.035], [1, 0.1]], ar: [[0, 0.07], [0.5, 0.085], [1, 0.105]], e: 0.009, n: [0.6, 0.8, 0], part: 2 }, [1, -1]);
  aile(c, { o: [0, 0, -0.415], d: [1, 0, 0], l: 0.135, av: [[0, 0], [0.5, 0.032], [1, 0.095]], ar: [[0, 0.06], [0.2, 0.08], [0.6, 0.075], [1, 0.1]], e: 0.007, n: [0, 1, 0], part: 3 }, [1, -1]);
  return c.geo();
};

/** Baleine à bosse : longues pectorales crénelées, gorge plissée, petite dorsale sur sa bosse. */
const baleine = () => {
  const c = new Corps();
  tronc(c, 40, 54, 0.95,
    [[0, 0.002], [0.01, 0.01], [0.05, 0.019], [0.12, 0.031], [0.2, 0.052], [0.31, 0.078], [0.43, 0.09], [0.56, 0.08], [0.63, 0.071], [0.75, 0.044], [0.87, 0.022], [0.95, 0.014], [1, 0.006]],
    [[0, 0.002], [0.01, 0.014], [0.05, 0.036], [0.12, 0.072], [0.21, 0.101], [0.31, 0.111], [0.43, 0.1], [0.58, 0.064], [0.72, 0.038], [0.86, 0.02], [0.95, 0.012], [1, 0.006]],
    [[0, 0.003], [0.01, 0.017], [0.05, 0.038], [0.12, 0.062], [0.21, 0.086], [0.32, 0.102], [0.45, 0.096], [0.6, 0.066], [0.75, 0.033], [0.88, 0.016], [1, 0.005]]);
  aile(c, { o: [0, 0.057, -0.085], d: [0, 1, 0], l: 0.034, av: [[0, 0], [1, 0.078]], ar: [[0, 0.12], [0.5, 0.09], [1, 0.09]], e: 0.009, n: [1, 0, 0], part: 1, nv: 6 });
  aile(c, { o: [0.07, -0.05, 0.215], d: [0.9, -0.36, -0.1], l: 0.3, av: [[0, 0], [0.4, 0.03], [0.8, 0.09], [1, 0.15]], ar: [[0, 0.068], [0.4, 0.105], [0.8, 0.14], [1, 0.16]], e: 0.011, n: [0.36, 0.9, 0], part: 2, nu: 6, nv: 26, ride: 0.012 }, [1, -1]);
  aile(c, { o: [0, 0, -0.4], d: [1, 0, 0], l: 0.18, av: [[0, 0], [0.5, 0.04], [1, 0.115]], ar: [[0, 0.065], [0.15, 0.09], [0.6, 0.092], [1, 0.122]], e: 0.008, n: [0, 1, 0], part: 3, nu: 6, nv: 16, ride: 0.004 }, [1, -1]);
  return c.geo();
};

export const CORPS = { requinBaleine, marteau, dauphin, baleine };
export type Bete = keyof typeof CORPS;
/** Nage : sens (0 de côté, 1 de haut en bas), nombre d'onde, pulsation, amplitude. */
const NAGES: Record<Bete, [number, number, number, number]> = { requinBaleine: [0, 4.6, 1.5, 0.075], marteau: [0, 5.6, 3.1, 0.085], dauphin: [1, 4.2, 5.4, 0.085], baleine: [1, 3.4, 1.15, 0.085] };

export const matBete = (eau: Uniformes, qui: Bete) => matiere(eau, /* glsl */ `
in vec4 aV; centroid out vec4 vV; centroid out vec3 vO; uniform vec4 uNage; uniform vec3 uCorps;
void main(){
  vec3 p = position, n = normal; float k = .5 - p.z, phase = uCorps.x;
  // La vague part de la nuque et grandit vers la queue ; dans un virage, tout le corps se courbe.
  float A = uNage.w * (.123 - .508 * k + k * k), dA = uNage.w * (-.508 + 2. * k), o = uTemps * uNage.z + phase - k * uNage.y;
  float f = A * sin(o), df = -(dA * sin(o) - A * uNage.y * cos(o));
  if (aV.x > 1.5 && aV.x < 2.5) p.y += uNage.x * (.030 * sin(uTemps * .55 + phase * 2.) + .012) * aV.y * aV.y;
  if (uNage.x > .5) { p.y += f; n.z -= n.y * df; } else { p.x += f; n.z -= n.x * df; }
  p.x += uCorps.y * k * k; n.z += n.x * uCorps.y * 2. * k; n = normalize(n);
  vP = (modelMatrix * vec4(p, 1.)).xyz; vN = normalize(mat3(modelMatrix) * n); vV = aV; vO = position;
  vSol = soleilA(vP) * ombreSimple(vP + uSoleil * .4); baigner(vP, uCorps.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, /* glsl */ `
centroid in vec4 vV; centroid in vec3 vO; uniform float uPeau;
float trait(float x, float l){ return adouci(l, l * .4, abs(x)); }
float ouies(float z, float z0, float pas){ float q = (z - z0) / pas; return adouci(.2, .07, abs(fract(q) - .5)) * step(0., q) * step(q, 5.); }
void main(){
  vec3 V = uCam - vP; float d = length(V); V /= d; vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  float pres = adouci(46., 8., d), corps = step(vV.x, .5), ang = atan(vV.z, abs(vV.w)), z = vO.z, x = abs(vO.x);
  Relief B = relief(vO * 7., vec3(0., 1., 0.), .3), C = relief(vO * 7., vec3(0., 1., 0.), 1.3);
  float dessus = corps > .5 ? ang : vV.x > 1.5 && vV.x < 2.5 ? n.y : vV.x > 3.5 ? vV.z : 1.;
  vec3 alb; float poli = .3; vec3 bosse = C.n * .12;
  if (uPeau < .5) {
    // Requin-baleine : damier de points et de barres claires, trois carènes sur chaque flanc.
    vec3 dos = mix(vec3(.030, .050, .066), vec3(.052, .078, .092), B.h), ventre = vec3(.52, .54, .52) * (.8 + .3 * B.h);
    vec2 q = corps > .5 ? vec2(z, ang * .085) : vec2(z, vV.x < 1.5 || vV.x > 2.5 ? vO.y : x); float c = z > .26 && corps > .5 ? .0145 : .024;
    vec2 g = q / c, i = floor(g), h = hash22(i + 3.); float pair = step(.5, fract(i.x * .5) * 2.);
    float point = adouci(.27, .18, length(fract(g) - .5 - (h - .5) * .3)), barre = adouci(.15, .06, abs(fract(g.x) - .5)) * .55 * step(c, .02 + .01) * step(z, .26);
    alb = mix(dos, vec3(.58, .62, .60), mix(point, barre, pair * step(z, .26)) * adouci(-.34, .0, dessus) * mix(.55, 1., pres));
    alb = mix(alb, ventre, adouci(-.12, -.5, dessus));
    if (corps > .5) {
      float ca = trait(ang - .32, .05) + trait(ang - .62, .045) + trait(ang - .95, .04); alb *= 1. - .32 * ca * step(z, .3);
      alb *= 1. - .8 * ouies(z, .235, .017) * adouci(-.55, -.35, ang) * adouci(.45, .2, ang);
      alb = mix(alb, vec3(.012), adouci(.0045, .0025, abs(vO.y + .0015)) * step(.470, z));
      alb = mix(alb, vec3(.008), adouci(.0062, .0045, length(vec2(z - .452, vO.y - .001))) * step(.06, x));
    }
  } else if (uPeau < 1.5) {
    // Marteau : bronze gris, ventre pâle, bouts de nageoires fumés.
    vec3 dos = mix(vec3(.085, .088, .080), vec3(.135, .130, .108), B.h);
    alb = mix(dos, vec3(.55, .54, .50) * (.85 + .25 * B.h), adouci(.12, -.32, dessus + (B.t - .5) * .3));
    if (vV.x > .5 && vV.x < 3.5) alb = mix(alb, dos * .4, adouci(.72, 1., vV.y) * .8);
    if (corps > .5) alb *= 1. - .75 * ouies(z, .262, .0145) * adouci(-.6, -.4, ang) * adouci(.35, .1, ang);
    if (vV.x > 3.5) { float o = length(vec2(z - .457, vO.y - .004)); alb = mix(alb, vec3(.35, .33, .22), adouci(.0095, .0080, o) * step(.133, x)); alb = mix(alb, vec3(.006), adouci(.0065, .0050, o) * step(.133, x)); }
    poli = .4;
  } else if (uPeau < 2.5) {
    // Dauphin commun : cape sombre en sablier, flanc doré devant, gris derrière, ventre blanc.
    vec3 cape = mix(vec3(.024, .030, .038), vec3(.040, .048, .056), B.h), ventre = vec3(.66, .67, .65);
    float v = z - .02, b1 = mix(.62, .02, exp(-v * v * 55.)), b2 = -.42 + .3 * adouci(-.05, -.35, z);
    vec3 flanc = mix(vec3(.21, .235, .25), vec3(.40, .345, .20), adouci(-.04, .06, z)); flanc = mix(flanc, vec3(.27, .29, .30), adouci(.30, .36, z));
    alb = corps > .5 ? mix(mix(ventre, flanc, adouci(b2 - .07, b2 + .07, ang)), cape, adouci(b1 - .06, b1 + .06, ang)) : cape;
    if (corps > .5) {
      // Masque : l'œil, son cerne, la ligne du bec et celle qui descend vers la nageoire.
      float o = length(vec2(z - .372, vO.y - .010)); alb = mix(alb, cape, adouci(.026, .015, o) * .85);
      alb = mix(alb, cape, trait(vO.y - .006 + (.44 - z) * .02, .006) * adouci(.36, .39, z));
      alb = mix(alb, cape, trait(vO.y + .045 - (z - .25) * .42, .010) * adouci(.24, .27, z) * adouci(.40, .37, z) * .8);
      alb = mix(alb, vec3(.004), adouci(.0068, .0052, o)); if (o < .0060) poli = 1.;
    }
    poli = max(poli, .75); bosse *= .15;
  } else {
    // Baleine à bosse : ardoise, gorge plissée claire, cicatrices, balanes, pectorales blanches dessous.
    vec3 peau = mix(vec3(.022, .029, .037), vec3(.052, .062, .070), B.t); alb = peau;
    float eraf = adouci(.60, .72, C.t * .6 + B.h * .4); alb = mix(alb, vec3(.16, .18, .19), eraf * .5);
    if (corps > .5) {
      float bouche = -.004 - .05 * adouci(.36, .27, z) + .012 * adouci(.5, .44, z), sous = step(vO.y, bouche - .004);
      float gorge = adouci(-.12, -.5, ang) * adouci(-.02, .10, z), pli = .5 + .5 * sin(ang * 46.);
      alb = mix(alb, mix(vec3(.11, .12, .125), vec3(.40, .41, .40), adouci(-.6, -1.2, ang + (B.t - .5))) * (.35 + .75 * adouci(.1, .6, pli)), gorge * .9);
      bosse += vec3(n.y, -n.x, 0.) * cos(ang * 46.) * gorge * .5 * pres;
      alb = mix(alb, vec3(.006), adouci(.0045, .0020, abs(vO.y - bouche)) * adouci(.265, .285, z) * .9);
      // Tubercules alignés sur le museau.
      vec2 g = vec2(z * 42., ang * 3.6), f = fract(g) - .5; float tb = adouci(.30, .12, length(f)) * adouci(.29, .33, z) * step(.12, ang) * step(.35, hash21(floor(g)));
      alb = mix(alb, vec3(.13, .15, .16), tb * .7); bosse += vec3(f.y, .4, f.x) * tb * 1.2 * pres;
      float o = length(vec2(z - .262, vO.y + .034)); alb = mix(alb, vec3(.10, .11, .11), adouci(.013, .009, o) * .6); alb = mix(alb, vec3(.004), adouci(.0060, .0042, o));
    } else if (vV.x > 1.5) {
      float blanc = vV.x < 2.5 ? mix(.30, 1., adouci(.1, -.3, n.y)) : adouci(.1, -.4, n.y) * .9;
      alb = mix(alb, vec3(.60, .62, .60) * (.7 + .4 * B.h), blanc * adouci(.75, .45, B.t * .7 + C.t * .3) * adouci(0., .12, vV.y));
      alb = mix(alb, peau, adouci(.86, 1., vV.z) * .7);
    }
    vec2 g = vO.zy * 60. + x * 30.; float ba = adouci(.35, .2, length(fract(g) - .5)) * step(.93, hash21(floor(g))) * adouci(.5, .62, B.t); alb = mix(alb, vec3(.42, .42, .38), ba * pres);
    poli = .35;
  }
  n = normalize(n + bosse - n * dot(bosse, n));
  vec3 sol = vSol * maille(vP); float s = dot(n, uSoleil), nl = max(s, 0.);
  // Le sable éclairé renvoie un peu de jour sous le ventre.
  vec3 c = alb * (sol * nl * .318 + ambiante(vP, n) * (1.1 + 2.1 * max(-n.y, 0.)));
  vec3 h = normalize(uSoleil + V); float fr = .025 + .4 * pow(1. - max(dot(n, V), 0.), 4.);
  c += sol * pow(max(dot(n, h), 0.), 46.) * .16 * poli + reflet(vP, reflect(-V, n)) * fr * poli;
  rendre(c);
}`, null, { uNage: { value: new THREE.Vector4(...NAGES[qui]) }, uCorps: { value: new THREE.Vector3(0, 0, 1) }, uPeau: { value: ['requinBaleine', 'marteau', 'dauphin', 'baleine'].indexOf(qui) } });
