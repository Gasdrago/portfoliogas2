/**
 * La grotte de Pétra : une île creuse. On entre sous l'eau par une gorge, on respire dans une salle
 * à ciel ouvert où la façade trempe dans un lac, on repart par le fond.
 * Repère du monument. Les mêmes nombres que dans scripts/blender/abysse/grotte.py.
 */
import * as THREE from 'three';
import { PLAN } from './plan-grotte';
import { SITES } from './plan';

const SITE = SITES.find((s) => s.id === 'petra')!;
const C = Math.cos(SITE.cap), N = Math.sin(SITE.cap);
export const REPERE = { x: SITE.x, y: SITE.y, z: SITE.z, c: C, s: N };

/** La salle : une ellipse, au bruit de la roche près. */
export const SALLE = { x: 0, y: 1, z: 32, rx: 44, ry: 31, rz: 50 };
/** Le soleil, vu d'ici, et ce que vise chaque puits : x, y, z, rayon. Le premier est la grande ouverture. */
export const SOLEIL = [-0.4625, 0.8008, 0.3807];
export const PUITS = [[1, 9, 20, 18], [-23, 0.7, 60, 4.8], [31, 0.7, 47, 4]];
/** Les îlots du lac : x, z, rayon. */
export const ILOTS = [[-13, 49, 2], [14.5, 60, 2.6], [-19.5, 35, 1.6], [22, 36, 1.7]];
/** L'eau libre devant les deux bouches : rien ne doit les boucher. Deux points et une demi-largeur. */
const BOUCHES = [[16, 118, 22, 172, 15], [62, -2, 96, -40, 14]];

export const versGrotte = (x: number, z: number): [number, number] => [(x - SITE.x) * C - (z - SITE.z) * N, (x - SITE.x) * N + (z - SITE.z) * C];
export const versMonde = (x: number, z: number): [number, number] => [SITE.x + x * C + z * N, SITE.z - x * N + z * C];

let plan: Uint8Array | undefined;
/** Mètres d'eau libre jusqu'à la paroi de l'île, au fond de la mer ; 0 dedans, 99 loin d'elle. */
export const large = (x: number, z: number): number => {
  if ((x - SITE.x) ** 2 + (z - SITE.z) ** 2 > 24000) return 99;
  const [a, b] = versGrotte(x, z), u = (a - PLAN.x0) / PLAN.pas, v = (b - PLAN.z0) / PLAN.pas;
  if (u < 0 || v < 0 || u >= PLAN.nx - 1 || v >= PLAN.nz - 1) return 99;
  plan ??= Uint8Array.from(atob(PLAN.octets), (c) => c.charCodeAt(0));
  const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = i * PLAN.nz + j;
  return ((plan[k] * (1 - g) + plan[k + 1] * g) * (1 - f) + (plan[k + PLAN.nz] * (1 - g) + plan[k + PLAN.nz + 1] * g) * f) / 8;
};

/** Devant une bouche de la grotte. */
export const devantBouche = (x: number, z: number, r = 0) => {
  const [a, b] = versGrotte(x, z);
  return BOUCHES.some(([ax, az, bx, bz, l]) => {
    const vx = bx - ax, vz = bz - az, t = Math.min(1, Math.max(0, ((a - ax) * vx + (b - az) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(a - ax - vx * t, b - az - vz * t) < l + r;
  });
};

/** Au-dessus du lac : le seul endroit du monde où l'on sort la tête de l'eau. */
export const surLeLac = (x: number, z: number, marge = 0) => {
  const [a, b] = versGrotte(x, z);
  return Math.hypot((a - SALLE.x) / (SALLE.rx - marge), (b - SALLE.z) / (SALLE.rz - marge)) < 1;
};

/** Le jour qui arrive là, de 0 à 1 : distance à l'axe des puits. Coordonnées du monument. */
export const jour = (x: number, y: number, z: number) => {
  let j = 0;
  for (const [px, py, pz, r] of PUITS) {
    const a = x - px, b = y - py, c = z - pz, t = a * SOLEIL[0] + b * SOLEIL[1] + c * SOLEIL[2];
    const d = Math.sqrt(Math.max(0, a * a + b * b + c * c - t * t)) - r;
    j = Math.max(j, 1 - Math.min(1, Math.max(0, d / 9)));
  }
  return j;
};

/**
 * La coque de l'île, pour la carte d'ombre seulement : la roche n'a pas de dehors au-dessus de l'eau,
 * et sans elle le soleil filtrerait dans chaque recoin. Trouée là où sont les puits.
 */
export const coque = (): THREE.Mesh => {
  const g = new THREE.SphereGeometry(1, 72, 24, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), p = g.attributes.position, garde: number[] = [];
  g.scale(SALLE.rx + 9, SALLE.ry + 5, SALLE.rz + 9).translate(SALLE.x, SALLE.y, SALLE.z);
  for (let i = 0; i < p.count; i += 3) {
    const m = [0, 1, 2].map((k) => (p.getComponent(i, k) + p.getComponent(i + 1, k) + p.getComponent(i + 2, k)) / 3);
    const libre = PUITS.some(([x, y, z, r]) => {
      const a = m[0] - x, b = m[1] - y, c = m[2] - z, t = a * SOLEIL[0] + b * SOLEIL[1] + c * SOLEIL[2];
      return Math.sqrt(a * a + b * b + c * c - t * t) < r + 3.5;
    });
    if (!libre) for (let k = 0; k < 3; k++) garde.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(garde, 3));
  return new THREE.Mesh(o, new THREE.MeshBasicMaterial());
};

const f = (v: number) => v.toFixed(4);
const v3 = (a: number[]) => `vec3(${a.slice(0, 3).map(f).join(', ')})`;
/** Là où l'axe d'un puits passe à cette hauteur. */
const axe = ([x, y, z]: number[], h: number) => { const t = (h - y) / SOLEIL[1]; return [x + SOLEIL[0] * t, h, z + SOLEIL[2] * t]; };
const NIVEAU = -SITE.y, FLAQUE = axe(PUITS[0], NIVEAU), CIEL = axe(PUITS[0], 31);

/**
 * Lumière du dedans. La voûte cache une part du ciel : il reste ce qui tombe des ouvertures,
 * et ce que l'eau, la façade et les rives éclairées renvoient autour d'elles.
 */
export const GROTTE = /* glsl */ `
uniform vec4 uGrotte; uniform float uAbri;
const vec3 SALLE = ${v3([SALLE.x, SALLE.y, SALLE.z])}, TAILLE = ${v3([SALLE.rx, SALLE.ry, SALLE.rz])}, OUVERT = vec3(${f(CIEL[0])}, ${f(CIEL[2])}, ${f(PUITS[0][3] + 2)});
vec3 enGrotte(vec3 p){ vec2 q = p.xz - uGrotte.xy; return vec3(q.x * uGrotte.z - q.y * uGrotte.w, p.y - (${f(SITE.y)}), q.x * uGrotte.w + q.y * uGrotte.z); }
vec3 versGrotte(vec3 d){ return vec3(d.x * uGrotte.z - d.z * uGrotte.w, d.y, d.x * uGrotte.w + d.z * uGrotte.z); }
/* Vu de dessous, ce qui dépasse de l'eau n'apparaît que par le lac : ailleurs, la surface le cache. */
bool horsDeVue(vec3 p){
  if (uCam.y >= 0. || p.y <= 0.) return false;
  vec3 l = enGrotte(mix(uCam, p, -uCam.y / (p.y - uCam.y)));
  return length((l.xz - SALLE.xz) / TAILLE.xz) > 1.06;
}
float abri(vec3 l){ return (1. - adouci(1.06, 1.22, length((l - SALLE) / TAILLE))) * uAbri; }
/* Part du ciel et du soleil renvoyé reçue d'une tache ronde : centre, rayon. */
float tache(vec3 l, vec3 n, vec3 c, float r){ vec3 v = c - l; float d2 = dot(v, v); return r * r / (d2 + r * r) * (.35 + .65 * max(dot(n, v) / sqrt(d2 + 1.), 0.)); }
/* Eau de la salle, un peu moins éclairée que le large : ce qu'il faut retirer le long du regard. */
vec3 penombre(vec3 ro, vec3 rd, float d, vec3 a){
  vec3 o = (enGrotte(ro) - SALLE) / TAILLE, v = versGrotte(rd) / TAILLE;
  float A = dot(v, v), B = dot(o, v), D = B * B - A * (dot(o, o) - 1.);
  if (D <= 0.) return vec3(0.);
  D = sqrt(D); float t0 = clamp((-B - D) / A, 0., d), t1 = clamp((-B + D) / A, 0., d);
  return .34 * uAbri * (exp(-a * t0) - exp(-a * t1)) / a;
}
vec3 jourDedans(vec3 l, vec3 n, vec3 ciel, vec3 sol){
  vec3 m = versGrotte(n);
  float c = ${PUITS.map((p) => `tache(l, m, ${v3(axe(p, 30))}, ${f(p[3] * 1.1)})`).join(' + ')};
  vec3 r = vec3(.46, .30, .18) * tache(l, m, ${v3([PUITS[0][0], PUITS[0][1] + 1, 9])}, 8.)
    + vec3(.20, .30, .22) * tache(l, m, ${v3([FLAQUE[0], NIVEAU, FLAQUE[2]])}, 11.)
    + vec3(.26, .40, .16) * (${PUITS.slice(1).map((p) => `tache(l, m, ${v3([p[0], 1.2, p[2]])}, ${f(p[3])})`).join(' + ')});
  return ciel * (.10 + 1.05 * c) + sol * r * .15;
}
/* Part du soleil qui tombe sur le lac à cet endroit : la tache de la grande ouverture. */
float flaque(vec2 l){ return 1. - adouci(${f(PUITS[0][3] - 4)}, ${f(PUITS[0][3] + 3)}, length((l - vec2(${f(FLAQUE[0])}, ${f(FLAQUE[2])})) * vec2(.95, .85))); }
`;
