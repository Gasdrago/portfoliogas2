import { reducedMotion } from '../motion';
import { semer } from './perles';

const ENCRE = 3300;
const ACCENT = 900;
const COTE = Math.PI / 2;

const SOMMET = `attribute vec4 p;uniform float a,k,e,orange;uniform vec2 t;varying float v;varying float o;
void main(){
  float n=fract(sin(dot(p.xy,vec2(12.9898,78.233)))*43758.5453);
  float m=fract(n*91.7);
  float u=smoothstep(n*.45,.55+n*.45,e);
  vec3 q=p.xyz*mix(1.55,1.,u)+vec3(n-.5,m-.5,.5-n)*90.*(1.-u);
  float c=cos(a),s=sin(a);
  float x=q.x*c+q.z*s,z=q.z*c-q.x*s,f=420./(420.-z);
  gl_Position=vec4(vec2(x,q.y)*f*k*2./t,0.,1.);
  gl_PointSize=max(1.8,p.w*2.*f*k);
  v=u*(.66+.34*smoothstep(-55.,45.,z));o=orange;
}`;
const PIXEL = `precision mediump float;varying float v;varying float o;uniform vec3 encre,accent;
void main(){
  float d=length(gl_PointCoord-.5);
  float b=(1.-smoothstep(.38,.5,d))*v;
  gl_FragColor=vec4(mix(encre,accent,o)*b,b);
}`;

const doux = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);

/** « Deux regards » (accueil et pied de page) : chaque sculpture se prépare en approchant de l'écran. */
export const initRegards = (): void => {
  const guet = new IntersectionObserver(
    (entrees) => {
      for (const e of entrees) {
        if (!e.isIntersecting) continue;
        guet.unobserve(e.target);
        animer(e.target as HTMLElement);
      }
    },
    { rootMargin: '50%' },
  );
  document.querySelectorAll('[data-regards]').forEach((el) => guet.observe(el));
};

/** La sculpture tourne seule, au clic, au glissé ou au clavier. */
const animer = (racine: HTMLElement): void => {
  const canvas = racine.querySelector('canvas')!;
  const imageFixe = () => {
    canvas.remove();
    racine.insertAdjacentHTML('beforeend', racine.querySelector('noscript')?.textContent ?? '');
  };
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return imageFixe();

  const prog = gl.createProgram()!;
  for (const [type, code] of [[gl.VERTEX_SHADER, SOMMET], [gl.FRAGMENT_SHADER, PIXEL]] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, code);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return imageFixe();
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, semer(ENCRE, ACCENT), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 4, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const u = (nom: string) => gl.getUniformLocation(prog, nom);
  const [uA, uK, uE, uT, uO] = ['a', 'k', 'e', 't', 'orange'].map(u);
  // L'encre suit la couleur du texte : sombre sur papier, claire sur la nuit.
  const [r, v, b] = (getComputedStyle(canvas).color.match(/[\d.]+/g) ?? []).map((c) => +c / 255);
  gl.uniform3f(u('encre'), r, v, b);
  gl.uniform3f(u('accent'), 1, 0.302, 0.071);

  const calme = reducedMotion();
  let angle = 0;
  let vue = 0;
  let elan: { de: number; vers: number; t0: number; duree: number } | null = null;
  let suivant = 0; // prochaine rotation automatique ; 0 = arrêtée par le visiteur
  let naissance = 0;
  let prise: { x: number; angle: number; bouge: boolean } | null = null;
  let id = 0;
  let visible = false;

  const dessiner = (balance: number, e: number) => {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * d);
    const h = Math.round(canvas.clientHeight * d);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uT, w, h);
    gl.uniform1f(uK, Math.min(h / 122, w / 142));
    gl.uniform1f(uA, angle + balance);
    gl.uniform1f(uE, e);
    gl.uniform1f(uO, 0);
    gl.drawArrays(gl.POINTS, 0, ENCRE);
    gl.uniform1f(uO, 1);
    gl.drawArrays(gl.POINTS, ENCRE, ACCENT);
  };

  const marquer = (n: number) => {
    vue = n;
    racine.dataset.regards = n ? 'code' : 'personne';
  };

  const tourner = (n: number, now: number, duree: number) => {
    marquer(n);
    elan = { de: angle, vers: n * COTE, t0: now, duree };
  };

  const image = (now: number) => {
    id = 0;
    if (!naissance) {
      naissance = now;
      if (!calme) suivant = now + 4200;
    }
    const e = calme ? 1 : Math.min(1, (now - naissance) / 1500);
    if (elan) {
      const q = Math.min(1, (now - elan.t0) / elan.duree);
      angle = elan.de + (elan.vers - elan.de) * doux(q);
      if (q === 1) elan = null;
    } else if (!prise && suivant && now > suivant) {
      tourner(1 - vue, now, 2100);
      suivant = now + 2100 + 3200;
    }
    // Au repos, un léger balancement laisse deviner l'épaisseur.
    dessiner(calme || prise ? 0 : Math.sin(now / 1300) * 0.03, e);
    if (visible && (!calme || elan || prise)) relancer();
  };
  const relancer = () => {
    id ||= requestAnimationFrame(image);
  };

  const retourner = () => {
    suivant = 0;
    tourner(1 - vue, performance.now(), calme ? 1 : 1500);
    relancer();
  };
  canvas.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    ev.preventDefault();
    if (!ev.repeat) retourner();
  });

  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.button) return;
    prise = { x: ev.clientX, angle, bouge: false };
    elan = null;
    suivant = 0;
    canvas.setPointerCapture(ev.pointerId);
    relancer();
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (!prise) return;
    prise.bouge ||= Math.abs(ev.clientX - prise.x) > 6;
    if (!prise.bouge) return;
    // Un geste d'environ la moitié de la sculpture passe d'un regard à l'autre.
    const a = prise.angle - ((ev.clientX - prise.x) / canvas.clientWidth) * 3;
    angle = Math.max(-0.35, Math.min(COTE + 0.35, a));
    const n = angle > COTE / 2 ? 1 : 0;
    if (n !== vue) marquer(n);
  });
  const lacher = (ev: PointerEvent) => {
    if (!prise) return;
    const clic = !prise.bouge && ev.type === 'pointerup';
    prise = null;
    if (clic) return retourner();
    tourner(vue, performance.now(), 700);
    relancer();
  };
  canvas.addEventListener('pointerup', lacher);
  canvas.addEventListener('pointercancel', lacher);
  canvas.addEventListener('webglcontextlost', imageFixe);
  new ResizeObserver(relancer).observe(canvas);

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) relancer();
  }).observe(canvas);
};
