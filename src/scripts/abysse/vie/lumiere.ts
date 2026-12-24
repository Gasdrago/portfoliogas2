/** Lumière des vivants : calculée aux sommets quand c'est possible, pour que les forêts restent légères. */
import * as THREE from 'three';
import { BRUIT, EAU } from '../glsl';
import type { Uniformes } from '../matieres';
import type { Portee } from './champ';

/** Le même texte sert aux deux étages ; seul le grain des ombres dépend du pixel. */
const EAU_SOMMET = EAU.replace(/gl_FragCoord\.xy/g, 'vec2(.5)');

export const SOMMET = /* glsl */ `
precision highp float; precision highp int;
${BRUIT}
${EAU_SOMMET}
uniform vec3 uPortee; uniform float uPart;
// centroid : sinon, au bord des lames très fines, l'anticrénelage extrapole et fait des points blancs.
centroid out vec3 vP; centroid out vec3 vN; centroid out vec3 vSol; centroid out vec3 vPasse; centroid out vec3 vVoile;

/* Part des plants gardée à cette distance (voir champ.ts), puis taille de celui-ci. */
float part(float d){
  float a = clamp((d - uPortee.x) / (uPortee.y * .8 - uPortee.x), 0., 1.), b = clamp((d - uPortee.y * .8) / (uPortee.y * .2), 0., 1.);
  return (1. + (uPortee.z - 1.) * sqrt(a)) * (1. - b) * uPart;
}
float garde(vec3 pied, float rang){ return adouci(0., .1 * uPart, part(distance(pied.xz, uCam.xz)) - rang); }

/* Le courant : une houle lente qui traverse tout le monde, la même pour chaque plante. */
vec3 courant(vec2 q){
  float a = sin(dot(q, vec2(.043, .027)) - uTemps * .42), b = sin(dot(q, vec2(-.031, .052)) + uTemps * .31 + 1.7);
  return vec3(.55 + .5 * a + .2 * b, 0., .25 + .42 * b - .16 * a);
}
float ombreSimple(vec3 p){
  vec4 s = uOmbre * vec4(p, 1.); vec3 c = s.xyz * .5 + .5;
  if (any(lessThan(c.xy, vec2(.01))) || any(greaterThan(c.xy, vec2(.99))) || c.z > 1.) return 1.;
  // texture() et non textureLod() : sous Windows, Direct3D refuse la seconde à l'étage des sommets.
  return .5 * texture(tOmbre, vec3(c.xy, c.z - .004)) + .5 * texture(tOmbre, vec3(c.xy + uTexel * 5., c.z - .004));
}
/* Ce que l'eau fait entre ce point et l'œil. */
void baigner(vec3 p){
  vec3 v = p - uCam; float d = max(length(v), .01);
  vPasse = passage(uCam, v / d, d); vVoile = diffusion(uCam, v / d, d);
}
/* La même, pour une bête qui s'efface : à 0, il ne reste d'elle que l'eau. */
void baigner(vec3 p, float present){
  vec3 v = p - uCam; float d = max(length(v), .01), l = d * mix(6., 1., present);
  vPasse = passage(uCam, v / d, l); vVoile = diffusion(uCam, v / d, l);
}
mat3 repere(vec3 n){ vec3 t = normalize(cross(n, vec3(.03, .02, 1.))); return mat3(t, n, cross(t, n)); }
mat2 tourne(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
`;

export const PIXEL = /* glsl */ `
precision highp float; precision highp int;
${BRUIT}
${EAU}
centroid in vec3 vP; centroid in vec3 vN; centroid in vec3 vSol; centroid in vec3 vPasse; centroid in vec3 vVoile;
out vec4 sortie;
/* Caustique à une seule lecture, assez pour une feuille ou une écaille. */
float maille(vec3 p){ float c = texture(tEau, versSurface(p) / 7.1).g * 8.6; return mix(1., min(.3 + c * .62 + c * c * .05, 3.2), adouci(0., 1.6, -p.y)); }
/* Sortie commune : l'eau par-dessus, et rien d'aberrant pour l'éclat. */
void rendre(vec3 c){ sortie = vec4(clamp(c, 0., 12.) * vPasse + vVoile, 1.); }
/* Une lame mince : ce qu'elle renvoie, et ce qui la traverse à contre-jour. */
vec3 lame(vec3 alb, vec3 passe, vec3 n, vec3 V, vec3 sol, float ao){
  float s = dot(n, uSoleil), v = dot(n, V);
  float meme = adouci(-.12, .12, s * v), force = abs(s) * .8 + .2;
  float contre = pow(max(dot(-V, uSoleil), 0.), 5.);
  vec3 na = v < 0. ? -n : n;
  // Sous la voûte, les feuilles se détachent du fond : l'œil s'est habitué.
  if (uAbri > .001) ao *= 1. + 1.5 * abri(enGrotte(vP));
  return alb * (sol * force * meme * .318 + ambiante(vP, na) * ao)
    + passe * (sol * force * (1. - meme * .75) * (.3 + 1.1 * contre) + ambiante(vP, vec3(0., 1., 0.)) * .22 * ao);
}
`;

export const matiere = (eau: Uniformes, sommet: string, pixel: string, p: Portee | null, plus: Uniformes = {}, options: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: SOMMET + sommet,
    fragmentShader: PIXEL + pixel,
    side: THREE.DoubleSide,
    uniforms: { ...eau, uPortee: { value: p ? new THREE.Vector3(p.plein, p.fin, p.reste) : new THREE.Vector3(1e6, 1e7, 1) }, uPart: { value: 1 }, ...plus },
    ...options,
  });
