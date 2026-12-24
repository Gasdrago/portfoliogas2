/**
 * Ce qui vole au-dessus du lac : colibris de fleur en fleur, papillons, aras qui traversent la salle, martinets dans
 * l'ouverture, aigrettes sur les îlots. Tout est modelé ici et animé sur la carte graphique ; seuls les colibris ont
 * une petite tête côté processeur, pour choisir leurs fleurs et venir voir qui passe.
 */
import * as THREE from 'three';
import { ILOTS, PUITS, REPERE, SALLE, surLeLac, versMonde } from '../grotte';
import { MIROIR } from '../lac';
import type { Monde } from '../monde';
import { Corps, courbe, type V } from './corps';
import { hasard } from './lieux';
import { matiere } from './lumiere';

/** Corps en sections le long de z (nez vers +z). aV : x travers, y le long, z haut, w partie. */
const fuseau = (c: Corps, long: number, z0: number, r: (t: number) => number, y: (t: number) => number, w: number, nu = 10, nv = 14, aplat = 1) =>
  c.voile(nu, nv, (u, t) => { const a = u * Math.PI * 2; return [Math.cos(a) * r(t) * aplat, Math.sin(a) * r(t) + y(t), z0 - t * long]; }, (u, t) => [Math.cos(u * Math.PI * 2), t, Math.sin(u * Math.PI * 2), w], true);

/** Un colibri d'un mètre, du bec à la queue. Parties : 0 corps, 1 bec, 2 queue, 3 aile (éventail balayé). */
const colibri = () => {
  const c = new Corps();
  const r = courbe([[0, 0.008], [0.06, 0.055], [0.16, 0.088], [0.27, 0.078], [0.42, 0.115], [0.62, 0.1], [0.82, 0.05], [1, 0.02]]);
  const y = courbe([[0, 0.15], [0.16, 0.165], [0.3, 0.115], [0.5, 0.03], [0.75, -0.05], [1, -0.1]]);
  fuseau(c, 0.56, 0.3, r, y, 0, 12, 18);
  c.voile(5, 5, (u, t) => { const a = u * Math.PI * 2, q = 0.011 * (1 - t * 0.7); return [Math.cos(a) * q, 0.152 + Math.sin(a) * q - 0.02 * t * t, 0.29 + 0.34 * t]; }, (_u, t) => [0, t, 0, 1], true, true);
  for (let k = -2; k <= 2; k++) c.voile(2, 4, (u, t) => { const s = u * 2 - 1, w = 0.03 * Math.sin(Math.min(1, 0.35 + t * 0.62) * Math.PI) ** 0.6, a = k * 0.17; return [Math.sin(a) * t * 0.34 + s * w * Math.cos(a), -0.1 - 0.09 * t - 0.006 * Math.abs(k), -0.24 - Math.cos(a) * 0.3 * t]; }, (u, t) => [u * 2 - 1, t, k, 2]);
  // L'aile est l'éventail qu'elle balaie : à soixante battements par seconde, on ne voit que cela.
  for (const s of [-1, 1]) for (const f of [0, 1]) c.voile(12, 5, (u, t) => {
    const a = (u - 0.5) * 2.3, R = 0.09 + 0.47 * t;
    return [s * (0.055 + Math.cos(a) * R * 0.98), 0.085 + (f ? 0.05 : 0) * t * Math.cos(a * 1.4) + 0.05 * t, 0.045 + Math.sin(a) * R * 0.92];
  }, (u, t) => [u * 2 - 1, t, s * (f + 1), 3], false, s > 0);
  return c.geo();
};

/** Un papillon d'un mètre d'envergure, ailes à plat. aV : x, z sur l'aile, y côté, w (0 corps, 1 aile avant, 2 aile arrière). */
const papillon = () => {
  const c = new Corps();
  const av = courbe([[0, 0.02], [0.12, 0.13], [0.3, 0.27], [0.55, 0.36], [0.8, 0.38], [0.93, 0.33], [1, 0.22]]), ap = courbe([[0, -0.03], [0.2, -0.02], [0.5, 0.02], [0.8, 0.08], [0.95, 0.15], [1, 0.22]]);
  const bv = courbe([[0, 0.02], [0.3, 0.04], [0.7, 0.03], [1, -0.12]]), bp = courbe([[0, -0.06], [0.25, -0.27], [0.55, -0.37], [0.8, -0.32], [1, -0.12]]);
  for (const s of [-1, 1]) {
    c.voile(6, 5, (u, t) => { const z = av(u) + (ap(u) - av(u)) * t; return [s * (0.02 + 0.48 * u), 0.004, z]; }, (u, t) => [u, s, t, 1], false, s > 0);
    c.voile(5, 5, (u, t) => { const z = bv(u) + (bp(u) - bv(u)) * t; return [s * (0.02 + 0.36 * u), 0, z]; }, (u, t) => [u, s, t, 2], false, s > 0);
  }
  c.voile(5, 6, (u, t) => { const a = u * Math.PI * 2, r = 0.022 * Math.sin(Math.min(1, 0.1 + t * 0.88) * Math.PI) ** 0.6; return [Math.cos(a) * r, Math.sin(a) * r, 0.15 - 0.36 * t]; }, (_u, t) => [0, 0, t, 0], true);
  for (const s of [-1, 1]) c.voile(1, 3, (u, t) => [s * (0.012 + 0.09 * t) + (u - 0.5) * 0.007, 0.012 + 0.03 * t, 0.14 + 0.15 * t], () => [0, 0, 0, 0]);
  return c.geo();
};

/** Un oiseau d'un mètre d'envergure. Parties : 0 corps, 1 bec, 2 queue, 3 aile. `long` : queue ; `corde` : largeur d'aile ; `fleche` : aile en faux. */
const oiseau = (corps: number, long: number, corde: number, fleche: number, bec: number) => {
  const c = new Corps();
  const r = courbe([[0, 0.012], [0.08, 0.036], [0.2, 0.042], [0.32, 0.04], [0.5, 0.058], [0.75, 0.04], [1, 0.012]]), y = courbe([[0, 0.012], [0.2, 0.018], [0.5, 0], [1, 0.004]]);
  fuseau(c, 0.46 * corps, 0.23 * corps, (t) => r(t) * corps, (t) => y(t) * corps, 0, 10, 12);
  c.voile(6, 5, (u, t) => { const a = u * Math.PI * 2, q = 0.026 * bec * (1 - t) ** 0.7; return [Math.cos(a) * q * 0.7, 0.012 * corps + Math.sin(a) * q - 0.045 * bec * t * t, 0.215 * corps + 0.055 * bec * Math.sin(t * 1.9)]; }, (_u, t) => [0, t, 0, 1], true, true);
  for (let k = -2; k <= 2; k++) c.voile(1, 5, (u, t) => { const s = u - 0.5, w = 0.032 * (1 - 0.75 * t * t) * (0.6 + 0.4 * corps); return [k * 0.016 * (1 + t * (long < 0.3 ? 1.6 : 0.2)) + s * w, 0.002 * corps - 0.004 * Math.abs(k), -0.19 * corps - t * long * (1 - 0.16 * Math.abs(k))]; }, (_u, t) => [k, t, 0, 2]);
  const cd = courbe([[0, 0.9], [0.3, 1], [0.6, 0.86], [0.85, 0.55], [1, 0.06]]);
  for (const s of [-1, 1]) c.voile(9, 5, (u, t) => {
    // Le bord de fuite laisse voir les rémiges.
    const l = corde * cd(u), dent = t > 0.95 ? 0.10 * corde * Math.abs(Math.sin(u * 24)) * (0.3 + u) : 0;
    return [s * (0.03 * corps + (0.5 - 0.03 * corps) * u), 0.022 * corps + 0.012 * Math.sin(t * Math.PI), 0.07 * corps + corde * 0.42 + fleche * (0.35 * u - 1.2 * u * u) * 0.5 - (l - dent) * t];
  }, (u, t) => [s, t, u, 3], false, s > 0);
  return c.geo();
};

/** Une aigrette debout, un mètre de haut. aV.w : 0 plumage, 1 bec et pattes ; aV.y : souplesse du cou. */
const aigrette = () => {
  const c = new Corps();
  const tube = (pts: V[], r: (t: number) => number, w: number, nu: number, nv: number, ap = 1) => {
    const X = courbe(pts.map((q, i) => [i / (pts.length - 1), q[0]])), Y = courbe(pts.map((q, i) => [i / (pts.length - 1), q[1]])), Z = courbe(pts.map((q, i) => [i / (pts.length - 1), q[2]]));
    c.voile(nu, nv, (u, t) => {
      const a = u * Math.PI * 2, e = 0.01, dy = Y(Math.min(1, t + e)) - Y(Math.max(0, t - e)), dz = Z(Math.min(1, t + e)) - Z(Math.max(0, t - e)), m = Math.hypot(dy, dz) || 1, q = r(t);
      return [X(t) + Math.cos(a) * q * ap, Y(t) + Math.sin(a) * q * (dz / m), Z(t) - Math.sin(a) * q * (dy / m)];
    }, (_u, t) => [t, w ? (w > 1 ? 1 : 0) : Math.max(0, Y(t) - 0.55) * 2.2, 0, Math.min(1, w)], true);
  };
  tube([[0, 0.62, 0.13], [0, 0.55, 0.05], [0, 0.46, -0.1], [0, 0.4, -0.24], [0, 0.35, -0.36]], courbe([[0, 0.02], [0.2, 0.07], [0.45, 0.088], [0.75, 0.055], [1, 0.006]]), 0, 10, 12, 0.82);
  tube([[0, 0.6, 0.1], [0, 0.7, 0.18], [0, 0.78, 0.13], [0, 0.88, 0.09], [0, 0.965, 0.12], [0, 0.975, 0.18], [0, 0.965, 0.23]], courbe([[0, 0.045], [0.25, 0.026], [0.6, 0.02], [0.82, 0.028], [0.93, 0.024], [1, 0.012]]), 0, 8, 20);
  tube([[0, 0.968, 0.22], [0, 0.955, 0.37]], (t) => 0.011 * (1 - t * 0.8), 2, 5, 3);
  for (const s of [-1, 1]) tube([[s * 0.03, 0.44, -0.06], [s * 0.032, 0.24, -0.03], [s * 0.034, 0.0, -0.05]], () => 0.0085, 1, 4, 5);
  return c.geo();
};

const FIN = /* glsl */ `vV = aV; vI = iG; vSol = soleilA(vP) * ombreSimple(vP + uSoleil * .4); baigner(vP); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);`;
const TETE = `in vec4 aV; in vec4 iG; centroid out vec4 vV; flat out vec4 vI;\n`;
const TETE_P = `centroid in vec4 vV; flat in vec4 vI;\n`;

const NC = 11;
/** Colibris : la place et l'orientation viennent du processeur, le reste d'ici. */
const matColibri = (m: Monde) => matiere(m.eau, TETE + /* glsl */ `
centroid out vec3 vO;
void main(){
  vec3 p = position; float t = uTemps;
  if (aV.w > 1.5 && aV.w < 2.5) p.xy += vec2(aV.z * .02, .03) * sin(t * 5. + iG.x * 40.) * aV.y;
  if (aV.w > 2.5) p.y += (abs(aV.z) - 1.5) * .02 + .03 * sin(t * 31. + iG.x * 90.) * aV.y;
  vO = position; vP = (instanceMatrix * vec4(p, 1.)).xyz; vN = normalize(mat3(instanceMatrix) * normal);
  ${FIN}
}`, TETE_P + /* glsl */ `
centroid in vec3 vO;
void main(){
  vec3 V = normalize(uCam - vP), n = normalize(vN); if (dot(n, V) < 0.) n = -n;
  if (vV.w > 2.5) {
    // Une aile floue : plus dense là où elle s'arrête pour repartir.
    float b = abs(vV.x), a = (.10 + .34 * adouci(.55, 1., b)) * adouci(.0, .25, vV.y) * adouci(1., .82, vV.y) * (.75 + .25 * sin(vV.y * 60.));
    vec3 c = vec3(.10, .115, .12) * (vSol * .30 + ambiante(vP, n)) + reflet(vP, reflect(-V, n)) * .05;
    sortie = vec4((c * vPasse + vVoile) * a, a); return;
  }
  float iris = pow(clamp(dot(n, V), 0., 1.), 1.4), pl = .85 + .15 * sin(vV.y * 140.) * sin(vV.x * 30.);
  // Vert émeraude, bleu saphir ou violet, qui vire selon l'angle ; gorge rubis ; ventre gris clair.
  vec3 d = vI.y < .4 ? mix(vec3(.02, .16, .10), vec3(.05, .52, .10), iris) : vI.y < .75 ? mix(vec3(.05, .05, .34), vec3(.02, .36, .55), iris) : mix(vec3(.02, .22, .18), vec3(.26, .10, .60), iris);
  vec3 g = mix(vec3(.12, .01, .02), vI.y < .4 ? vec3(.95, .05, .10) : vI.y < .75 ? vec3(.10, .75, .40) : vec3(.95, .30, .04), iris * iris);
  vec3 a = d * pl; float poli = 1.;
  if (vV.w < .5) {
    float bas = adouci(-.05, -.55, vV.z); a = mix(a, vec3(.46, .44, .40), bas * adouci(.30, .40, vV.y));
    a = mix(a, g, bas * adouci(.05, .10, vV.y) * adouci(.34, .27, vV.y));
    float o = length(vec2((vO.z - .232) * 1.1, vO.y - .178)); a = mix(a, vec3(.004), adouci(.021, .015, o));
    a = mix(a, vec3(.75), adouci(.011, .006, length(vec2(vO.z - .218, vO.y - .186))) * .9);
  } else if (vV.w < 1.5) { a = vec3(.014); poli = .5; }
  else a = mix(d * .5, vec3(.03, .02, .05), .4) * pl;
  vec3 R = reflect(-V, n);
  rendre(a * (vSol * max(dot(n, uSoleil), 0.) * .318 + ambiante(vP, n) * 1.5) + a * reflet(vP, R) * .8 * poli + vSol * pow(max(dot(R, uSoleil), 0.), 24.) * .10 * poli * (a + .1));
}`, null, {}, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true });

/** Papillons. iA : place de la fleur, espèce ; iG : phase, taille, posé (1) ou en vol, rayon de vagabondage. */
const matPapillon = (m: Monde) => matiere(m.eau, TETE + /* glsl */ `
in vec4 iA;
vec3 lieu(float t){
  float a = iG.x * 97.; vec3 q = vec3(sin(t * .41 + a) + .55 * sin(t * .93 + a * 2.3), .42 * sin(t * .57 + a * 1.7) + .22 * sin(t * 1.9 + a), cos(t * .37 + a * 1.3) + .55 * cos(t * .81 + a * 3.1));
  // Un vol jamais droit : chaque battement le fait sauter.
  return iA.xyz + q * iG.w + vec3(.05 * sin(t * 6.1 + a), .09 * sin(t * 9.3 + a * 5.), .05 * cos(t * 5.3 + a));
}
void main(){
  float t = uTemps, pose = iG.z, a = iG.x * 97.; vec3 c = mix(lieu(t), iA.xyz, pose), v = lieu(t + .1) - lieu(t - .1);
  // On s'écarte de l'œil.
  vec3 e = c - uCam; float d = length(e); c += e / max(d, .05) * .9 * exp(-d * d * 1.6);
  float cap = mix(atan(v.x, v.z), a * 6., pose), pi = adouci(-.2, .7, sin(t * .7 + a * 3.));
  float bat = mix(mix(.12 + .1 * sin(t * 1.3 + a), .55 + .75 * sin(t * 27. + a * 10.), pi), .72 + .62 * sin(t * 1.1 + a), pose);
  vec3 p = position, n = vec3(0., 1., 0.); float s = aV.y;
  if (aV.w > .5) { float an = bat * (aV.w > 1.5 ? .92 : 1.) + .1 * aV.x * cos(t * 27. + a * 10.) * pi * (1. - pose), l = abs(p.x); p.x = s * l * cos(an); p.y += l * sin(an); n = vec3(-s * sin(an), cos(an), 0.); }
  float ca = mix(-.25, -.5, pose), cc = cos(ca), sc = sin(ca); p.yz = vec2(p.y * cc - p.z * sc, p.y * sc + p.z * cc); n.yz = vec2(n.y * cc - n.z * sc, n.y * sc + n.z * cc);
  float k = cos(cap), q = sin(cap); p.xz = vec2(p.x * k + p.z * q, -p.x * q + p.z * k); n.xz = vec2(n.x * k + n.z * q, -n.x * q + n.z * k);
  vP = c + p * iG.y; vN = n;
  ${FIN.replace('vI = iG', 'vI = vec4(iG.xyz, iA.w)')}
}`, TETE_P + /* glsl */ `
void main(){
  vec3 V = normalize(uCam - vP), n = normalize(vN); float dessus = step(0., dot(n, V)), f = vI.w, u = vV.x, t = vV.z;
  vec3 a = vec3(.02), b = vec3(0.); float iris = 0.;
  if (vV.w > .5) {
    float bord = vV.w < 1.5 ? max(adouci(.72, .90, u), adouci(.90, .97, t) * .8) : max(adouci(.78, .92, t), adouci(.80, .95, u));
    bord = max(bord, vV.w < 1.5 ? adouci(.10, .04, t) : 0.);
    // Nervures en éventail depuis l'attache ; points clairs le long du bord.
    float an = atan(t - .5, u + .12) * (vV.w < 1.5 ? 5. : 6.), ner = adouci(.13, .04, abs(fract(an) - .5)) * adouci(.06, .3, u);
    vec2 g = vec2(vV.w < 1.5 ? t * 7. : u * 7., 0.); float r = vV.w < 1.5 ? u : t, pt = adouci(.30, .18, length(vec2(fract(g.x) - .5, (r - .87) * 11.)));
    if (f < .5) { iris = 1.; vec3 bl = mix(vec3(.01, .05, .50), vec3(.03, .42, .95), pow(abs(dot(n, V)), .8)); a = mix(bl, vec3(.012), max(bord, ner * .35)); a = mix(a, vec3(.7), pt * bord * .8); a = mix(mix(vec3(.12, .075, .045), vec3(.22, .16, .10), adouci(.2, .1, abs(length(vec2(u - .55, t - .5)) - .16))), a, dessus); iris *= dessus; }
    else if (f < 1.5) { a = mix(vec3(.82, .20, .012), vec3(.010), max(bord, ner)); a = mix(a, vec3(.85), pt * bord); }
    else if (f < 2.5) { a = mix(vec3(.86, .62, .06), vec3(.012), max(bord, ner * .8)); a = mix(a, vV.w < 1.5 ? vec3(.86, .62, .06) : vec3(.10, .22, .70), pt * bord); }
    else { a = mix(vec3(.86, .84, .74), vec3(.34, .30, .24), max(bord * .6, ner * .35)); }
    b = a * a * .9 + a * .2;
  }
  vec3 c = lame(a, b, n, V, vSol, 1.15); vec3 m = dot(n, V) < 0. ? -n : n, R = reflect(-V, m);
  c += iris * a * (reflet(vP, R) * .9 + vSol * pow(max(dot(R, uSoleil), 0.), 6.) * .16);
  rendre(c);
}`, null);

/** Oiseaux en vol. iG : phase, espèce (0 martinet, 1 et 2 aras), taille, rang. */
const matOiseau = (m: Monde) => { const o = PUITS[0], [ox, oz] = versMonde(o[0] - 0.4625 * 27, o[2] + 0.3807 * 27), [sx, sz] = versMonde(SALLE.x, SALLE.z + 4); return matiere(m.eau, TETE + /* glsl */ `
const vec3 CIEL = vec3(${ox.toFixed(2)}, 34., ${oz.toFixed(2)}), COEUR = vec3(${sx.toFixed(2)}, 13., ${sz.toFixed(2)});
vec3 lieu(float t){
  float a = iG.x * 6.2832, r = iG.w;
  if (iG.y < .5) {
    // Les martinets tournent dans l'ouverture, se frôlent, montent et plongent.
    float w = t * (.52 + .16 * r) + a, R = 9. + 13. * r + 3. * sin(t * .31 + a * 3.);
    return CIEL + vec3(cos(w) * R + 4. * sin(t * .13), 6. * sin(t * .23 + a * 2.) + 9. * r - 4., sin(w) * R * .9 + 4. * cos(t * .17));
  }
  // Les aras, par deux : une grande boucle autour du lac.
  float w = t * .165 + floor(iG.y) * 2.6 + r * .13, R = 25. + 2.5 * sin(t * .21 + a);
  return COEUR + vec3(cos(w) * R + r * 1.5, 4.5 * sin(w * 2. + 1.) + r * 1.3 + .4 * sin(t * 1.1 + a), sin(w) * R * 1.12);
}
void main(){
  float t = uTemps, mart = step(iG.y, .5), a = iG.x * 60.;
  vec3 c = lieu(t), v = lieu(t + .12) - c, w = lieu(t + .5) - lieu(t + .38), f = normalize(v);
  float vire = clamp((v.z * w.x - v.x * w.z) / max(dot(v, v), 1e-5) * 2.4, -1., 1.);
  vec3 dr = normalize(cross(vec3(0., 1., 0.), f)), ha = cross(f, dr); dr = normalize(dr - ha * vire * .8); ha = cross(f, dr);
  // Quelques coups d'aile, puis un plané.
  float pl = adouci(-.1, .5, sin(t * .9 + a)), am = mix(.10, mix(.62, .55, mart), pl), o = t * mix(15., 27., mart) + a;
  vec3 p = position, n = normal;
  if (aV.w > 2.5) {
    float u = aV.z, an = am * sin(o) + .10, pt = am * .9 * sin(o - 1.1) * adouci(.45, 1., u), l = abs(p.x), s = aV.x;
    p.x = s * l * cos(an + pt * .5); p.y += l * sin(an) + (l - .22) * pt * step(.22, l) * .8; p.z -= .12 * u * u * (1. - cos(an * 2.)); n = normalize(vec3(-s * sin(an + pt), cos(an + pt), n.z * .3));
  } else p.y -= am * .035 * sin(o);
  vP = c + (dr * p.x + ha * p.y + f * p.z) * iG.z; vN = normalize(dr * n.x + ha * n.y + f * n.z);
  ${FIN}
}`, TETE_P + /* glsl */ `
void main(){
  vec3 V = normalize(uCam - vP), n = normalize(vN); if (dot(n, V) < 0.) n = -n; vec3 a = vec3(.025, .022, .022), b = vec3(.01);
  if (vI.y > .5) {
    bool bleu = vI.y > 1.5; float u = vV.z, t = vV.y, pl = .88 + .12 * sin(u * 90.);
    vec3 r = bleu ? vec3(.015, .16, .62) : vec3(.70, .018, .012);
    a = r;
    if (vV.w > 2.5) { a = bleu ? mix(r, vec3(.01, .06, .36), adouci(.35, .8, t)) : mix(mix(r, vec3(.90, .52, .02), adouci(.22, .36, t)), vec3(.012, .09, .52), adouci(.52, .66, t + u * .22)); if (dot(normalize(vN), uSoleil) * dot(n, normalize(vN)) < 0.) a = bleu ? mix(a, vec3(.85, .55, .03), .6) : a; a *= pl; b = a * .7; }
    else if (vV.w > 1.5) { a = mix(r, bleu ? vec3(.85, .5, .03) : vec3(.02, .12, .5), adouci(.45, .9, t) * .7); b = a * .5; }
    else if (vV.w > .5) a = bleu ? vec3(.02) : mix(vec3(.72, .62, .45), vec3(.03), adouci(.55, .75, t));
    else { if (bleu) a = mix(r, vec3(.88, .52, .02), adouci(.15, -.35, vV.z)); a = mix(a, vec3(.80, .76, .70), adouci(.055, .04, abs(t - .105)) * adouci(.35, .7, abs(vV.x))); }
  }
  rendre(lame(a, b, n, V, vSol, 1.2));
}`, null); };

const matAigrette = (m: Monde) => matiere(m.eau, TETE + /* glsl */ `
void main(){
  vec3 p = position; float t = uTemps + iG.x * 50.;
  // Le cou se tend, la tête tourne par à-coups.
  float tour = (floor(sin(t * .23) * 2.5) + adouci(.0, .12, fract(sin(t * .23) * 2.5))) * .32, k = clamp(aV.y, 0., 1.);
  p.z += .03 * sin(t * .4) * k; float c = cos(tour * k), s = sin(tour * k); p.xz = vec2(p.x * c + (p.z - .1) * s, -p.x * s + (p.z - .1) * c + .1);
  vP = (instanceMatrix * vec4(p, 1.)).xyz; vN = normalize(mat3(instanceMatrix) * normal);
  ${FIN}
}`, TETE_P + /* glsl */ `
void main(){
  vec3 V = normalize(uCam - vP), n = normalize(vN); if (dot(n, V) < 0.) n = -n;
  vec3 a = vV.w > .5 ? (vV.y > .5 ? vec3(.80, .46, .05) : vec3(.035)) : vec3(.86, .86, .84);
  vec3 c = a * (vSol * max(dot(n, uSoleil), 0.) * .318 + ambiante(vP, n) * 1.5) + a * vSol * .035 * pow(1. - max(dot(n, V), 0.), 2.);
  rendre(c);
}`, null);

interface Colibri { p: THREE.Vector3; v: THREE.Vector3; de: THREE.Vector3; vers: THREE.Vector3; regard: THREE.Vector3; t: number; duree: number; pause: number; curieux: boolean; cap: number }

export class Ailes {
  private tout: THREE.Mesh[] = [];
  private col: THREE.InstancedMesh;
  private pap: THREE.InstancedBufferGeometry;
  /** Où sont les colibris, pour l'atelier de capture. */
  readonly vols: Colibri[] = [];
  private r = hasard(808);
  private pret = false;
  private nPap: number;

  constructor(private monde: Monde, private fleurs: THREE.Vector3[]) {
    const { scene, qualite } = monde, r = this.r, basse = qualite.nom === 'basse';
    const inst = (g: THREE.BufferGeometry, n: number, f: (i: number) => number[], nom = 'iG') => {
      const i = g instanceof THREE.InstancedBufferGeometry ? g : new THREE.InstancedBufferGeometry();
      if (i !== g) { i.index = g.index; for (const [k, a] of Object.entries(g.attributes)) i.setAttribute(k, a); }
      i.setAttribute(nom, new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, k) => f(k)).flat()), 4));
      i.instanceCount = n;
      return i;
    };
    const pose = (m: THREE.Mesh, ordre = 0) => { m.frustumCulled = false; m.renderOrder = ordre; m.visible = false; if (!basse) m.layers.enable(MIROIR); scene.add(m); this.tout.push(m); };

    const gc = colibri();
    gc.setAttribute('iG', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: NC }, (_, k) => [r(), (k * 0.37) % 1, 0, 0]).flat()), 4));
    this.col = new THREE.InstancedMesh(gc, matColibri(monde), NC);
    // Après l'eau : l'aile est transparente.
    pose(this.col, 14);

    this.nPap = basse ? 34 : 70;
    this.pap = inst(papillon(), this.nPap, (k) => [r(), 0.17 + 0.1 * r(), k % 3 ? 0 : 1, 0.5 + 1.3 * r()]);
    inst(this.pap, this.nPap, () => [0, -99, 0, 0], 'iA');
    pose(new THREE.Mesh(this.pap, matPapillon(monde)));

    const mat = matOiseau(monde), nm = basse ? 9 : 17;
    pose(new THREE.Mesh(inst(oiseau(0.52, 0.09, 0.095, 0.42, 0.25), nm, (k) => [k / nm, 0, 1.05 + 0.3 * r(), r()]), mat));
    pose(new THREE.Mesh(inst(oiseau(1, 0.44, 0.2, 0.1, 1.15), 5, (k) => [k * 0.29, k < 3 ? 1 : 2, 1.25, k < 3 ? k : k - 3]), mat));

    const ga = aigrette();
    ga.setAttribute('iG', new THREE.InstancedBufferAttribute(new Float32Array([0.1, 0, 0, 0, 0.55, 0, 0, 0, 0.8, 0, 0, 0]), 4));
    const ai = new THREE.InstancedMesh(ga, matAigrette(monde), 3), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    this.aig = ai;
    [[ILOTS[2][0] + 3.1, ILOTS[2][1] + 1.6, 1.4], [ILOTS[0][0] + 3.1, ILOTS[0][1] - 1.3, 2.6], [ILOTS[1][0] - 3.6, ILOTS[1][1] - 1.6, -2.4]].forEach(([x, z, c], i) => {
      const [a, b] = versMonde(x, z);
      ai.setMatrixAt(i, m.compose(new THREE.Vector3(a, 0, b), q.setFromAxisAngle(Y, c + Math.atan2(REPERE.s, REPERE.c)), new THREE.Vector3(1.35, 1.35, 1.35)));
    });
    pose(ai);
  }
  private aig: THREE.InstancedMesh;

  /** Les pattes dans l'eau, ou sur la rive : la roche dit à quelle hauteur. */
  private ancrer(roche: THREE.Object3D) {
    const ray = new THREE.Raycaster(), m = new THREE.Matrix4(), bas = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
    for (let i = 0; i < 3; i++) {
      this.aig.getMatrixAt(i, m);
      ray.set(o.setFromMatrixPosition(m).setY(5), bas);
      const h = ray.intersectObject(roche, true)[0];
      m.elements[13] = Math.max(-0.45, h ? h.point.y : -0.45);
      this.aig.setMatrixAt(i, m);
    }
    this.aig.instanceMatrix.needsUpdate = true;
  }

  /** Une fois le jardin planté : chacun reçoit ses fleurs. */
  installer(roche: THREE.Object3D) {
    const { fleurs: f, r } = this;
    if (!f.length) return;
    this.ancrer(roche);
    // Les fleurs les plus proches du passage d'abord : c'est là qu'on les verra.
    const [cx, cz] = versMonde(-1, 46);
    f.sort((a, b) => Math.hypot(a.x - cx, a.z - cz, a.y * 1.5) - Math.hypot(b.x - cx, b.z - cz, b.y * 1.5));
    const iA = this.pap.attributes.iA as THREE.InstancedBufferAttribute, iG = this.pap.attributes.iG;
    for (let k = 0; k < this.nPap; k++) {
      const pose = iG.getZ(k) > 0.5;
      if (k % 5 === 4) {
        // Quelques-uns au-dessus de l'eau, autour du chemin.
        const a = r() * 6.283, d = 3.5 + 7 * r(), [x, z] = versMonde(-2 + Math.cos(a) * d, 47 + Math.sin(a) * d * 1.5);
        iA.setXYZW(k, x, 1.6 + 2.6 * r(), z, Math.floor(r() * 3.99)); iG.setZ(k, 0);
      } else { const q = f[Math.floor(r() ** 1.7 * Math.min(f.length, 160))]; iA.setXYZW(k, q.x, q.y + (pose ? 0.06 : 0.7 + r()), q.z, Math.floor(r() ** 1.3 * 3.99)); }
    }
    iA.needsUpdate = iG.needsUpdate = true;
    for (let k = 0; k < NC; k++) {
      const p = f[Math.floor(r() * Math.min(60, f.length))].clone();
      this.vols.push({ p, v: new THREE.Vector3(), de: p.clone(), vers: p.clone(), regard: p.clone(), t: 1, duree: 1, pause: r() * 2, curieux: false, cap: r() * 6 });
    }
    this.pret = true;
  }

  suivre(t: number, dt: number, cam: THREE.PerspectiveCamera) {
    const c = cam.position, la = this.pret && surLeLac(c.x, c.z, -4) && c.y > -6;
    for (const m of this.tout) m.visible = la;
    if (!la || dt <= 0) return;
    const { r, fleurs: f } = this, dehors = c.y > 0;
    AV.set(0, 0, -1).applyQuaternion(cam.quaternion); DR.set(1, 0, 0).applyQuaternion(cam.quaternion);
    this.vols.forEach((o, k) => {
      o.t += dt / o.duree;
      if (o.t >= 1) {
        o.pause -= dt;
        if (o.pause <= 0) {
          o.de.copy(o.p); o.t = 0;
          // Deux curieux viennent voir de près, chacun son tour.
          const visite = dehors && k < 2 && !o.curieux && r() < 0.75;
          o.curieux = visite;
          if (visite) {
            o.vers.copy(c).addScaledVector(AV, 1.9 + 0.9 * r()).addScaledVector(DR, (k ? 1 : -1) * (0.75 + 0.5 * r())); o.vers.y = Math.max(0.7, o.vers.y + 0.1 + 0.35 * r()); o.pause = 2.2 + 1.6 * r();
          } else {
            let q = f[0], m = 1e9;
            // Une fleur pas trop loin, différente à chaque fois.
            for (let i = 0; i < 9; i++) { const x = f[Math.floor(r() * Math.min(120, f.length))], d = Math.abs(x.distanceTo(o.p) - 5) + (k < 5 ? 0.35 * x.distanceTo(c) : 0); if (d < m) { m = d; q = x; } }
            const a = r() * 6.283;
            o.regard.copy(q); o.vers.set(q.x + Math.cos(a) * 0.36, q.y + 0.12, q.z + Math.sin(a) * 0.36); o.pause = 1.1 + 2.2 * r();
          }
          o.duree = Math.max(0.35, o.de.distanceTo(o.vers) / (7 + 3 * r()));
        }
      }
      if (o.curieux) o.regard.copy(c);
      const e = Math.min(1, o.t), s = e * e * e * (e * (6 * e - 15) + 10);
      B.copy(o.p);
      o.p.lerpVectors(o.de, o.vers, s); o.p.y += Math.sin(s * Math.PI) * 0.12 * o.de.distanceTo(o.vers);
      // En vol stationnaire, il ne tient jamais tout à fait en place.
      o.p.x += 0.035 * Math.sin(t * 2.3 + k * 9); o.p.y += 0.03 * Math.sin(t * 3.1 + k * 5); o.p.z += 0.035 * Math.cos(t * 1.9 + k * 7);
      o.v.lerp(B.sub(o.p).multiplyScalar(-1 / Math.max(dt, 1e-3)), Math.min(1, dt * 14));
      const vite = Math.min(1, o.v.length() / 5), but = vite > 0.25 ? Math.atan2(o.v.x, o.v.z) : Math.atan2(o.regard.x - o.p.x, o.regard.z - o.p.z);
      let da = (but - o.cap) % 6.2832; if (da > Math.PI) da -= 6.2832; if (da < -Math.PI) da += 6.2832;
      o.cap += da * Math.min(1, dt * 10);
      // Redressé sur place, couché en vol.
      Q.setFromEuler(E.set(-0.62 + 0.75 * vite, o.cap, THREE.MathUtils.clamp(-da * 1.2, -0.7, 0.7), 'YXZ'));
      this.col.setMatrixAt(k, M.compose(o.p, Q, S.setScalar(0.27)));
    });
    this.col.instanceMatrix.needsUpdate = true;
  }
}
const AV = new THREE.Vector3(), DR = new THREE.Vector3(), B = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4();
