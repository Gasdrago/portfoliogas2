/** Le varech géant : une tige souple, ses lames et leurs flotteurs, tout courbé dans le shader. */
import * as THREE from 'three';
import type { Uniformes } from '../matieres';
import { hasard } from './lieux';
import { matiere } from './lumiere';
import type { Portee } from './champ';

export const PORTEE_VARECH: Portee = { plein: 26, fin: 95, reste: 0.3 };

/**
 * position : x travers (-1 à 1), y le long, z genre (0 tige, 1 lame, 2 flotteur).
 * aL : hauteur sur la tige, azimut, longueur, rang (les derniers rangs s'effacent les premiers avec la distance).
 */
const maille = (lames: number, pas: number, travers: number, flotteurs: boolean, segTige: number, coteTige: number) => {
  const r = hasard(77);
  const p: number[] = [], a: number[] = [], idx: number[] = [];
  const pt = (x: number, y: number, z: number, l: number[]) => { p.push(x, y, z); a.push(...l); return p.length / 3 - 1; };
  const bande = (n: number, w: number, z: number, l: (y: number) => number[], ferme: boolean) => {
    let av: number[] = [];
    for (let i = 0; i <= n; i++) {
      const pointe = ferme && i === n;
      const rang = pointe ? [pt(0, 1, z, l(1))] : Array.from({ length: w + 1 }, (_, k) => pt((k / w) * 2 - 1, i / n, z, l(i / n)));
      for (let k = 0; i && k < w; k++) {
        if (pointe) idx.push(av[k], av[k + 1], rang[0]);
        else idx.push(av[k], av[k + 1], rang[k], av[k + 1], rang[k + 1], rang[k]);
      }
      av = rang;
    }
  };
  bande(segTige, coteTige, 0, (y) => [y, 0, 1, 0], false);
  const N = 84;
  // Toujours les mêmes lames, dans le même ordre : passer d'un détail à l'autre ne déplace rien.
  for (let i = 0; i < N; i++) {
    const rang = ((i * 23) % N) / N;
    const t = 0.05 + 0.95 * ((i + r() * 0.7) / N) ** 0.86;
    const az = i * 2.399 + r() * 0.9, long = (0.8 + 0.5 * r()) * (1 - 0.5 * Math.max(0, t - 0.86) / 0.14) * (0.62 + 0.38 * Math.min(1, t * 4));
    if (rang >= lames / N) continue;
    const l = [t, az, long, rang];
    bande(pas, travers, 1, () => l, true);
    if (flotteurs) {
      const bas = pt(0, 0, 2, l), haut = pt(0, 1, 2, l);
      const c = [0, 1, 2, 3].map((k) => pt(k / 2 - 1, 0.55, 2, l));
      for (let k = 0; k < 4; k++) idx.push(bas, c[(k + 1) % 4], c[k], haut, c[k], c[(k + 1) % 4]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(a, 4));
  g.setIndex(idx);
  return g;
};

export const maillesVarech = () => [maille(84, 5, 2, true, 20, 2), maille(50, 3, 1, false, 13, 1), maille(27, 2, 1, false, 6, 1)];

export const matiereVarech = (eau: Uniformes, jusque: number[]) => matiere(eau, /* glsl */ `
in vec4 aL; in vec4 iA; in vec4 iB; in vec4 iC;
centroid out vec3 vL; centroid out vec3 vS; flat out vec4 vI;
uniform vec3 uJusque;
/* La tige : elle s'élance, plie dans le courant, ondule. t de 0 à 1. */
vec3 tige(float t, float H, float ph, vec2 pied, vec3 cou){
  float l = t * H, k = t * t * (1.6 - .6 * t);
  float o = uTemps * .55 + ph * 6.28;
  vec3 p = vec3(iC.x, 0., iC.z) * (1. - exp(-l * .3)) * 1.1;
  p += cou * k * H * .15;
  p.x += (sin(l * .42 - o) * .34 + sin(l * .19 - o * .6 + 2.) * .75) * smoothstep(0., .35, t);
  p.z += (cos(l * .37 - o * .9 + ph * 9.) * .34 + sin(l * .23 + o * .5) * .65) * smoothstep(0., .35, t);
  p.y = l * (1. - .07 * k * dot(cou, cou));
  return p;
}
void main(){
  vec3 pied = iA.xyz; float ph = iB.w, d = distance(pied, uCam);
  float g = garde(pied, iB.y), H = iB.x * mix(.4, 1., g);
  vec3 cou = courant(pied.xz);
  float t = aL.x, u = position.x, v = position.y;
  vec3 c = tige(t, H, ph, pied.xz, cou), T = normalize(tige(t + .012, H, ph, pied.xz, cou) - c);
  vec3 p, n; vS = vec3(0.); float large = 0.;
  vec3 versCam = normalize(uCam - pied - c);
  if (position.z < .5) {
    // Un ruban tourné vers l'œil, jamais plus fin qu'un pixel.
    vec3 s = normalize(cross(T, versCam));
    float e = mix(.016, .008, t) + d * .00042;
    p = c + s * u * e + versCam * (1. - u * u) * e * .6;
    n = normalize(s * u + versCam * .7);
  } else {
    // Les lames se raréfient avec la distance ; celles qui restent s'élargissent.
    float seuil = d < uJusque.x ? mix(1.12, .595, adouci(uJusque.x * .35, uJusque.x * .95, d)) : mix(.595, .32, adouci(uJusque.x * 1.1, uJusque.y * .95, d));
    float la = adouci(0., .12, seuil - aL.w) * g * adouci(1.2, 1.8, distance(pied + c, uCam));
    float gros = mix(1., 2.3, adouci(6., 60., d));
    float az = aL.y + iA.w, L = aL.z * iB.z * la;
    vec3 r = vec3(cos(az), 0., sin(az));
    r = normalize(r - T * dot(r, T));
    float o = uTemps * 1.25 + az * 3. + ph * 20. - t * H * .5;
    vec3 d0 = normalize(r * .85 + T * .6 + cou * .6);
    vec3 b = cou * 1.35 + vec3(0., -.75 + .55 * sin(az * 5.), 0.);
    if (position.z > 1.5) {
      vec3 s = normalize(cross(d0, T)), q = cross(s, d0);
      float a = u * 3.14159, R = step(.1, v) * step(v, .9) * .034;
      vec3 rad = s * cos(a) + q * sin(a);
      p = c + d0 * (v * .17) * la + rad * R * la; n = normalize(rad * R * 20. + d0 * (v - .5)); v = 0.;
    } else {
      vec3 cote = normalize(cross(d0, T));
      vec3 haut = cross(cote, d0);
      float w1 = sin(v * 4.6 - o), w2 = cos(v * 4.6 - o);
      p = c + d0 * .12 * la + L * (d0 * v + b * v * v * .5 + haut * w1 * .1 * v + cote * sin(v * 3.1 - o * .7) * .09 * v);
      vec3 D = normalize(d0 + b * v + haut * (w2 * .46 * v + w1 * .1));
      vec3 S = normalize(cross(D, haut + r * .001)), N = cross(S, D);
      float tw = sin(az * 7.) * .8 + v * (1.5 * sin(az * 11.) + .7 * sin(o * .6 + 1.));
      S = S * cos(tw) + N * sin(tw); N = cross(S, D);
      // Lancéolée : large dès la base, longue pointe.
      float pr = pow(min(v * 3.4 + .06, 1.), .7) * pow(max(1. - v, 0.), .62);
      // Trop près des yeux, la lame s'affine puis s'efface.
      large = L * .078 * pr * gros * adouci(1.2, 2.6, distance(pied + p, uCam));
      p += S * u * large - N * u * u * large * .35 + N * sin(v * 17. + az * 9.) * u * large * .28;
      n = normalize(N + S * u * .55); vS = D;
    }
  }
  // La plante s'ouvre devant le nageur.
  vP = pied + p;
  vec3 e = vP - uCam; float de = length(e);
  vP += vec3(e.x, 0., e.z) / max(length(e.xz), .05) * 1.5 * exp(-de * de * .55);
  vN = n; vL = vec3(u, v, t); vI = vec4(iB.z, aL.y, position.z, aL.w);
  vSol = soleilA(vP) * mix(.07, 1., ombreSimple(vP + uSoleil * 1.1)) * mix(.3, 1., t * t);
  baigner(vP);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, /* glsl */ `
centroid in vec3 vL; centroid in vec3 vS; flat in vec4 vI;
void main(){
  vec3 V = normalize(uCam - vP), n = normalize(vN);
  float k = hash21(vec2(vI.y * 7.3, vI.w * 31.)), bord = abs(vL.x);
  vec3 alb = mix(vec3(.060, .042, .010), vec3(.125, .080, .018), k), passe = mix(vec3(.30, .115, .012), vec3(.80, .36, .035), k);
  float ao = mix(.3, 1., vL.z) * mix(.55, 1., adouci(0., .3, vL.y));
  if (vI.z < .5) { alb = vec3(.13, .085, .025); passe = vec3(.16, .08, .012); }
  else if (vI.z > 1.5) { alb = vec3(.42, .32, .09); passe *= .9; }
  else {
    // Gaufrage de la lame, nervure, bord mince qui laisse passer plus de lumière, vieilles lames piquetées.
    float pres = adouci(26., 5., distance(vP, uCam));
    float pli = sin(vL.y * 46. + bord * 6. + vI.y * 5.) * (.3 + bord) * pres;
    n = normalize(n + vS * pli * .3);
    float nerv = 1. - adouci(.03, .16, bord);
    passe *= (1. - .45 * nerv * pres) * mix(.72, 1.35, bord * bord) * (1. + .22 * pli);
    alb *= 1. + .3 * nerv * pres;
    float pique = texture(tDetail, vec2(vL.x * .06, vL.y * .35) + vI.yw * 3.7).b;
    float age = adouci(.52, .74, pique + .18 * k - .1 * vL.z) * pres;
    passe *= 1. - .6 * age; alb = mix(alb, vec3(.33, .30, .22), age * .35);
  }
  vec3 c = lame(alb, passe, n, V, vSol * maille(vP), ao);
  // Peau humide.
  vec3 h = normalize(uSoleil + V); float sp = pow(abs(dot(n, h)), 38.);
  c += vSol * sp * .05 * maille(vP);
  rendre(c);
}`, PORTEE_VARECH, { uJusque: { value: new THREE.Vector3(jusque[0], jusque[1], 0) } });
