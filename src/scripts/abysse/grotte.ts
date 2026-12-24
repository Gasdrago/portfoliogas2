/**
 * La grotte de Pétra : on entre par une gorge, la salle s'ouvre, trois puits laissent tomber le jour.
 * Repère du monument. Les mêmes nombres que dans scripts/blender/abysse/grotte.py.
 */
import { PLAN } from './plan-grotte';
import { SITES } from './plan';

const SITE = SITES.find((s) => s.id === 'petra')!;
const C = Math.cos(SITE.cap), N = Math.sin(SITE.cap);
export const REPERE = { x: SITE.x, y: SITE.y, z: SITE.z, c: C, s: N };

/** La salle : une ellipse, au bruit de la roche près. */
export const SALLE = { x: 0, y: 3, z: 24, rx: 41, ry: 27.5, rz: 41 };
/** Le soleil, vu d'ici, et ce que vise chaque puits : x, y, z, rayon. */
export const SOLEIL = [-0.4625, 0.8008, 0.3807];
export const PUITS = [[0, 12, 9, 8.4], [24, 0, 29, 5.6], [-21, 0, 37, 2.5]];
/** L'eau libre devant les deux bouches : rien ne doit les boucher. Deux points et une demi-largeur. */
const BOUCHES = [[14, 100, 34, 150, 15], [56, -2, 78, -40, 13]];

export const versGrotte = (x: number, z: number): [number, number] => [(x - SITE.x) * C - (z - SITE.z) * N, (x - SITE.x) * N + (z - SITE.z) * C];
export const versMonde = (x: number, z: number): [number, number] => [SITE.x + x * C + z * N, SITE.z - x * N + z * C];

let plan: Uint8Array | undefined;
/** Rempli par `roc` : mètres d'eau libre jusqu'à la paroi. Les deux à 0 : dans la pierre. */
export const paroi = { dedans: 0, dehors: 99 };
/** Où tombe ce point du plan : dans la salle, dehors, ou dans la roche. */
export const roc = (x: number, z: number) => {
  paroi.dedans = 0; paroi.dehors = 99;
  if ((x - SITE.x) ** 2 + (z - SITE.z) ** 2 > 24000) return paroi;
  const [a, b] = versGrotte(x, z), u = (a - PLAN.x0) / PLAN.pas, v = (b - PLAN.z0) / PLAN.pas;
  if (u < 0 || v < 0 || u >= PLAN.nx - 1 || v >= PLAN.nz - 1) return paroi;
  plan ??= Uint8Array.from(atob(PLAN.octets), (c) => c.charCodeAt(0));
  const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
  let d = 0, creux = 0, libre = 0;
  for (let k = 0; k < 4; k++) {
    const q = plan[(i + (k & 1)) * PLAN.nz + j + (k >> 1)], w = (k & 1 ? f : 1 - f) * (k >> 1 ? g : 1 - g);
    if (!q) continue;
    d += w * ((q & 127) / 8);
    if (q < 128) creux += w; else libre += w;
  }
  paroi.dehors = libre >= creux ? d : 0;
  paroi.dedans = creux > libre ? d : 0;
  return paroi;
};

/** Devant une bouche de la grotte. */
export const devantBouche = (x: number, z: number, r = 0) => {
  const [a, b] = versGrotte(x, z);
  return BOUCHES.some(([ax, az, bx, bz, l]) => {
    const vx = bx - ax, vz = bz - az, t = Math.min(1, Math.max(0, ((a - ax) * vx + (b - az) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(a - ax - vx * t, b - az - vz * t) < l + r;
  });
};

/** 0 dehors, 1 au cœur de la salle : la caméra, pour régler l'œil et les rayons. */
export const auCoeur = (x: number, y: number, z: number) => {
  const [a, b] = versGrotte(x, z), e = Math.hypot((a - SALLE.x) / SALLE.rx, (y - SITE.y - SALLE.y) / SALLE.ry, (b - SALLE.z) / SALLE.rz);
  const t = Math.min(1, Math.max(0, (1.25 - e) / 0.5));
  return t * t * (3 - 2 * t);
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

const f = (v: number) => v.toFixed(4);
const v3 = (a: number[]) => `vec3(${a.slice(0, 3).map(f).join(', ')})`;
/** L'ouverture d'un puits dans la voûte. */
const haut = ([x, y, z]: number[]) => { const t = (28 - y) / SOLEIL[1]; return [x + SOLEIL[0] * t, 28, z + SOLEIL[2] * t]; };

/**
 * Lumière du dedans. La voûte cache le ciel : il ne reste que ce qui tombe des puits,
 * et ce que la façade et le sable éclairés renvoient autour d'eux.
 */
export const GROTTE = /* glsl */ `
uniform vec4 uGrotte; uniform float uAbri;
const vec3 SALLE = ${v3([SALLE.x, SALLE.y, SALLE.z])}, TAILLE = ${v3([SALLE.rx, SALLE.ry, SALLE.rz])};
vec3 enGrotte(vec3 p){ vec2 q = p.xz - uGrotte.xy; return vec3(q.x * uGrotte.z - q.y * uGrotte.w, p.y - (${f(SITE.y)}), q.x * uGrotte.w + q.y * uGrotte.z); }
float abri(vec3 l){ return (1. - adouci(1.03, 1.24, length((l - SALLE) / TAILLE))) * uAbri; }
/* Part du ciel et du soleil renvoyé reçue d'une tache ronde : centre, rayon. */
float tache(vec3 l, vec3 n, vec3 c, float r){ vec3 v = c - l; float d2 = dot(v, v); return r * r / (d2 + r * r) * (.35 + .65 * max(dot(n, v) / sqrt(d2 + 1.), 0.)); }
/* Eau de la salle, moins éclairée : ce qu'il faut retirer le long du regard. */
vec3 penombre(vec3 ro, vec3 rd, float d, vec3 a){
  vec3 o = (enGrotte(ro) - SALLE) / TAILLE, v = vec3(rd.x * uGrotte.z - rd.z * uGrotte.w, rd.y, rd.x * uGrotte.w + rd.z * uGrotte.z) / TAILLE;
  float A = dot(v, v), B = dot(o, v), D = B * B - A * (dot(o, o) - 1.);
  if (D <= 0.) return vec3(0.);
  D = sqrt(D); float t0 = clamp((-B - D) / A, 0., d), t1 = clamp((-B + D) / A, 0., d);
  return .62 * uAbri * (exp(-a * t0) - exp(-a * t1)) / a;
}
vec3 jourDedans(vec3 l, vec3 n, vec3 ciel, vec3 sol){
  vec2 nl = vec2(n.x * uGrotte.z - n.z * uGrotte.w, n.x * uGrotte.w + n.z * uGrotte.z); vec3 m = vec3(nl.x, n.y, nl.y);
  float c = ${PUITS.map((p) => `tache(l, m, ${v3(haut(p))}, ${f(p[3] * 1.15)})`).join(' + ')};
  vec3 r = vec3(.40, .34, .20) * tache(l, m, ${v3([PUITS[0][0], PUITS[0][1] + 1, PUITS[0][2] + 3])}, ${f(PUITS[0][3])})
    + vec3(.24, .46, .30) * (${PUITS.slice(1).map((p) => `tache(l, m, ${v3([p[0], 0.6, p[2]])}, ${f(p[3])})`).join(' + ')});
  return ciel * (.42 + 4.6 * c) + sol * r * .17;
}
`;
