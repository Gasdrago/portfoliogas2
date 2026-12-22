import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { rythmes } from './rythmes';

/**
 * La manette en éclaté. Trois passes : les pièces (en couleur ou en papier blanc),
 * leurs normales pour en tirer un trait d'encre, puis les lumières, floutées comme
 * un halo de crayon. Une pièce non utilisée par le compagnon reste au trait.
 */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const doux = (v: number, a: number, b: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type V3 = [number, number, number];
interface Piece {
  couleur: string;
  rugosite?: number;
  metal?: number;
  /** Déplacement une fois la manette ouverte. */
  vers: V3;
  /** Moment du départ, 0 → 1. */
  depart: number;
  lumiere?: boolean;
}

const HAUT = 1.95; // la coque et tout ce qu'elle porte montent ensemble
const G = 1.05;
const piece = (couleur: string, vers: V3, depart: number, plus: Partial<Piece> = {}): Piece => ({ couleur, vers, depart, ...plus });

const PIECES: Record<string, Piece> = {
  coque: piece('#e58f87', [0, HAUT, 0], 0.15),
  fente: piece('#fff6e6', [0, HAUT + 0.42, 0.62], 0.3, { lumiere: true }),
  temoin: piece('#d8322c', [0, HAUT + 0.12, 0.7], 0.34, { lumiere: true }),
  cuvette: piece('#7a2834', [0.72, HAUT + 0.1, 0.05], 0.24),
  pivot: piece('#a51f27', [1.2, HAUT + 0.36, 0.14], 0.3),
  anneau: piece('#f2b024', [1.48, HAUT + 0.55, 0.19], 0.34, { rugosite: 0.35 }),
  bouchon: piece('#b3262b', [1.76, HAUT + 0.75, 0.24], 0.38),
  socle: piece('#7b3440', [0, -0.5, 0], 0.05),
  carte: piece('#2f3cae', [0, -0.12, 0], 0.1),
  puces: piece('#ecd9ac', [0, -0.12, 0], 0.1),
  batterie: piece('#dfe5f4', [0, 0.16, 0], 0.14),
  moteur: piece('#c3c7d2', [0, 0.36, 0], 0.18, { rugosite: 0.3, metal: 0.7 }),
  hautparleur: piece('#3a3c4a', [0, 0.72, 0], 0.22),
  moteurpaume: piece('#c3c7d2', [0, -0.36, 0.36], 0.12, { rugosite: 0.3, metal: 0.7 }),
  liserepaume: piece('#ffd9b4', [0, -0.38, 0.74], 0.16, { lumiere: true }),
  coussinet: piece('#33323a', [0, -0.4, 1.08], 0.2, { rugosite: 0.75 }),
};
for (const i of [1, 2, 3]) {
  const y = HAUT + (i - 2) * 0.12;
  PIECES[`moteurtouche${i}`] = piece('#c3c7d2', [-0.42 * G, y, 0], 0.2 + i * 0.02, { rugosite: 0.3, metal: 0.7 });
  PIECES[`lisere${i}`] = piece('#ffd9b4', [-0.86 * G, y, 0], 0.24 + i * 0.02, { lumiere: true });
  PIECES[`touche${i}`] = piece('#b3262b', [-1.28 * G, y, 0], 0.28 + i * 0.02);
}

const TOUCHES = [1, 2, 3];
const serie = (nom: string) => TOUCHES.map((i) => `${nom}${i}`);

export interface Jeu {
  couleur: string;
  pieces: string[];
  /** Pièces qui bougent dans la main, avec leur part de la force. */
  vibre: (piece: string, t: number) => number;
  lumiere: (piece: string, t: number) => number;
  teinte?: (t: number) => string;
  /** Angle de vue en radians, zoom. */
  vue: [number, number, number];
}

const f = (id: string, t: number) => rythmes[id].force(t + 20);
const rang = (nom: string) => Number(nom.slice(-1)) - 1;
const CRAYONS = ['#ffc928', '#ff9340', '#ff5fc8', '#8f78f5'];

export const JEUX: Record<string, Jeu> = {
  // Le suspense monte dans toute la manette, puis éclate.
  animateur: {
    couleur: '#ffc21a',
    pieces: ['fente', ...serie('lisere'), 'liserepaume', 'temoin', 'moteur', 'hautparleur', 'coque'],
    vibre: (n, t) => (n === 'moteur' ? 1 : n === 'hautparleur' ? 0.4 : n === 'coque' ? 0.3 : 0) * f('animateur', t),
    lumiere: (_, t) => 0.25 + 1.1 * f('animateur', t),
    vue: [-0.5, 0.2, 1],
  },
  // Une touche après l'autre : la lumière montre, la touche confirme.
  mentor: {
    couleur: '#ff8a2e',
    pieces: [...serie('lisere'), ...serie('touche'), ...serie('moteurtouche')],
    vibre: (n, t) => (Math.floor((t + 20) / 1.25) % 3 === 2 - rang(n) && !n.startsWith('lisere') ? 1.5 * f('mentor', t) : 0),
    lumiere: (n, t) => {
      const u = ((t + 20) / 1.25) % 3;
      const d = (u - (2 - rang(n)) + 3) % 3;
      return 0.12 + (d < 1 ? doux(d, 0, 0.12) * (1 - 0.55 * doux(d, 0.55, 1)) : 0.45 * (1 - doux(d, 1, 1.4)));
    },
    vue: [-0.86, 0.17, 1],
  },
  // Trois rebonds comme un rire, et un témoin qui change de couleur.
  complice: {
    couleur: '#ff6fd0',
    pieces: ['temoin', 'liserepaume', ...serie('touche'), ...serie('moteurtouche'), 'hautparleur'],
    vibre: (n, t) => (n === 'hautparleur' ? 0.5 : n.startsWith('lise') || n === 'temoin' ? 0 : 1) * f('complice', t - (n.startsWith('touche') ? rang(n) * 0.05 : 0)),
    lumiere: (_, t) => 0.35 + 0.8 * f('complice', t),
    teinte: (t) => CRAYONS[Math.floor((t + 20) / 1.9) % 4],
    vue: [-0.6, 0.18, 1],
  },
  // Une respiration sous la paume.
  calme: {
    couleur: '#8f78f5',
    pieces: ['fente', 'coussinet', 'moteurpaume', 'hautparleur'],
    vibre: (n, t) => (n === 'coussinet' ? 0.7 : n === 'moteurpaume' ? 1 : 0) * f('calme', t),
    lumiere: (_, t) => 0.2 + 2.6 * f('calme', t),
    vue: [-0.2, 0.2, 1],
  },
};

/* ---- Nuanceurs ------------------------------------------------------------ */
const BRUIT = /* glsl */ `
  float alea(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float bruit(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(alea(i), alea(i + vec2(1, 0)), f.x), mix(alea(i + vec2(0, 1)), alea(i + vec2(1, 1)), f.x), f.y);
  }`;

const colorier = (m: THREE.MeshStandardMaterial, u: Record<string, THREE.IUniform>) => {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uC, uPx; uniform vec4 uE;${BRUIT}`)
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        #include <opaque_fragment>
        vec2 px = gl_FragCoord.xy / uPx;
        // Papier blanc, et des hachures d'encre du côté de l'ombre.
        float jour = dot(normalize(normal), normalize(vec3(-0.45, 0.7, 0.55))) * 0.5 + 0.5;
        float trame = abs(fract((px.x + px.y + 2.5 * bruit(px / 26.0)) / 6.5) - 0.5) * 2.0;
        float hach = smoothstep(0.42, 0.2, jour) * smoothstep(0.62, 0.8, trame);
        vec3 papier = mix(vec3(0.985, 0.985, 1.0), vec3(0.32, 0.38, 0.74), hach * 0.55);
        // Le crayon remplit en aller-retours.
        float trait = abs(fract((px.x * 0.86 + px.y * 0.5 + 7.0 * bruit(px / 38.0)) / 11.0) - 0.5) * 2.0;
        float seuil = 0.55 * bruit(px / 60.0 + 3.0) + 0.45 * trait;
        float mine = smoothstep(seuil - 0.06, seuil + 0.06, uC * 1.14 - 0.07);
        vec3 teinte = mix(gl_FragColor.rgb, uE.rgb, clamp(uE.a, 0.0, 1.0));
        gl_FragColor = vec4(mix(papier, min(teinte, vec3(1.0)), mine), 1.0);`,
      );
  };
};

const PLEIN = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export interface Eclate {
  /** ouvert : 0 → 1. jeu : compagnon actif ou null. tout : 1 = toutes les pièces en couleur. */
  regler(etat: { ouvert: number; jeu: string | null; tour: number }): void;
  projeter(piece: string, sortie: THREE.Vector3, origine?: boolean): THREE.Vector3;
  force(piece: string): number;
  tourner(dx: number): void;
  /** Centre de l'objet et taille d'une unité, en pixels. */
  cadre(): { x: number; y: number; u: number };
  activer(actif: boolean): void;
  noms: string[];
}

export async function creerEclate(canvas: HTMLCanvasElement, url: string, apres: (t: number) => void): Promise<Eclate> {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.62;
  const soleil = new THREE.DirectionalLight('#fffaf0', 1.9);
  soleil.position.set(-3, 6, 5);
  scene.add(soleil);
  const camera = new THREE.PerspectiveCamera(20, 1, 1, 60);

  const px = { value: 1 };
  interface Noeud {
    nom: string;
    p: Piece;
    mesh: THREE.Mesh;
    base: THREE.Vector3;
    centre: THREE.Vector3;
    couleur: THREE.MeshStandardMaterial;
    trait: THREE.ShaderMaterial;
    lueur: THREE.MeshBasicMaterial;
    uC: { value: number };
    uE: { value: THREE.Vector4 };
    force: number;
  }
  const noeuds = new Map<string, Noeud>();
  let rangId = 0;
  gltf.scene.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  gltf.scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  for (const mesh of meshes) {
    let nom = mesh.name;
    for (let o: THREE.Object3D | null = mesh; o && !PIECES[nom]; o = o.parent) nom = o.name;
    const p = PIECES[nom];
    if (!p) continue;
    const uC = { value: 1 };
    const uE = { value: new THREE.Vector4(1, 1, 1, 0) };
    const couleur = new THREE.MeshStandardMaterial({ color: p.couleur, roughness: p.rugosite ?? 0.5, metalness: p.metal ?? 0, side: THREE.DoubleSide });
    colorier(couleur, { uC, uE, uPx: px });
    const trait = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uId: { value: ++rangId } },
      vertexShader: `varying vec3 vN; varying float vZ; void main() { vN = normalMatrix * normal; vec4 q = modelViewMatrix * vec4(position, 1.0); vZ = -q.z; gl_Position = projectionMatrix * q; }`,
      fragmentShader: `varying vec3 vN; varying float vZ; uniform float uId; void main() { vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0); gl_FragColor = vec4(n.xy, vZ, uId); }`,
    });
    const lueur = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide, toneMapped: false });
    mesh.removeFromParent();
    mesh.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.updateMatrixWorld(true);
    const centre = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3());
    // Point visé par la légende : le haut d'un liseré plutôt que son centre, qui est vide.
    if (nom.startsWith('lisere')) {
      const pos = mesh.geometry.getAttribute('position');
      const q = new THREE.Vector3();
      centre.y = -Infinity;
      for (let i = 0; i < pos.count; i++) if (q.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).y > centre.y) centre.copy(q);
    } else if (nom === 'coque') centre.set(0.3, 1.85, 0.2);
    scene.add(mesh);
    noeuds.set(nom, { nom, p, mesh, base: mesh.position.clone(), centre, couleur, trait, lueur, uC, uE, force: 0 });
  }

  const cible = (w: number, h: number, o: THREE.RenderTargetOptions) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, ...o });
  const rtCouleur = cible(4, 4, { samples: 4 });
  const rtTrait = cible(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const rtA = cible(4, 4, {});
  const rtB = cible(4, 4, {});

  const ecran = new THREE.Scene();
  const oeil = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  ecran.add(quad);
  const flou = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
    vertexShader: PLEIN,
    fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main() { vec4 s = vec4(0.0); float k = 0.0; for (int i = -8; i <= 8; i++) { float w = exp(-float(i * i) / 26.0); s += texture2D(t, vUv + d * float(i)) * w; k += w; } gl_FragColor = s / k; }`,
    depthTest: false,
  });
  const final = new THREE.ShaderMaterial({
    uniforms: {
      tC: { value: rtCouleur.texture },
      tT: { value: rtTrait.texture },
      tL: { value: rtA.texture },
      pas: { value: new THREE.Vector2() },
      uPx: px,
      phase: { value: 0 },
    },
    vertexShader: PLEIN,
    depthTest: false,
    blending: THREE.NoBlending,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D tC, tT, tL;
      uniform vec2 pas;
      uniform float uPx, phase;
      ${BRUIT}
      vec3 nrm(vec4 s) { return vec3(s.xy, sqrt(max(0.0, 1.0 - dot(s.xy, s.xy)))); }
      float bord(vec4 a, vec4 b) {
        if (abs(a.w - b.w) > 0.5) return 1.0;
        if (a.w < 0.5) return 0.0;
        float n = 1.0 - dot(nrm(a), nrm(b));
        float z = abs(a.z - b.z);
        return max(smoothstep(0.16, 0.5, n) * 0.9, smoothstep(0.09, 0.2, z));
      }
      float encre(vec2 uv, float r) {
        vec2 e = pas * r;
        vec4 c = texture2D(tT, uv);
        float m = bord(c, texture2D(tT, uv + vec2(e.x, 0.0)));
        m += bord(c, texture2D(tT, uv - vec2(e.x, 0.0)));
        m += bord(c, texture2D(tT, uv + vec2(0.0, e.y)));
        m += bord(c, texture2D(tT, uv - vec2(0.0, e.y)));
        m += bord(c, texture2D(tT, uv + e * 0.7));
        m += bord(c, texture2D(tT, uv - e * 0.7));
        m += bord(c, texture2D(tT, uv + vec2(e.x, -e.y) * 0.7));
        m += bord(c, texture2D(tT, uv + vec2(-e.x, e.y) * 0.7));
        return smoothstep(0.6, 3.6, m);
      }
      void main() {
        vec2 px = vUv / pas / uPx;
        // Le trait tremble un peu, comme redessiné à la main.
        vec2 t = vec2(bruit(px / 21.0 + phase * 7.3), bruit(px / 21.0 + 40.0 - phase * 5.1)) - 0.5;
        float l = encre(vUv + t * pas * uPx * 1.7, uPx * 0.95);
        vec4 c = texture2D(tC, vUv);
        vec4 g = texture2D(tL, vUv);
        float a = clamp(g.a * 2.4, 0.0, 1.0);
        vec3 lum = g.rgb / max(g.a, 1e-4);
        vec3 col = c.rgb + lum * a * 0.35 * c.a;
        col = mix(col, lum * max(c.a, 0.0) , a * 0.35 * c.a);
        float hors = (1.0 - c.a) * a * 0.85;
        col += lum * hors;
        float al = c.a + hors;
        col = mix(col, vec3(0.0194, 0.0296, 0.3278), l * 0.92);
        al = max(al, l * 0.92);
        vec3 s = clamp(col / max(al, 1e-4), 0.0, 1.0);
        s = mix(1.055 * pow(s, vec3(1.0 / 2.4)) - 0.055, s * 12.92, step(s, vec3(0.0031308)));
        gl_FragColor = vec4(s * al, al);
      }`,
  });

  /* ---- État ---------------------------------------------------------------- */
  let etat = { ouvert: 0, jeu: null as string | null, tour: 0 };
  const cam = { az: 0.5, el: 0.16, zoom: 1, ouvert: 0 };
  let main = 0;
  let mainCible = 0;
  let largeur = 1;
  let hauteur = 1;
  let portrait = false;
  let unite = 1;
  let finesse = 1;
  let lentes = 0;

  const taille = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    largeur = w;
    hauteur = h;
    portrait = w < 900;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, portrait ? 2 : 1.75) * finesse);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    px.value = dpr;
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    rtCouleur.setSize(W, H);
    rtTrait.setSize(W, H);
    rtA.setSize(Math.round(W / 6), Math.round(H / 6));
    rtB.setSize(Math.round(W / 6), Math.round(H / 6));
    final.uniforms.pas.value.set(1 / W, 1 / H);
  };
  new ResizeObserver(taille).observe(canvas);
  taille();

  const c3 = new THREE.Color();
  const v = new THREE.Vector3();
  const depl = (n: Noeud, sortie: THREE.Vector3) => {
    const k = doux(cam.ouvert, n.p.depart * 0.9, n.p.depart * 0.9 + 0.6);
    sortie.set(...n.p.vers).multiplyScalar(k);
    if (portrait) {
      sortie.x *= 0.66;
      sortie.z *= 0.8;
    }
    return sortie;
  };

  const poser = (t: number, dt: number) => {
    const lisse = 1 - Math.exp(-dt * 5);
    const jeu = etat.jeu ? JEUX[etat.jeu] : null;
    cam.ouvert += (etat.ouvert - cam.ouvert) * (1 - Math.exp(-dt * 9));
    const [az, el, zoom] = jeu ? jeu.vue : [etat.tour, 0.17, 1];
    if (jeu) mainCible *= 1 - dt * 0.05;
    main += (mainCible - main) * (1 - Math.exp(-dt * 10));
    cam.az += (az - cam.az) * lisse * 0.7;
    cam.el += (el - cam.el) * lisse * 0.7;
    cam.zoom += (zoom - cam.zoom) * lisse * 0.7;

    for (const n of noeuds.values()) {
      const actif = !jeu || jeu.pieces.includes(n.nom);
      n.uC.value += ((actif ? 1 : 0) - n.uC.value) * (1 - Math.exp(-dt * 3.2));
      n.force = jeu && actif ? jeu.vibre(n.nom, t) : 0;
      const allume = n.p.lumiere && jeu && jeu.pieces.includes(n.nom) ? clamp(jeu.lumiere(n.nom, t)) : 0;
      if (n.p.lumiere) {
        c3.set(jeu?.teinte && n.nom === 'temoin' ? jeu.teinte(t) : (jeu?.couleur ?? n.p.couleur));
        const e = n.uE.value;
        const k = 1 - Math.exp(-dt * 22);
        e.x += (c3.r - e.x) * k;
        e.y += (c3.g - e.y) * k;
        e.z += (c3.b - e.z) * k;
        e.w += (allume - e.w) * k;
        n.lueur.color.setRGB(e.x * e.w, e.y * e.w, e.z * e.w);
        n.lueur.opacity = e.w;
      }
      depl(n, v);
      const s = Math.sin(t * 62 + rangId) * n.force * 0.03;
      n.mesh.position.copy(n.base).add(v);
      n.mesh.position.x += s;
      n.mesh.position.y += s * 0.5;
    }

    // Cadrage : l'objet occupe la partie droite de la feuille, le texte la gauche.
    const o = doux(cam.ouvert, 0, 1);
    const demiH = THREE.MathUtils.lerp(1.95, 3.08, o);
    const demiL = THREE.MathUtils.lerp(1.7, portrait ? 2.5 : 3.3, o);
    const libre = portrait ? 1 : 0.7;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const aspect = largeur / hauteur;
    const d = Math.max(demiH / tan, demiL / (tan * aspect * libre)) / cam.zoom;
    const a = cam.az + main;
    const y = THREE.MathUtils.lerp(1.1, 1.78, o);
    camera.position.set(Math.sin(a) * Math.cos(cam.el) * d, y + Math.sin(cam.el) * d, Math.cos(a) * Math.cos(cam.el) * d);
    camera.lookAt(0, y, 0);
    camera.aspect = aspect;
    camera.near = d - 6;
    camera.far = d + 6;
    if (portrait) camera.clearViewOffset();
    else camera.setViewOffset(largeur, hauteur, -largeur * 0.13, 0, largeur, hauteur);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    unite = hauteur / (2 * d * tan);
  };

  const passe = (choix: (n: Noeud) => THREE.Material, rt: THREE.WebGLRenderTarget) => {
    for (const n of noeuds.values()) n.mesh.material = choix(n);
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(scene, camera);
  };
  const plein = (m: THREE.ShaderMaterial, rt: THREE.WebGLRenderTarget | null) => {
    quad.material = m;
    renderer.setRenderTarget(rt);
    renderer.render(ecran, oeil);
  };

  const rendre = (t: number) => {
    passe((n) => n.couleur, rtCouleur);
    passe((n) => n.trait, rtTrait);
    // Les pièces opaques masquent les lumières : elles s'écrivent en noir transparent.
    for (const n of noeuds.values()) {
      n.lueur.blending = THREE.NoBlending;
    }
    passe((n) => n.lueur, rtA);
    for (const e of [1, 2, 4]) {
      flou.uniforms.t.value = rtA.texture;
      flou.uniforms.d.value.set(e / rtA.width, 0);
      plein(flou, rtB);
      flou.uniforms.t.value = rtB.texture;
      flou.uniforms.d.value.set(0, e / rtA.height);
      plein(flou, rtA);
    }
    final.uniforms.phase.value = Math.floor(t * 5);
    plein(final, null);
  };
  for (const n of noeuds.values()) if (!n.p.lumiere) n.lueur.opacity = 0;

  let id = 0;
  let avant = 0;
  const boucle = (ms: number) => {
    const t = ms / 1000;
    // Machine à la peine : on réduit une fois la définition plutôt que la fluidité.
    lentes = t - avant > 0.03 ? lentes + 1 : 0;
    if (lentes > 45 && finesse === 1) {
      finesse = 0.6;
      taille();
    }
    poser(t, clamp(t - avant, 0.001, 0.1));
    avant = t;
    rendre(t);
    apres(t);
    id = requestAnimationFrame(boucle);
  };

  return {
    noms: [...noeuds.keys()],
    regler: (e) => (etat = e),
    force: (nom) => noeuds.get(nom)?.force ?? 0,
    tourner: (dx) => (mainCible = clamp(mainCible + dx, -Math.PI, Math.PI)),
    cadre: () => ({ x: largeur * (portrait ? 0.5 : 0.63), y: hauteur / 2, u: unite / cam.zoom }),
    projeter(nom, sortie, origine = false) {
      const n = noeuds.get(nom)!;
      sortie.copy(n.centre);
      if (!origine) sortie.add(depl(n, v));
      sortie.project(camera);
      return sortie.set((sortie.x * 0.5 + 0.5) * largeur, (0.5 - sortie.y * 0.5) * hauteur, sortie.z);
    },
    activer(actif) {
      cancelAnimationFrame(id);
      if (actif) {
        avant = performance.now() / 1000;
        id = requestAnimationFrame(boucle);
      }
    },
  };
}
