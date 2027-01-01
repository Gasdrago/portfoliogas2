/**
 * Le dessin : un plan vu du ciel, en fin de journée. Les ombres se calculent d'abord, à part, pour ne jamais se cumuler.
 */
import { HORS, PAS, type Plan } from './plan';
import { MAX, type Gens } from './gens';

export const SOLEIL: [number, number] = [0.98, 0.56];
const HAUT = 3.1;

const COMMUN = `#version 300 es
precision highp float;
precision highp sampler2D;
`;
const ECRAN = `uniform vec4 cadre; // coin haut gauche du plan en pixels, pixels par mètre
uniform vec2 toile;
vec4 versEcran(vec2 m){ vec2 p = (cadre.xy + m * cadre.z) / toile * 2. - 1.; return vec4(p.x, -p.y, 0., 1.); }
`;

/** Le squelette d'une personne qui marche : pieds, genoux, mains, épaules, tête (x avant, y côté, z haut). */
const CORPS = `
layout(location = 0) in vec4 a;  // x, y, cap, phase
layout(location = 1) in vec4 b;  // amplitude, taille, genre, choisi
uniform vec2 soleil; uniform float ombre;
flat out vec4 j0, j1, j2, j3, j4, j5; flat out vec4 id; out vec2 P;
void main(){
  float c = cos(a.z), s = sin(a.z), A = b.x, T = b.y, f = sin(a.w), g = cos(a.w);
  mat2 R = mat2(c, s, -s, c);
  vec2 S = soleil * ombre;
  #define J(X, Y, Z) (a.xy + R * (vec2(X, Y) * T) + S * ((Z) * T))
  float p1 = .36 * f * A, p2 = -p1, l1 = max(0., g) * .13 * A, l2 = max(0., -g) * .13 * A;
  j0 = vec4(J(p1, .09, l1), J(p2, -.09, l2));
  j1 = vec4(J(p1 * .5 + .07 * A * max(0., g), .09, .47 + l1 * .5), J(p2 * .5 + .07 * A * max(0., -g), -.09, .47 + l2 * .5));
  j2 = vec4(J(0., .08, .9), J(0., -.08, .9));
  j3 = vec4(J(.0, .19, 1.38), J(.0, -.19, 1.38));
  j4 = vec4(J(-p1 * .8 + .05, .25, .86), J(-p2 * .8 + .05, -.25, .86));
  j5 = vec4(J(.03, 0., 1.6), T, a.z);
  id = b;
  vec2 m0 = a.xy - .62 * T, m1 = a.xy + .62 * T;
  vec2 q0 = min(m0, m0 + S * 1.5 * T), q1 = max(m1, m1 + S * 1.5 * T);
  P = mix(q0, q1, vec2(gl_VertexID & 1, gl_VertexID >> 1));
  gl_Position = versEcran(P);
}`;
const TRAIT = `float trait(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / max(dot(d, d), 1e-6), 0., 1.)) - r; }
`;

const OMBRE_CORPS = `${COMMUN}flat in vec4 j0, j1, j2, j3, j4, j5; in vec2 P; out vec4 o; uniform float px;
${TRAIT}
void main(){
  float T = j5.z, d = 1e3;
  d = min(d, min(trait(P, j0.xy, j1.xy, .055 * T), trait(P, j0.zw, j1.zw, .055 * T)));
  d = min(d, min(trait(P, j1.xy, j2.xy, .075 * T), trait(P, j1.zw, j2.zw, .075 * T)));
  float buste = min(trait(P, j2.xy, j3.xy, .085 * T), trait(P, j2.zw, j3.zw, .085 * T));
  buste = min(buste, trait(P, (j2.xy + j2.zw) * .5, (j3.xy + j3.zw) * .5, .12 * T));
  buste = min(buste, trait(P, j3.xy, j3.zw, .07 * T));
  d = min(d, buste);
  d = min(d, min(trait(P, j3.xy, j4.xy, .045 * T), trait(P, j3.zw, j4.zw, .045 * T)));
  d = min(d, trait(P, (j3.xy + j3.zw) * .5, j5.xy, .05 * T));
  d = min(d, length(P - j5.xy) - .115 * T);
  float flou = px * .6 + .012 * clamp(length(P - (j0.xy + j0.zw) * .5) / 1.5, 0., 1.5);
  o = vec4(smoothstep(flou, -flou, d), 0., 0., 1.);
}`;

const CORPS_F = `${COMMUN}flat in vec4 j0, j1, j2, j3, j4, j5, id; in vec2 P; out vec4 o; uniform float px; uniform sampler2D masque; uniform vec2 toile;
${TRAIT}
vec3 habit(float g){
  float k = mod(g, 16.);
  if (k < 5.) return vec3(1., .955, .88);
  if (k < 9.) return vec3(.105, .12, .25);
  if (k < 11.) return vec3(1., .78, .25);
  if (k < 13.) return vec3(.42, .68, .72);
  if (k < 14.) return vec3(.96, .62, .58);
  return vec3(.32, .09, .1);
}
vec3 cheveux(float g){ float k = floor(g / 16.); return k < 6. ? vec3(.1, .07, .07) : k < 11. ? vec3(.26, .14, .09) : k < 13. ? vec3(.72, .5, .25) : k < 14. ? vec3(.62, .25, .1) : vec3(.78, .76, .74); }
vec3 peau(float g){ float k = mod(floor(g / 3.), 5.); return mix(vec3(.96, .76, .62), vec3(.36, .22, .16), k / 4.); }
void main(){
  float T = j5.z, c = cos(j5.w), s = sin(j5.w);
  vec2 ep = (j3.xy + j3.zw) * .5, q = vec2(dot(P - ep, vec2(c, s)), dot(P - ep, vec2(-s, c))) / T;
  vec4 r = vec4(0.);
  #define METTRE(d, col) { float a = smoothstep(px * .7, -px * .7, d); r = vec4(mix(r.rgb, col, a), max(r.a, a)); }
  vec3 h = habit(id.z), bas = mix(h * .35, vec3(.13, .12, .2), .6);
  vec2 av = vec2(c, s);
  METTRE(min(trait(P, j0.xy - av * .05 * T, j0.xy + av * .1 * T, .05 * T), trait(P, j0.zw - av * .05 * T, j0.zw + av * .1 * T, .05 * T)), vec3(.08, .07, .11))
  METTRE(min(trait(P, j0.xy, j2.xy, .07 * T), trait(P, j0.zw, j2.zw, .07 * T)), bas)
  METTRE(min(length(P - j4.xy), length(P - j4.zw)) - .05 * T, peau(id.z))
  METTRE(min(trait(P, j3.xy, mix(j3.xy, j4.xy, .85), .058 * T), trait(P, j3.zw, mix(j3.zw, j4.zw, .85), .058 * T)), h * .86)
  float epaules = (length(q / vec2(.135, .255)) - 1.) * .13 * T;
  METTRE(epaules, h * (1. + .1 * q.x))
  if (mod(id.z, 7.) < 1.) { vec2 k = abs(q - vec2(-.15, 0.)) - vec2(.05, .1); METTRE((length(max(k, 0.)) + min(max(k.x, k.y), 0.) - .035) * T, mix(h * .4, vec3(.1, .16, .2), .5)) }
  METTRE((length(q - vec2(.085, 0.)) - .045) * T, peau(id.z))
  METTRE((length(q - vec2(.02, 0.)) - .108) * T, cheveux(id.z) * (1.06 + 1.6 * q.x))
  float l = texture(masque, gl_FragCoord.xy / toile).g;
  r.rgb *= mix(vec3(1.), vec3(.72, .52, .58), l);
  if (r.a < .01) discard;
  o = vec4(r.rgb * r.a, r.a);
}`;

/** Murs : x1 y1 x2 y2, épaisseur, allumé. */
const MUR_V = `${COMMUN}${ECRAN}
layout(location = 0) in vec4 s; layout(location = 1) in vec4 t;
uniform vec2 soleil; uniform float ombre;
flat out vec4 S; flat out vec4 Q; out vec2 P;
void main(){
  vec2 e = vec2(t.x * .5 + .12), D = soleil * ombre;
  vec2 a = min(s.xy, s.zw) - e, b = max(s.xy, s.zw) + e;
  a = min(a, a + D); b = max(b, b + D);
  S = s; Q = t; P = mix(a, b, vec2(gl_VertexID & 1, gl_VertexID >> 1));
  gl_Position = versEcran(P);
}`;
const BOITE = `float boite(vec2 p, vec4 s, float e){ vec2 d = s.zw - s.xy; float l = max(length(d), 1e-4); d /= l; vec2 q = p - (s.xy + s.zw) * .5; q = abs(vec2(dot(q, d), dot(q, vec2(-d.y, d.x)))) - vec2(l * .5 + e * .5, e * .5); return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
`;
const OMBRE_MUR = `${COMMUN}flat in vec4 S; flat in vec4 Q; in vec2 P; out vec4 o; uniform vec2 soleil; uniform float px;
${BOITE}
vec2 balayer(vec2 D){ float a = 0., b = 1.; for (int i = 0; i < 9; i++) { float m = (b - a) / 3.; if (boite(P - D * (a + m), S, Q.x) < boite(P - D * (b - m), S, Q.x)) b -= m; else a += m; } float t = (a + b) * .5; return vec2(boite(P - D * t, S, Q.x), t); }
void main(){
  vec2 d = balayer(soleil * ${HAUT.toFixed(2)} * Q.z), e = balayer(soleil * ${(HAUT - 1.45).toFixed(2)} * Q.z);
  float f = px * .6 + .05 * d.y;
  o = vec4(smoothstep(f, -f, d.x), smoothstep(.12, -.12, e.x), 0., 1.);
}`;
const MUR_F = `${COMMUN}flat in vec4 S; flat in vec4 Q; in vec2 P; out vec4 o; uniform float px; uniform vec3 mur, vif;
${BOITE}
void main(){ float d = boite(P, S, Q.x), a = smoothstep(px * .7, -px * .7, d) * Q.w; if (a < .004) discard; o = vec4(mix(mur, vif, Q.y) * a, a); }`;

const SOL_V = `${COMMUN}${ECRAN}
uniform vec2 plan; out vec2 P;
void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); P = q * plan; gl_Position = versEcran(P); }`;
const SOL_F = `${COMMUN}in vec2 P; out vec4 o;
uniform sampler2D masque, chiffre, visites; uniform vec2 toile, grille; uniform vec4 affiche; uniform vec3 sol, peint, nuit; uniform float px, vague, voile, traits;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec3 c = sol;
  // Joints des dalles : ils donnent l'échelle.
  vec2 j = abs(fract(P / 3. + .5) - .5) * 3.; float l = min(j.x, j.y);
  c *= 1. - .07 * smoothstep(px * .9, px * .1, l - .012);
  vec2 cel = (P + ${HORS.toFixed(1)}) / ${PAS.toFixed(2)};
  float v = texelFetch(visites, ivec2(cel), 0).r;
  if (v > 0. && voile > 0.) {
    vec2 k = abs(fract(cel) - .5); float ca = step(max(k.x, k.y), .5 - px * .9 / ${PAS.toFixed(2)} * .9), age = vague - v;
    c = mix(c, vec3(1., .72, .45), ca * step(0., age) * voile * (.34 + .5 * exp(-age * 22.)));
  }
  vec2 u = (P - affiche.xy) / affiche.zw;
  if (all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.)))) { float t = texture(chiffre, u).r; c = mix(c, peint, t * .96); }
  float m = texture(masque, gl_FragCoord.xy / toile).r;
  c *= mix(vec3(1.), nuit, m);
  o = vec4(sqrt(c) + (h(gl_FragCoord.xy) - .5) / 200., 1.);
}`;

/** Traits et ronds posés par-dessus : chemin, poignées, anneau. */
const MARQUE_V = `${COMMUN}${ECRAN}
layout(location = 0) in vec4 s; layout(location = 1) in vec4 t; layout(location = 2) in vec4 k;
flat out vec4 S; flat out vec4 Q; flat out vec4 K; out vec2 P;
void main(){ vec2 e = vec2(t.x + .1); P = mix(min(s.xy, s.zw) - e, max(s.xy, s.zw) + e, vec2(gl_VertexID & 1, gl_VertexID >> 1)); S = s; Q = t; K = k; gl_Position = versEcran(P); }`;
const MARQUE_F = `${COMMUN}flat in vec4 S; flat in vec4 Q; flat in vec4 K; in vec2 P; out vec4 o; uniform float px;
${TRAIT}
void main(){ float d = trait(P, S.xy, S.zw, Q.x); if (Q.y > 0.) d = abs(d + Q.y * .5) - Q.y * .5; float a = smoothstep(px * .7, -px * .7, d) * K.a; if (a < .004) discard; o = vec4(K.rgb * a, a); }`;

export interface Marque { x1: number; y1: number; x2: number; y2: number; r: number; creux?: number; c: [number, number, number]; a?: number }

type P = WebGLProgram;

export class Vue {
  gl: WebGL2RenderingContext;
  sol = [0.79, 0.118, 0.03];
  cadre = { x: 0, y: 0, e: 20 };
  /** Le nombre peint au sol : où, en mètres. */
  affiche = [0, 0, 1, 1];
  vague = 0; voile = 0;
  private prog: Record<string, P> = {};
  private lieux = new Map<P, Map<string, WebGLUniformLocation | null>>();
  private masque?: { t: WebGLTexture; f: WebGLFramebuffer; l: number; h: number };
  private chiffre: WebGLTexture;
  private visites: WebGLTexture;
  private va: Record<string, { v: WebGLVertexArrayObject; b: WebGLBuffer; d: Float32Array }> = {};
  private feuille = document.createElement('canvas');
  private ecrit = '';

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL 2 absent');
    this.gl = gl;
    const corps = `${COMMUN}${ECRAN}${CORPS}`;
    for (const [n, v, f] of [['ombreCorps', corps, OMBRE_CORPS], ['corps', corps, CORPS_F], ['ombreMur', MUR_V, OMBRE_MUR], ['mur', MUR_V, MUR_F], ['sol', SOL_V, SOL_F], ['marque', MARQUE_V, MARQUE_F]] as const) {
      const p = gl.createProgram()!;
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }
      gl.linkProgram(p);
      this.prog[n] = p;
    }
    this.va.corps = this.tampon(MAX, [4, 4]); this.va.murs = this.tampon(64, [4, 4]); this.va.marques = this.tampon(400, [4, 4, 4]); this.va.rien = { v: gl.createVertexArray()!, b: gl.createBuffer()!, d: new Float32Array(0) };
    this.chiffre = this.texture(); this.visites = this.texture(gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
  }

  async pret(): Promise<void> {
    const gl = this.gl, ext = gl.getExtension('KHR_parallel_shader_compile');
    for (const p of Object.values(this.prog)) {
      while (ext && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR) && !gl.isContextLost()) await new Promise((r) => setTimeout(r, 16));
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${gl.getProgramInfoLog(p)} ${gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s)).join(' ')}`);
    }
  }

  private tampon(n: number, tailles: number[]) {
    const gl = this.gl, v = gl.createVertexArray()!, b = gl.createBuffer()!, pas = tailles.reduce((a, c) => a + c, 0), d = new Float32Array(n * pas);
    gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.byteLength, gl.DYNAMIC_DRAW);
    let o = 0;
    tailles.forEach((t, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, t, gl.FLOAT, false, pas * 4, o * 4); gl.vertexAttribDivisor(i, 1); o += t; });
    gl.bindVertexArray(null);
    return { v, b, d };
  }
  private envoyer(n: string, longueur: number) { const gl = this.gl, t = this.va[n]; gl.bindBuffer(gl.ARRAY_BUFFER, t.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, t.d, 0, longueur); }

  private texture(filtre?: number) {
    const gl = this.gl, t = gl.createTexture()!, f = filtre ?? gl.LINEAR;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }

  private u(p: P, n: string) { let m = this.lieux.get(p); if (!m) this.lieux.set(p, (m = new Map())); if (!m.has(n)) m.set(n, this.gl.getUniformLocation(p, n)); return m.get(n)!; }

  taille(l: number, h: number) {
    if (this.canvas.width !== l || this.canvas.height !== h) { this.canvas.width = l; this.canvas.height = h; }
    const gl = this.gl;
    if (this.masque?.l === l && this.masque.h === h) return;
    if (this.masque) { gl.deleteTexture(this.masque.t); gl.deleteFramebuffer(this.masque.f); }
    const t = this.texture(), f = gl.createFramebuffer()!;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, l, h, 0, gl.RG, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.masque = { t, f, l, h };
  }

  /** Peint le nombre au pochoir. */
  ecrire(texte: string, legende: string, police: string) {
    if (this.ecrit === texte + legende) return;
    this.ecrit = texte + legende;
    const c = this.feuille, x = c.getContext('2d')!;
    c.width = 1024; c.height = 620;
    x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 620);
    x.fillStyle = '#fff'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
    x.font = `800 640px ${police}`;
    const k = Math.min(1, 1004 / x.measureText(texte).width);
    x.font = `800 ${640 * k}px ${police}`;
    x.fillText(texte, 1012, 470);
    x.font = `700 84px ${police}`;
    x.fillText(legende, 1012, 590);
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.chiffre);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c);
  }

  explorer(plan: Plan, visites: Int32Array) {
    const gl = this.gl, d = new Uint8Array(plan.gl * plan.gh), n = visites.length;
    visites.forEach((i, k) => { d[i] = 1 + Math.floor((k / n) * 250); });
    gl.bindTexture(gl.TEXTURE_2D, this.visites); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, plan.gl, plan.gh, 0, gl.RED, gl.UNSIGNED_BYTE, d);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }

  dessiner(plan: Plan, g: Gens, murs: { x1: number; y1: number; x2: number; y2: number; e: number; vif: number; part: number }[], marques: Marque[], dessous: Marque[], choisi: number) {
    const gl = this.gl, { width: W, height: H } = this.canvas, M = this.masque!, px = 1 / this.cadre.e;
    const debut = (n: string, o = 0) => {
      const p = this.prog[n];
      gl.useProgram(p);
      gl.uniform4f(this.u(p, 'cadre'), this.cadre.x, this.cadre.y, this.cadre.e, 0); gl.uniform2f(this.u(p, 'toile'), W, H); gl.uniform1f(this.u(p, 'px'), px);
      gl.uniform2f(this.u(p, 'soleil'), ...SOLEIL); gl.uniform1f(this.u(p, 'ombre'), o);
      gl.uniform1i(this.u(p, 'masque'), 0); gl.uniform1i(this.u(p, 'chiffre'), 1); gl.uniform1i(this.u(p, 'visites'), 2);
      return p;
    };
    const d = this.va.corps.d;
    for (let i = 0; i < g.n; i++) { const o = i * 8; d[o] = g.x[i]; d[o + 1] = g.y[i]; d[o + 2] = g.cap[i]; d[o + 3] = g.phase[i]; d[o + 4] = g.ampl[i]; d[o + 5] = g.taille[i]; d[o + 6] = g.genre[i]; d[o + 7] = i === choisi ? 1 : 0; }
    this.envoyer('corps', g.n * 8);
    const m = this.va.murs.d, nm = Math.min(64, murs.length);
    for (let i = 0; i < nm; i++) m.set([murs[i].x1, murs[i].y1, murs[i].x2, murs[i].y2, murs[i].e, murs[i].vif, murs[i].part, Math.min(1, murs[i].part * 3)], i * 8);
    this.envoyer('murs', nm * 8);
    gl.viewport(0, 0, W, H);
    // On ne déborde pas du plan.
    const x0 = Math.floor(this.cadre.x), y1 = Math.ceil(this.cadre.y + plan.H * this.cadre.e), lw = Math.ceil(plan.L * this.cadre.e), lh = Math.ceil(plan.H * this.cadre.e);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, H - y1, lw, lh);

    gl.bindFramebuffer(gl.FRAMEBUFFER, M.f);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX);
    debut('ombreMur', HAUT); gl.bindVertexArray(this.va.murs.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nm);
    debut('ombreCorps', 1); gl.bindVertexArray(this.va.corps.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.n);
    gl.blendEquation(gl.FUNC_ADD);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    [M.t, this.chiffre, this.visites].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    const s = debut('sol');
    gl.uniform2f(this.u(s, 'plan'), plan.L, plan.H); gl.uniform4fv(this.u(s, 'affiche'), this.affiche);
    gl.uniform3fv(this.u(s, 'sol'), this.sol); gl.uniform3f(this.u(s, 'peint'), 1, 0.8, 0.62); gl.uniform3f(this.u(s, 'nuit'), 0.4, 0.2, 0.33);
    gl.uniform1f(this.u(s, 'vague'), this.vague); gl.uniform1f(this.u(s, 'voile'), this.voile);
    gl.bindVertexArray(this.va.rien.v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const poser = (l: Marque[]) => {
      if (!l.length) return;
      const q = this.va.marques.d, n = Math.min(400, l.length);
      for (let i = 0; i < n; i++) { const a = l[i]; q.set([a.x1, a.y1, a.x2, a.y2, a.r, a.creux ?? 0, 0, 0, ...a.c, a.a ?? 1], i * 12); }
      this.envoyer('marques', n * 12);
      debut('marque'); gl.bindVertexArray(this.va.marques.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    };
    poser(dessous);
    debut('corps', 0); gl.bindVertexArray(this.va.corps.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.n);
    const w = debut('mur'); gl.uniform3f(this.u(w, 'mur'), 1, 0.972, 0.93); gl.uniform3f(this.u(w, 'vif'), 1, 0.84, 0.33);
    gl.bindVertexArray(this.va.murs.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nm);
    gl.disable(gl.SCISSOR_TEST);
    poser(marques); gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
  }
}
