/**
 * Le rendu : des lettres de verre devant une table lumineuse, entre deux filtres polarisants.
 * Chaque rayon entre dans la lettre, s'y réfléchit, et se colore selon l'effort traversé.
 */
export const EPAISSEUR = 0.2;
/** Ordre le plus haut que la table des couleurs connaît. */
const ORDRES = 14;

const SOMMETS = `#version 300 es
precision highp float;
uniform vec4 boite; uniform vec2 vue; uniform vec2 centre;
out vec2 P;
void main(){
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  P = mix(boite.xy, boite.zw, q);
  gl_Position = vec4((P - centre) / vue * 2., 0., 1.);
}`;

const LETTRE = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 P; out vec4 sortie;
uniform vec3 oeil;      // position de l'oeil
uniform vec4 pose;      // origine (coin haut gauche), taille de la grille
uniform float px;       // taille d'un pixel
uniform float filtre;   // 0 : filtres croisés (fond noir), 1 : parallèles (fond clair)
uniform float force, ampleur, montre, vise, maille;
uniform vec3 fondNoir, fondClair;
uniform sampler2D carte, champ, couleurs;
const float E = ${EPAISSEUR.toFixed(3)};

vec2 uv(vec2 p){ vec2 q = (p - pose.xy) / pose.zw; return vec2(q.x, -q.y); }
float dist(vec2 p){ return texture(carte, uv(p)).r * maille; }
vec2 pente(vec2 p, float k){ float h = maille * k; vec2 g = vec2(dist(p + vec2(h, 0.)) - dist(p - vec2(h, 0.)), dist(p + vec2(0., h)) - dist(p - vec2(0., h))); return g / max(length(g), 1e-6); }
// Interpolation cubique en quatre lectures.
vec4 lire(vec2 p){
  vec2 t = vec2(textureSize(champ, 0)), q = uv(p) * t - .5, i = floor(q), f = q - i;
  vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = 2. / 3. - f * f * (2. - f) / 2., w3 = f * f * f / 6., w2 = 1. - w0 - w1 - w3;
  vec2 a = w0 + w1, b = w2 + w3, x = (i - .5 + w1 / a) / t, y = (i + 1.5 + w3 / b) / t;
  return (texture(champ, vec2(x.x, x.y)) * a.x + texture(champ, vec2(y.x, x.y)) * b.x) * a.y + (texture(champ, vec2(x.x, y.y)) * a.x + texture(champ, vec2(y.x, y.y)) * b.x) * b.y;
}
float effort(vec2 p){ return length(lire(p).xy) * force; }

vec3 studio(vec3 r){
  // Une grande boîte à lumière en haut à gauche, une réglette à droite.
  vec2 q = r.xy / max(r.z, .08);
  vec2 a = abs(q - vec2(-1.15, 1.25)) - vec2(.75, .5), b = abs(q - vec2(1.9, .1)) - vec2(.12, 1.7);
  float la = smoothstep(.12, -.05, max(a.x, a.y)), lb = smoothstep(.08, -.04, max(b.x, b.y));
  return vec3(1., .98, .95) * la * 3.2 + vec3(.82, .9, 1.) * lb * 2.2 + vec3(.05, .055, .07) * (1. + r.y);
}

void main(){
  vec3 rd = normalize(vec3(P, 0.) - oeil);
  vec2 parZ = rd.xy / rd.z;
  vec2 a = P + parZ * E * .5, b = P - parZ * E * .5;
  // La lettre se déforme : on remonte au point d'origine.
  vec2 X = a;
  for (int k = 0; k < 3; k++) X = a - lire(X).zw * vec2(maille, -maille) * ampleur;
  a = X; b = X + (b - (P + parZ * E * .5));
  float d0 = dist(a), dm = d0, lg = length(b - a);
  vec2 q = a, u = (b - a) / max(lg, 1e-6);
  if (d0 > 0.) { float t = d0; for (int k = 0; k < 24 && t < lg; k++) { float d = dist(a + u * t); if (d < dm) { dm = d; q = a + u * t; } if (d < px * .2) { dm = -px; break; } t += max(d, px * .25); } }
  float alpha = clamp(.5 - dm / px, 0., 1.) * montre;
  if (alpha <= .002) discard;

  vec2 g; vec3 n, r; float z, R;
  const float arr = .02;
  bool face = d0 < px * .5;
  if (face) {
    g = pente(a, .5);
    float t = clamp(1. + d0 / arr, 0., .97);
    n = normalize(vec3(g * t / sqrt(1. - t * t), 1.));
    z = E * .5;
  } else {
    g = pente(q, 1.6); n = vec3(g, .06); z = mix(E * .5, -E * .5, clamp(length(q - a) / max(length(b - a), 1e-5), 0., 1.));
    a = q - g * (max(dist(q), 0.) + px);
  }
  n = normalize(n);
  float cs = clamp(-dot(rd, n), 0., 1.);
  R = .04 + .96 * pow(1. - cs, 5.);
  vec3 reflet = studio(reflect(rd, n));
  r = refract(rd, n, 1. / 1.5);

  // Trajet dans le verre : la lumière rebondit sur les flancs.
  vec2 p = a; vec2 v = r.xy; float lat = length(v); v /= max(lat, 1e-5);
  float reste = (z + E * .5) / max(abs(r.z), .05), ordre = 0., trajet = 0.; int rebonds = 0;
  float total = min(reste, E * 5.);
  // Par un flanc, on lit l'effort qui règne juste derrière.
  if (!face) { ordre = (effort(a - g * .02) + effort(a - g * .06)) * E * .7; trajet = E * 1.6; }
  else if (lat * total < .02) { ordre = effort(a + v * lat * total * .5) * total; trajet = total; }
  else {
    float fait = 0.;
    for (int k = 0; k < 30 && fait < total; k++) {
      float d = -dist(p), pas = clamp(d, .0025, .07) / max(lat, .05);
      pas = min(pas, total - fait);
      vec2 s = p + v * lat * pas;
      ordre += effort(p + v * lat * pas * .5) * pas; fait += pas;
      p = s;
      if (dist(p) > -.0028 && rebonds < 4) { vec2 w = pente(p, .5); float c = dot(v, w); if (c > 0.) { v -= 2. * c * w; rebonds++; } p -= w * .003; }
    }
    trajet = fait;
  }
  ordre /= E;
  vec2 tc = vec2((ordre / ${ORDRES.toFixed(1)}), .25);
  vec3 noir = texture(couleurs, tc).rgb, clair = texture(couleurs, tc + vec2(0., .5)).rgb;
  vec3 lum = mix(noir + fondNoir, clair * fondClair, filtre);
  // Plus le trajet est long, plus le verre se teinte ; les flancs reçoivent moins de lumière.
  vec3 teinte = exp(-trajet * vec3(1.15, .32, .5) * mix(.35, 1., filtre));
  float rasant = smoothstep(.45, .8, abs(r.z));
  lum *= teinte * mix(.34, 1., rasant) * pow(.93, float(rebonds));
  // Devant une table claire, ce sont les arêtes sombres qui dessinent le verre.
  float arete = face ? pow(clamp(1. + d0 / arr, 0., 1.), 2.5) : 1.;
  lum *= mix(vec3(1.), face ? vec3(.5, .58, .6) : vec3(.66, .78, .79), arete * filtre);
  if (!face) { reflet = mix(vec3(.1, .11, .13) * (1. + 1.6 * max(0., dot(g, vec2(-.5, .85)))), fondClair * vec3(.79, .885, .9) * (.9 + .16 * dot(g, vec2(-.5, .85))), filtre); R = .5; }
  lum *= mix(vec3(1.), vec3(.95, .985, 1.), filtre);
  vec3 c = lum * (1. - R) + reflet * R * mix(1., .6, filtre);
  c += vise * .05;
  c = c / (1. + max(max(c.r, c.g), c.b) * .12) * 1.1;
  sortie = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)) * alpha, alpha);
}`;

const FOND = `#version 300 es
precision highp float;
in vec2 P; out vec4 sortie;
uniform vec3 fondNoir, fondClair; uniform float filtre; uniform vec2 vue, centre;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 q = (P - centre) / vue * 2.;
  vec3 c = mix(fondNoir * (1.25 - .3 * dot(q, q)), fondClair * (1. - .05 * dot(q, q)), filtre);
  sortie = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)) + (h(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

/** Couleurs d'interférence, calculées longueur d'onde par longueur d'onde (observateur CIE 1931). */
function interferences(n: number): Float32Array {
  const g = (x: number, m: number, a: number, b: number) => Math.exp(-0.5 * ((x - m) / (x < m ? a : b)) ** 2), o = new Float32Array(n * 2 * 4);
  let Y = 0;
  const bandes = Array.from({ length: 41 }, (_, i) => {
    const l = 390 + i * 8, X = [1.056 * g(l, 599.8, 37.9, 31) + 0.362 * g(l, 442, 16, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2), 0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1), 1.217 * g(l, 437, 11.8, 36) + 0.681 * g(l, 459, 26, 13.8)];
    Y += X[1];
    return { l, X };
  });
  for (let i = 0; i < n; i++) for (let m = 0; m < 2; m++) {
    const d = (i / (n - 1)) * ORDRES, c = [0, 0, 0];
    for (const { l, X } of bandes) { const s = Math.sin((Math.PI * d * 560) / l) ** 2, t = (m ? 1 - s : s) / Y; for (let k = 0; k < 3; k++) c[k] += X[k] * t; }
    let rgb = [3.2406 * c[0] - 1.5372 * c[1] - 0.4986 * c[2], -0.9689 * c[0] + 1.8758 * c[1] + 0.0415 * c[2], 0.0557 * c[0] - 0.204 * c[1] + 1.057 * c[2]];
    // Une couleur que l'écran ne sait pas faire est ramenée vers le gris de même clarté.
    const bas = Math.min(...rgb);
    if (bas < 0) { const y = Math.max(c[1], 1e-4), k = y / (y - bas); rgb = rgb.map((v) => y + (v - y) * Math.min(1, k * 1.0)); }
    o.set([...rgb.map((v) => Math.max(0, v)), 1], (m * n + i) * 4);
  }
  return o;
}

export interface Plaque { carte: WebGLTexture; champ: WebGLTexture; x: number; y: number; l: number; h: number; montre: number; vise: number; ampleur: number }

export class Verre {
  gl: WebGL2RenderingContext;
  oeil = [0, 0, 5];
  centre = [0, 0];
  vue = [1, 1];
  filtre = 1;
  noir = [0.0035, 0.004, 0.0065];
  clair = [0.93, 0.935, 0.92];
  /** Ordre de frange par unité d'effort. */
  force = 1;
  /** Taille d'une case de calcul dans la scène. */
  maille = 1 / 84;
  private fond: WebGLProgram;
  private lettre: WebGLProgram;
  private couleurs: WebGLTexture;
  private lieux = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL 2 absent');
    this.gl = gl;
    this.fond = this.programme(SOMMETS, FOND);
    this.lettre = this.programme(SOMMETS, LETTRE);
    gl.bindVertexArray(gl.createVertexArray());
    this.couleurs = this.texture(2048, 2, interferences(2048), gl.RGBA16F, gl.RGBA);
  }

  private programme(v: string, f: string): WebGLProgram {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const o = gl.createShader(t)!;
      gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    return p;
  }

  /** Attend la compilation sans figer la page, quand le navigateur le permet. */
  async pret(): Promise<void> {
    const gl = this.gl, ext = gl.getExtension('KHR_parallel_shader_compile');
    for (const p of [this.fond, this.lettre]) {
      while (ext && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR) && !gl.isContextLost()) await new Promise((r) => setTimeout(r, 16));
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${gl.getProgramInfoLog(p)} ${gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s)).join(' ')}`);
    }
  }

  texture(l: number, h: number, d: Float32Array | null, interne: number, format: number): WebGLTexture {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, interne, l, h, 0, format, gl.FLOAT, d);
    return t;
  }

  carte(l: number, h: number, d: Float32Array) { return this.texture(l, h, d, this.gl.R16F, this.gl.RED); }
  champ(l: number, h: number, d: Float32Array) { return this.texture(l, h, d, this.gl.RGBA16F, this.gl.RGBA); }
  remplir(t: WebGLTexture, l: number, h: number, d: Float32Array, format: number) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, l, h, format, gl.FLOAT, d); }

  private u(p: WebGLProgram, n: string) {
    let m = this.lieux.get(p);
    if (!m) this.lieux.set(p, (m = new Map()));
    if (!m.has(n)) m.set(n, this.gl.getUniformLocation(p, n));
    return m.get(n)!;
  }

  taille(l: number, h: number) { if (this.canvas.width !== l || this.canvas.height !== h) { this.canvas.width = l; this.canvas.height = h; } }

  dessiner(plaques: Plaque[]) {
    const gl = this.gl, [cx, cy] = this.centre, [vx, vy] = this.vue, px = vy / this.canvas.height;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    const commun = (p: WebGLProgram) => {
      gl.useProgram(p);
      gl.uniform2f(this.u(p, 'vue'), vx, vy); gl.uniform2f(this.u(p, 'centre'), cx, cy);
      gl.uniform3fv(this.u(p, 'fondNoir'), this.noir); gl.uniform3fv(this.u(p, 'fondClair'), this.clair);
      gl.uniform1f(this.u(p, 'filtre'), this.filtre);
    };
    commun(this.fond);
    gl.uniform4f(this.u(this.fond, 'boite'), cx - vx / 2, cy - vy / 2, cx + vx / 2, cy + vy / 2);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const p = this.lettre;
    commun(p);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform3fv(this.u(p, 'oeil'), this.oeil); gl.uniform1f(this.u(p, 'px'), px); gl.uniform1f(this.u(p, 'force'), this.force); gl.uniform1f(this.u(p, 'maille'), this.maille);
    ['carte', 'champ', 'couleurs'].forEach((n, i) => gl.uniform1i(this.u(p, n), i));
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.couleurs);
    for (const q of plaques) {
      if (q.montre <= 0) continue;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, q.carte);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, q.champ);
      gl.uniform4f(this.u(p, 'boite'), q.x - 0.05, q.y - q.h - 0.05, q.x + q.l + 0.05, q.y + 0.05);
      gl.uniform4f(this.u(p, 'pose'), q.x, q.y, q.l, q.h);
      gl.uniform1f(this.u(p, 'montre'), q.montre); gl.uniform1f(this.u(p, 'vise'), q.vise); gl.uniform1f(this.u(p, 'ampleur'), q.ampleur);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.activeTexture(gl.TEXTURE0);
  }

  oublier(t: WebGLTexture) { this.gl.deleteTexture(t); }
  detruire() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
