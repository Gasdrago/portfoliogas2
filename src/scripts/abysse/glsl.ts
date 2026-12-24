/** Morceaux de GLSL partagés par toutes les matières. Tout est en GLSL ES 3.00. */
import { GROTTE } from './grotte';

export const BRUIT = /* glsl */ `
float hash21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec2 hash22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float adouci(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
`;

/** L'eau : ce que la lumière devient entre la surface, l'objet et l'œil. */
export const EAU = /* glsl */ `
uniform vec3 uCam;
uniform float uTemps;
uniform vec3 uSoleil;
uniform vec3 uLumiere;
uniform vec3 uTeinte;
uniform vec3 uHaut;
uniform vec3 uSigma;
uniform vec3 uKd;
uniform sampler2D tEau;
uniform sampler2D tDetail;
uniform highp sampler2DShadow tOmbre;
uniform mat4 uOmbre;
uniform float uTexel;
${GROTTE}
/* L'eau n'a pas la même couleur vers le large et vers la surface. */
vec3 teinteVers(float y){ return mix(uTeinte, uHaut, adouci(-.02, .40, y)); }
/* Lumière diffusée le long du regard : intégrale exacte d'une eau qui s'assombrit avec la profondeur. */
vec3 diffusion(vec3 ro, vec3 rd, float d){
  vec3 a = max(uSigma - uKd * rd.y, vec3(.0012));
  vec3 i = (1. - exp(-a * d)) / a;
  if (uAbri > .001) i -= penombre(ro, rd, d, a);
  float mu = max(dot(rd, uSoleil), 0.);
  float phase = .82 + .38 * mu * mu + 1.1 * pow(mu, 12.);
  return teinteVers(rd.y) * uSigma * exp(uKd * min(ro.y, 0.)) * i * phase;
}
vec3 voile(vec3 c, vec3 p, float part){
  vec3 v = p - uCam; float d = length(v); vec3 rd = v / d;
  d *= part;
  return c * exp(-uSigma * d) + diffusion(uCam, rd, d);
}
vec3 soleilA(vec3 p){ return uLumiere * exp(uKd * min(p.y, 0.) / uSoleil.y); }
vec2 versSurface(vec3 p){ return p.xz - uSoleil.xz * (p.y / uSoleil.y); }

/* Réseau de lumière projeté depuis la surface, adouci au loin. */
vec3 caustique(vec3 p, float d){
  vec2 q = versSurface(p);
  vec2 o = vec2(.0028, .0016);
  // Deux mailles tournées l'une contre l'autre : la répétition ne se voit pas.
  vec2 u = q / 7.1, w = mat2(.8, .6, -.6, .8) * q / 16.3 + .37;
  vec3 a = vec3(texture(tEau, u + o).g, texture(tEau, u).g, texture(tEau, u - o).g) * 8.6;
  float b = texture(tEau, w).g * 8.6;
  vec3 c = a * (.35 + .65 * b);
  c = min(.24 + c * .64 + c * c * .045, vec3(3.6));
  return mix(c, vec3(.95), adouci(40., 110., d));
}
float ombre(vec3 p, vec3 n){
  vec4 s = uOmbre * vec4(p + n * .12, 1.);
  vec3 c = s.xyz * .5 + .5;
  if (any(lessThan(c.xy, vec2(.004))) || any(greaterThan(c.xy, vec2(.996))) || c.z > 1.) return uAbri > .001 ? 1. - abri(enGrotte(p)) : 1.;
  c.z -= .0009;
  float r = hash21(gl_FragCoord.xy) * 6.2831;
  mat2 m = mat2(cos(r), sin(r), -sin(r), cos(r)) * uTexel;
  float t = 0.;
  t += texture(tOmbre, vec3(c.xy + m * vec2(-1.3, -.5), c.z));
  t += texture(tOmbre, vec3(c.xy + m * vec2(.6, -1.6), c.z));
  t += texture(tOmbre, vec3(c.xy + m * vec2(1.7, .4), c.z));
  t += texture(tOmbre, vec3(c.xy + m * vec2(-.4, 1.5), c.z));
  t += texture(tOmbre, vec3(c.xy, c.z));
  vec2 bord = smoothstep(vec2(.5), vec2(.42), abs(c.xy - .5));
  return mix(1., t / 5., bord.x * bord.y);
}
/* Lumière du dessus, eau tout autour, rebond du sable. */
vec3 ambiante(vec3 p, vec3 n){
  float h = n.y * .5 + .5;
  vec3 prof = exp(uKd * min(p.y, 0.) * 1.1);
  vec3 ciel = mix(mix(uTeinte, uHaut, .6 * h), vec3(1.), .16) * prof;
  vec3 r = ciel * (.1 + .78 * h * h) + uTeinte * prof * vec3(1.15, 1., .8) * .13 * (1. - h);
  if (uAbri > .001) { vec3 l = enGrotte(p); float a = abri(l); if (a > .001) r = mix(r, jourDedans(l, n, mix(uTeinte, vec3(1.), .05) * prof, soleilA(p)), a); }
  return r;
}
/* Ce qu'un reflet verrait : eau claire vers le haut, profonde vers le bas. */
vec3 reflet(vec3 p, vec3 r){
  vec3 prof = exp(uKd * min(p.y, 0.));
  float h = adouci(-.5, 1., r.y);
  float s = pow(max(dot(r, uSoleil), 0.), 26.);
  return teinteVers(r.y) * prof * (.12 + 1.5 * h * h) + soleilA(p) * s * .9;
}

struct Relief { float h; float t; vec3 n; };
Relief relief(vec3 p, vec3 n, float e){
  vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z;
  vec4 x = texture(tDetail, p.zy * e), y = texture(tDetail, p.xz * e), z = texture(tDetail, p.xy * e);
  Relief r;
  r.h = x.b * w.x + y.b * w.y + z.b * w.z;
  r.t = x.a * w.x + y.a * w.y + z.a * w.z;
  vec2 a = x.rg * 2. - 1., b = y.rg * 2. - 1., c = z.rg * 2. - 1.;
  r.n = vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c.x, c.y, 0.) * w.z;
  return r;
}
`;
