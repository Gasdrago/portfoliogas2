import { reducedMotion } from '../motion';

const SOMMET = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}';
/** La photo de la mer ondule : fort au premier plan, à peine à l'horizon, pas du tout sur le sable. */
const PIXEL = `precision mediump float;varying vec2 v;uniform sampler2D s;uniform float t;
void main(){
  float k=smoothstep(.0,.35,v.y)*(1.-smoothstep(.80,.93,v.y));
  float f=mix(150.,42.,v.y);
  float a=sin(v.y*f*2.1+t*1.5+sin(v.x*11.+t*.5)*1.6);
  float b=sin(v.x*38.+v.y*f*.8-t*1.1);
  vec2 d=vec2(b*.0011,a*.0019)*k*(.35+v.y);
  vec3 c=texture2D(s,v+d).rgb;
  c+=vec3(.05,.06,.055)*k*max(0.,a*b-.35);
  gl_FragColor=vec4(c,1.);
}`;

/** Anime l'eau d'une image avec WebGL. Sans WebGL ou en mouvement réduit, l'image reste fixe. */
export const creerEau = (zone: HTMLElement): void => {
  const image = zone.querySelector<HTMLImageElement>('[data-garde-fond]')!;
  const canvas = zone.querySelector('canvas')!;
  if (reducedMotion()) return;
  let id = 0;
  let pret = false;
  let gl: WebGLRenderingContext | null = null;
  let temps: WebGLUniformLocation | null = null;

  const preparer = () => {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return false;
    const prog = gl.createProgram()!;
    for (const [type, code] of [[gl.VERTEX_SHADER, SOMMET], [gl.FRAGMENT_SHADER, PIXEL]] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, code);
      gl.compileShader(sh);
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    for (const [k, val] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const)
      gl.texParameteri(gl.TEXTURE_2D, k, val);
    temps = gl.getUniformLocation(prog, 't');
    return true;
  };

  const taille = () => {
    const k = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.min(Math.round(zone.offsetWidth * k), image.naturalWidth);
    const h = Math.round((w * zone.offsetHeight) / zone.offsetWidth);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl!.viewport(0, 0, w, h);
    }
  };

  let dernier = 0;
  // Une image sur deux suffit à la houle, et laisse le défilement libre.
  const dessiner = (now: number) => {
    id = requestAnimationFrame(dessiner);
    if (now - dernier < 30) return;
    dernier = now;
    taille();
    gl!.uniform1f(temps, now / 1000);
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    canvas.style.opacity = '1';
  };

  new IntersectionObserver(async ([e]) => {
    cancelAnimationFrame(id);
    if (!e.isIntersecting || !zone.offsetWidth) return;
    try {
      await image.decode();
      pret ||= preparer();
    } catch {
      return;
    }
    if (pret) {
      cancelAnimationFrame(id);
      id = requestAnimationFrame(dessiner);
    }
  }).observe(zone);
};
