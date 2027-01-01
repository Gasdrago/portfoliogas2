/** La lumière : une lampe qui a une taille, des ombres calculées sur la forme exacte des robots. */
import { COTES } from './robots';

const f = (n: number) => n.toFixed(4);

export const COMMUN = (n: number) => /* glsl */ `
#define N ${n}
uniform vec4 uRob[N];      // x, y, hauteur, cap
uniform vec4 uEtat[N];     // croisés, accélère, signal visible, désigné
uniform vec3 uFeu[N];      // couleur du feu arrière, intensité comprise
uniform ivec2 uGene[N];    // les deux robots les plus proches derrière chaque feu
uniform vec3 uLampe;       // centre du globe
uniform vec3 uLumiere;     // couleur et intensité de la lampe
uniform float uNuit;       // clarté de la nuit
uniform float uTemps;
const float RL = ${f(COTES.lampe.rayon)};
const float PI = 3.14159265;

vec2 tourne(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
float hachage(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bruit(vec2 p){ vec2 i = floor(p), t = fract(p); t = t * t * (3. - 2. * t); return mix(mix(hachage(i), hachage(i + vec2(1, 0)), t.x), mix(hachage(i + vec2(0, 1)), hachage(i + vec2(1, 1)), t.x), t.y); }

/* Le câble, du capteur (u = 0) à la borne du moteur (u = 1), dans le repère du robot. s : +1 à gauche, -1 à droite. */
vec3 cable(float u, float s, float c, vec3 prise){
  // Le câble file au-dessus de la coque, puis sa fiche se plante droit dans la borne.
  float t = clamp((u - .78) / .12, 0., 1.) * PI * .5, q = u < .78 ? u * 1.1923 : .93 + .07 * sin(t);
  float h = q * q * (3. - 2. * q), passe = c * (1. - c) * 4.;
  float d = s * (1. - 2. * c);
  float y = s * .137 * (1. - h) + d * .24 * h;
  float z = .325 + .04 * smoothstep(0., .7, q) + .03 * sin(PI * q) - .03 * (1. - cos(t)) - .055 * clamp((u - .9) / .1, 0., 1.);
  z += (s > 0. ? .058 : .004) * c * exp(-pow((q - .5) / .17, 2.));
  z += passe * h * (s > 0. ? .2 : .1);
  return vec3(.27 - .47 * q - passe * h * .06 * s, y, z) + prise * h * h;
}

/* Distance d'un rayon P->L à un ellipsoïde centré en C, d'axes k (repère tourné de a), rapportée à la pénombre. */
float oeuf(vec3 P, vec3 L, vec3 C, float a, vec3 k, float r){
  vec3 p = P - C, d = L - P;
  p.xy = tourne(p.xy, -a); d.xy = tourne(d.xy, -a);
  p /= k; d /= k;
  float t = clamp(-dot(p, d) / dot(d, d), 0., 1.);
  float w = max(r * t / min(k.y, k.z), .02);
  float e = length(p + d * t) - 1.;
  return t <= 0. ? 1. : smoothstep(-w, w, e);
}

/* Ce qu'un robot laisse passer entre P et L. corps : tester la coque ; capteurs : lesquels tester. */
float masque(vec3 P, vec3 L, float r, vec4 R, bool corps, bool roues, vec2 capteurs){
  vec2 D = L.xy - P.xy, q = R.xy - P.xy;
  float l2 = max(dot(D, D), 1e-5), t = clamp(dot(q, D) / l2, 0., 1.);
  if (length(q - D * t) > .66 + r * t) return 1.;
  float v = 1., dz = L.z - P.z, sinE = clamp(dz / sqrt(l2 + dz * dz), .15, 1.);
  float haut = .27 + R.z, bas = .05 + R.z;
  if (corps && P.z < haut - .002) {
    float t0 = clamp((bas - P.z) / dz, 0., 1.), t1 = clamp((haut - P.z) / dz, 0., 1.);
    float tc = clamp(dot(q, D) / l2, t0, t1);
    vec2 e = q - D * tc;
    float d = length(e), long_ = d > 1e-4 ? abs(dot(e / d, D / sqrt(l2))) : 0.;
    float w = max(r * tc * mix(1., 1. / sinE, long_), .006);
    v *= smoothstep(-w, w, d - .455);
  }
  if (v < .004) return 0.;
  vec2 av = vec2(cos(R.w), sin(R.w)), co = vec2(-av.y, av.x);
  if (roues) {
    vec3 K = vec3(.15, .042, .15);
    v *= oeuf(P, L, vec3(R.xy - av * .06 + co * .475, .15 + R.z), R.w, K, r) * oeuf(P, L, vec3(R.xy - av * .06 - co * .475, .15 + R.z), R.w, K, r);
  }
  const float g = ${f(COTES.capteur.angle)};
  vec3 K = vec3(.125, .09, .09);
  if (capteurs.x > 0.) v *= oeuf(P, L, vec3(R.xy + tourne(vec2(.38, 0.), R.w + g), .325 + R.z), R.w + g, K, r);
  if (capteurs.y > 0.) v *= oeuf(P, L, vec3(R.xy + tourne(vec2(.38, 0.), R.w - g), .325 + R.z), R.w - g, K, r);
  return v;
}

/* Lumière du sol en un point, sans les ombres : sert aux rebonds et aux reflets. */
vec3 solEclaire(vec2 p){
  vec3 d = uLampe - vec3(p, 0.);
  float l2 = dot(d, d);
  return uLumiere * d.z / (l2 * sqrt(l2));
}

/* La nuit : un ciel bleu sombre, et une grande lueur froide au-dessus de l'épaule gauche. */
const vec3 LUEUR = vec3(-.49, -.5, .71);
vec3 nuit(vec3 n){ return uNuit * (vec3(.05, .066, .115) * (.55 + .45 * n.z) + vec3(.2, .275, .47) * .8 * pow(max(dot(n, LUEUR) * .5 + .5, 0.), 3.)); }
vec3 nuitReflet(vec3 r, float rug){
  float k = mix(38., 5., rug), d = max(dot(r, LUEUR), 0.);
  return uNuit * (vec3(.03, .045, .1) * (.5 + .5 * r.z) + vec3(.3, .45, .9) * (pow(d, k) * (1.6 - rug)));
}

float ggx(float nh, float a2){ float d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }

/* Une source ronde de rayon r : diffus et éclat. Renvoie l'éclairement dans dif, l'éclat dans spe. */
void source(vec3 P, vec3 n, vec3 v, vec3 L, vec3 I, float r, float rug, vec3 f0, inout vec3 dif, inout vec3 spe){
  vec3 d = L - P; float l2 = dot(d, d), l = sqrt(l2); vec3 u = d / l;
  float w = r / l, nl = dot(n, u);
  // Au ras de l'horizon, le globe ne disparaît pas d'un coup.
  float c = nl > w ? nl : pow(max(nl + w, 0.), 2.) / (4. * w);
  dif += I * c / l2;
  vec3 R = reflect(-v, n), ce = dot(d, R) * R - d;
  vec3 pr = normalize(d + ce * clamp(r / max(length(ce), 1e-4), 0., 1.));
  float a = max(rug * rug, .002), a1 = clamp(a + w * .5, 0., 1.), nh, nv = max(dot(n, v), .02), nL = max(dot(n, pr), 0.);
  vec3 h = normalize(pr + v); nh = max(dot(n, h), 0.);
  float k = (rug + 1.) * (rug + 1.) / 8., vis = 1. / ((nv * (1. - k) + k) * (nL * (1. - k) + k) * 4.);
  vec3 F = f0 + (1. - f0) * pow(1. - max(dot(v, h), 0.), 5.);
  spe += I / l2 * F * ggx(nh, a * a) * (a * a) / (a1 * a1) * vis * nL * smoothstep(-w, w, nl);
}

/* Les feux arrière, quand la lampe est éteinte. */
void feux(vec3 P, vec3 n, vec3 v, float rug, vec3 f0, int moi, inout vec3 dif, inout vec3 spe){
  for (int k = 0; k < N; k++) {
    if (k == moi || uFeu[k].r + uFeu[k].g + uFeu[k].b < .001) continue;
    vec4 R = uRob[k]; vec2 av = vec2(cos(R.w), sin(R.w));
    vec3 L = vec3(R.xy - av * .485, .17 + R.z), d = P - L;
    float l = length(d);
    if (l > 5.) continue;
    float dos = smoothstep(-.12, .55, dot(-av, d.xy) / l) * (1. - smoothstep(3.4, 5., l));
    if (dos < .002) continue;
    float o = 1.;
    for (int j = 0; j < 2; j++) { int g = uGene[k][j]; if (g >= 0 && g != moi) o *= masque(P, L, .035, uRob[g], true, true, vec2(1.)); }
    if (o < .004) continue;
    source(P, n, v, L, uFeu[k] * dos * o, .035, rug, f0, dif, spe);
  }
}

/* Rendu des tons : courbe AgX (T. Sobotka), un peu plus contrastée, puis un grain qui évite les paliers. */
vec3 tons(vec3 c){
  c = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * max(c, 0.);
  c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0., 1.);
  vec3 x2 = c * c, x4 = x2 * x2;
  c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232;
  float g = dot(c, vec3(.2126, .7152, .0722));
  c = pow(max(c, 0.), vec3(1.28));
  c = g + 1.18 * (c - g) + (pow(g, 1.28) - g);
  c = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * c;
  return clamp(c, 0., 1.);
}
`;

const SORTIR = /* glsl */ `
vec3 sortir(vec3 c){ return tons(c) + (hachage(gl_FragCoord.xy + fract(uTemps) * 61.) - .5) / 255.; }
`;

export const SOL_V = /* glsl */ `
out vec3 vP;
void main(){ vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`;

export const SOL_F = (n: number) => /* glsl */ `
precision highp float; precision highp int;
in vec3 vP; out vec4 sortie;
${COMMUN(n)}${SORTIR}
void main(){
  vec3 P = vec3(vP.xy, 0.), v = normalize(cameraPosition - P), nn = vec3(0., 0., 1.);
  float px = length(fwidth(vP.xy));
  // Un béton ciré, très calme : de grandes nuances, un grain fin qui s'efface au loin.
  float g = bruit(P.xy * 1.3) * .6 + bruit(P.xy * 4.1 + 7.) * .4, fin = bruit(P.xy * 52.) * .5 + bruit(P.xy * 117.) * .5;
  float pres = 1. - smoothstep(.004, .016, px);
  vec3 alb = vec3(.25, .25, .275) * (.9 + .2 * g) * (1. + (fin - .5) * .16 * pres);
  float rug = .44 + .12 * g + (fin - .5) * .1 * pres;
  vec3 dif = vec3(0.), spe = vec3(0.);
  float ao = 1.;
  for (int i = 0; i < N; i++) { float d = length(P.xy - uRob[i].xy); if (d < 1.2) ao *= 1. - .82 * (1. - smoothstep(.34, .78 + uRob[i].z, d)); }
  if (uLumiere.r > .0005) {
    float o = 1.;
    for (int i = 0; i < N; i++) { o *= masque(P, uLampe, RL, uRob[i], true, true, vec2(1.)); if (o < .004) break; }
    // L'ombre de son propre pied.
    float d = length(P.xy - uLampe.xy);
    o *= mix(.1, 1., smoothstep(.12, .46 + uLampe.z * .1, d));
    if (o > .003) source(P, nn, v, uLampe, uLumiere * o, RL, rug, vec3(.04), dif, spe);
  }
  feux(P, nn, v, rug, vec3(.04), -1, dif, spe);
  vec3 c = alb / PI * (dif + nuit(nn) * ao * PI * .55) + spe;
  c += nuitReflet(reflect(-v, nn), rug) * .03 * ao;
  // Le sol s'éteint au loin.
  sortie = vec4(sortir(c * (1. - smoothstep(9., 26., length(P.xy)))), 1.);
}`;

export const ROBOT_V = (n: number) => /* glsl */ `
precision highp int;
in float aPart; in float aMat; in float aRang; in vec4 aRob; in vec4 aEtat; in vec2 aTours;
out vec3 vP; out vec3 vN; out vec3 vL; flat out int vPart; flat out int vMat; flat out int vRang; flat out vec4 vEtat; flat out vec4 vRob; out vec2 vRoue;
vec2 tourne2(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
void main(){
  vec3 p = position, nn = normal;
  vPart = int(aPart + .5); vMat = int(aMat + .5); vRang = int(aRang + .5); vEtat = aEtat; vRob = aRob;
  vRoue = vec2(0.);
  if (vPart == 1 || vPart == 2) {
    float t = vPart == 1 ? aTours.x : aTours.y, y = vPart == 1 ? .475 : -.475;
    vec3 q = p - vec3(-.06, y, .15);
    vRoue = vec2(atan(q.z, q.x), length(q.xz));
    q.xz = tourne2(q.xz, -t); nn.xz = tourne2(nn.xz, -t); p = q + vec3(-.06, y, .15);
  }
  if (vPart == 7) p.y += mix(-.034, .034, aEtat.y); // le curseur
  vL = p;
  p.xy = tourne2(p.xy, aRob.w); nn.xy = tourne2(nn.xy, aRob.w);
  p += vec3(aRob.xyz); vP = p; vN = nn;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

export const CABLE_V = (n: number) => /* glsl */ `
precision highp int;
${COMMUN(n)}
in float aRang; in vec4 aRob; in vec4 aEtat; in vec3 aPrise;
out vec3 vP; out vec3 vN; out vec3 vL; flat out int vPart; flat out int vMat; flat out int vRang; flat out vec4 vEtat; flat out vec4 vRob; out vec2 vRoue;
void main(){
  // position : avancée, angle autour, côté (+1 ou -1)
  float u = position.x, s = position.z;
  vec3 tire = aPrise.z * s > 0. ? vec3(aPrise.xy, .1) : vec3(0.);
  vec3 c = cable(u, s, aEtat.x, tire), t = normalize(cable(min(u + .01, 1.), s, aEtat.x, tire) - cable(max(u - .01, 0.), s, aEtat.x, tire));
  // Le repère s'appuie sur la direction au sol : il ne se vrille pas quand le câble plonge.
  vec2 g = cable(min(u + .03, .88), s, aEtat.x, tire).xy - cable(min(max(u - .05, 0.), .8), s, aEtat.x, tire).xy;
  vec3 a = normalize(vec3(g.y, -g.x, 0.)), b = normalize(cross(a, t)); a = cross(t, b);
  float fiche = smoothstep(.893, .9, u), r = mix(.0215, .033, fiche);
  vec3 nn = a * cos(position.y) + b * sin(position.y), p = c + nn * r;
  vPart = s > 0. ? 5 : 6; vMat = s > 0. ? 3 : 4; vRang = int(aRang + .5); vEtat = aEtat; vRob = aRob; vRoue = vec2(u, fiche); vL = p;
  p.xy = tourne(p.xy, aRob.w); nn.xy = tourne(nn.xy, aRob.w);
  p += aRob.xyz; vP = p; vN = nn;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

/* Pièces : 0 coque, 1 et 2 roues, 3 et 4 capteurs, 5 et 6 câbles, 7 curseur, 8 bornes, 9 feu.
   Matières : 0 ivoire, 1 noir, 2 verre, 3 rouge, 4 bleu, 5 laiton, 6 feu, 7 gomme, 8 creux. */
export const ROBOT_F = (n: number) => /* glsl */ `
precision highp float; precision highp int;
in vec3 vP; in vec3 vN; in vec3 vL; flat in int vPart; flat in int vMat; flat in int vRang; flat in vec4 vEtat; flat in vec4 vRob; in vec2 vRoue;
out vec4 sortie;
${COMMUN(n)}${SORTIR}
uniform vec4 uSignal[N];   // lecture gauche, droite, puis avancée des impulsions
uniform vec3 uTeinte[N];
void main(){
  vec3 nn = normalize(vN), v = normalize(cameraPosition - vP);
  if (!gl_FrontFacing) nn = -nn;
  vec3 alb = vec3(.8, .765, .69), f0 = vec3(.04), emis = vec3(0.); float rug = .36, vernis = 1.;
  if (vMat == 1) { alb = vec3(.014, .014, .017); rug = .46; }
  else if (vMat == 2) { alb = vec3(.004, .005, .012); rug = .05; f0 = vec3(.07); vernis = 2.2; }
  else if (vMat == 3) { alb = vec3(.82, .085, .03); rug = .33; }
  else if (vMat == 4) { alb = vec3(.02, .15, .78); rug = .33; }
  else if (vMat == 5) { alb = vec3(0.); f0 = vec3(.86, .6, .27); rug = .27; }
  else if (vMat == 6) { alb = vec3(.5, .46, .42); rug = .3; emis = uFeu[vRang] * 3.2 + uTeinte[vRang] * vEtat.w * 1.6; }
  else if (vMat == 7) {
    alb = vec3(.02, .02, .022); rug = .72;
    // Les crampons : on voit la roue tourner.
    if (vRoue.y > .138) { float c = fract(vRoue.x / (2. * PI) * 22.); alb *= .45 + 1.9 * smoothstep(.0, .12, c) * (1. - smoothstep(.55, .67, c)); }
  } else if (vMat == 8) { alb = vec3(.01); rug = .7; vernis = 0.; }

  if (vPart == 5 || vPart == 6) {
    // Le signal court du capteur au moteur : plus il y a de lumière, plus il est serré.
    vec2 s = vPart == 5 ? uSignal[vRang].xz : uSignal[vRang].yw;
    if (vRoue.y > .5) alb = mix(alb, vec3(.03), .55);
    else {
      float ph = fract(vRoue.x * 2.2 - s.y);
      emis += alb * vEtat.z * smoothstep(.62, .97, ph) * (1. - smoothstep(.97, 1., ph)) * (.15 + 2.8 * s.x);
    }
  }

  bool coque = vPart == 0 || vPart == 7 || vPart == 8 || vPart == 9;
  vec3 dif = vec3(0.), spe = vec3(0.);
  float ao = 1.;
  if (vPart == 0 && nn.z > .5) {
    // Au pied des capteurs et sous les câbles, la coque s'assombrit.
    const float g = ${f(COTES.capteur.angle)};
    for (int k = -1; k <= 1; k += 2) { vec2 q = tourne(vL.xy, -g * float(k)) - vec2(.375, 0.); q = max(abs(q) - vec2(.07, .01), 0.); ao *= mix(.35, 1., smoothstep(.02, .13, length(q))); }
  }
  if (uLumiere.r > .0005) {
    vec3 P = vP + nn * .004; float o = 1.;
    for (int i = 0; i < N; i++) {
      if (i == vRang) continue;
      o *= masque(P, uLampe, RL, uRob[i], true, true, vec2(1.));
      if (o < .004) break;
    }
    if (o > .004) o *= masque(P, uLampe, RL, vRob, !coque && vPart > 0 && vPart < 3, false, vec2(vPart == 3 ? 0. : 1., vPart == 4 ? 0. : 1.));
    if (o > .004 && coque && nn.z > .6) {
      // L'ombre fine des câbles sur la coque.
      vec3 L = uLampe - vRob.xyz; L.xy = tourne(L.xy, -vRob.w);
      for (int k = -1; k <= 1; k += 2) {
        float s = float(k); vec2 q = vL.xy; float u = clamp((.27 - q.x) / .5604, 0., .78), h = .07;
        for (int i = 0; i < 3; i++) { vec3 c = cable(u, s, vEtat.x, vec3(0.)); h = max(c.z - vL.z, .004); q = vL.xy + (L.xy - vL.xy) * h / max(L.z - vL.z, .1); u = clamp((.27 - q.x) / .5604, 0., .78); }
        vec3 c = cable(u, s, vEtat.x, vec3(0.)), c2 = cable(u + .02, s, vEtat.x, vec3(0.));
        vec2 e = q - c.xy, tt = normalize(c2.xy - c.xy);
        float ec = u > .001 && u < .779 ? abs(e.x * tt.y - e.y * tt.x) : length(e);
        float w = max(RL * h / max(length(L - vL), .2), .003);
        o *= mix(1. - min(1., .022 / w), 1., smoothstep(max(.022 - w, 0.), .022 + w, ec));
      }
    }
    if (o > .003) source(vP, nn, v, uLampe, uLumiere * o, RL, rug, f0, dif, spe);
  }
  feux(vP, nn, v, rug, f0, vRang, dif, spe);

  // Ce que le sol éclairé renvoie sous le robot, et la nuit.
  vec3 rebond = solEclaire(vRob.xy + normalize(uLampe.xy - vRob.xy + 1e-4) * .55) * .05 * (.5 - .5 * nn.z + .12);
  float sous = smoothstep(-.02, .22, vP.z - vRob.z * .5);
  vec3 c = alb / PI * (dif + (nuit(nn) * PI * .8 + rebond * PI) * ao * mix(.35, 1., sous)) + spe * (vernis > 1. ? 1.3 : 1.);
  vec3 r = reflect(-v, nn); float fr = pow(1. - max(dot(nn, v), 0.), 5.);
  vec3 F = f0 + (max(vec3(1. - rug), f0) - f0) * fr;
  vec3 env = nuitReflet(r, rug);
  if (r.z < -.03) { vec2 q = vP.xy + r.xy * min(vP.z / -r.z, 3.); env += solEclaire(q) * .055; }
  c += env * F * vernis * ao * 1.6;
  sortie = vec4(sortir(c + emis), 1.);
}`;

export const LAMPE_F = (n: number) => /* glsl */ `
precision highp float; precision highp int;
in vec3 vP; in vec3 vN; flat in int vMat; out vec4 sortie;
${COMMUN(n)}${SORTIR}
void main(){
  vec3 nn = normalize(vN), v = normalize(cameraPosition - vP);
  float nv = max(dot(nn, v), 0.);
  vec3 c, r = reflect(-v, nn);
  if (vMat == 0) {
    // Opale : la lumière emplit le globe, un peu plus chaude sur les bords.
    c = alb_opale(nv) * uLumiere;
    c += vec3(.5, .49, .47) * nuit(nn) * .9 + nuitReflet(r, .12) * (.05 + .6 * pow(1. - nv, 5.));
  } else {
    vec3 dif = vec3(0.), spe = vec3(0.), f0 = vec3(.86, .6, .27);
    source(vP, nn, v, uLampe, uLumiere, RL, .24, f0, dif, spe);
    feux(vP, nn, v, .24, f0, -1, dif, spe);
    c = spe * .6 + (nuitReflet(r, .24) * 1.4 + nuit(nn) * .12) * f0;
    if (r.z < 0.) c += solEclaire(vP.xy + r.xy * min(vP.z / -r.z, 2.)) * .05 * f0;
  }
  sortie = vec4(sortir(c), 1.);
}`.replace('void main(){', `vec3 alb_opale(float nv){ return mix(vec3(.5, .4, .28), vec3(1., 1., 1.), smoothstep(0., .8, nv)) * 1.15; }
void main(){`);

export const LAMPE_V = /* glsl */ `
precision highp int;
in float aMat; out vec3 vP; out vec3 vN; flat out int vMat;
void main(){ vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vN = normal; vMat = int(aMat + .5); gl_Position = projectionMatrix * viewMatrix * p; }`;

/* Les traînées : un ruban tourné vers l'œil, qui pâlit avec l'âge. */
export const TRAINEE_V = /* glsl */ `
in vec3 aAvant; in vec3 aAutre; in float aCote; in float aNe; in vec3 aTeinte;
uniform float uTemps, uDuree, uLarge; uniform vec2 uEcran;
out float vCote; out float vAge; out vec3 vTeinte;
void main(){
  mat4 M = projectionMatrix * viewMatrix;
  vec4 a = M * vec4(position, 1.), b = M * vec4(aAutre, 1.), c = M * vec4(aAvant, 1.);
  vec2 p = a.xy / a.w, d1 = (b.xy / b.w - p) * uEcran, d0 = (p - c.xy / c.w) * uEcran;
  float l1 = length(d1), l0 = length(d0);
  d1 = l1 > 1e-4 ? d1 / l1 : vec2(0.); d0 = l0 > 1e-4 ? d0 / l0 : d1;
  vec2 m = d0 + d1; float lm = length(m);
  // À chaque point, le ruban prend la bissectrice : pas de cassure dans les virages.
  m = lm > .3 ? m / lm : (l1 > 1e-4 ? d1 : d0);
  float fin = uLarge * projectionMatrix[1][1] * uEcran.y * .5 / a.w, px = max(fin, 1.1);
  a.xy += vec2(-m.y, m.x) * aCote * px * 2. / uEcran * a.w;
  vCote = aCote; vAge = (uTemps - aNe) / uDuree; vTeinte = aTeinte * min(1., fin / 1.1 + .25);
  gl_Position = aNe < 0. ? vec4(2., 2., 2., 1.) : a;
}`;
export const TRAINEE_F = /* glsl */ `
precision highp float;
in float vCote; in float vAge; in vec3 vTeinte; uniform float uForce; out vec4 sortie;
void main(){
  float k = (1. - vCote * vCote); k *= k;
  float age = clamp(vAge, 0., 1.), f = (1. - age) * (1. - age) * smoothstep(0., .004, vAge);
  sortie = vec4(pow(vTeinte, vec3(.72)) * (k * f * uForce) + vec3(1., .95, .9) * pow(k, 8.) * f * f * f * uForce * .22, 1.);
}`;
