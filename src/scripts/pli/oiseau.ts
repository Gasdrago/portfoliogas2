import * as THREE from 'three';

/**
 * L'oiseau de Pli en volume, d'après la mascotte de 2025 : contour de la tête et
 * tache jaune relevés sur l'image d'origine (300 px = 1 unité, origine aux pattes).
 * Son duvet est fait de couches superposées, percées brin par brin dans le shader.
 * Il est articulé : tête, regard, pupilles, paupières, bec, ailes et huppe.
 */
const X0 = 297;
const Y0 = 776;
const px = (x: number, y: number): [number, number] => [(x - X0) / 300, (Y0 - y) / 300];

/** Rayon de la tête tous les 5°, du sommet au menton. */
const TETE = [
  0.727, 0.723, 0.72, 0.717, 0.713, 0.713, 0.715, 0.717, 0.723, 0.73, 0.743, 0.758, 0.775, 0.793, 0.82, 0.852, 0.888, 0.937, 0.978, 0.945, 0.915,
  0.888, 0.862, 0.833, 0.81, 0.788, 0.768, 0.752, 0.742, 0.733, 0.722, 0.712, 0.704, 0.698, 0.693, 0.69, 0.69,
];
const TACHE =
  'M250,78 240,83 239,85 246,89 253,96 261,108 266,123 268,136 268,147 266,159 264,164 260,168 250,168 224,160 188,153 165,153 159,156 186,163 203,170 216,178 236,193 250,208 263,224 275,244 294,286 297,288 327,230 343,208 360,191 375,179 395,168 417,160 436,157 441,154 436,152 402,153 370,160 344,168 338,168 333,164 331,159 329,149 329,131 331,119 341,99 347,93 358,88 358,86 352,82 341,78z';
/** Demi-largeur du corps, de bas en haut. */
const CORPS: [number, number][] = [
  [0.225, 0.02], [0.232, 0.2], [0.27, 0.35], [0.34, 0.445], [0.44, 0.51], [0.56, 0.542], [0.7, 0.53], [0.83, 0.49], [0.96, 0.43], [1.08, 0.36], [1.2, 0.2],
];
const Y_TETE = px(0, 290)[1];
const COU = 1.06;
const BLEU = '#0f4fd6';
const JAUNE = '#f6c53a';
const BEC = '#ffb800';

const lisser = (t: number) => t * t * (3 - 2 * t);
const vers = (a: number, b: number, dt: number, v: number) => a + (b - a) * (1 - Math.exp(-dt * v));
const seuil = (a: number, b: number, v: number) => lisser(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));

/** Ressort amorti : il dépasse un peu sa cible, comme un vrai geste. */
class Ressort {
  v = 0;
  x: number;
  constructor(x = 0, private raideur = 120, private frein = 13) {
    this.x = x;
  }
  vers(cible: number, dt: number) {
    // Petits pas fixes, pour rester stable quand l'image saute.
    for (let reste = dt; reste > 1e-5; reste -= 0.008) {
      const h = Math.min(0.008, reste);
      this.v += ((cible - this.x) * this.raideur - this.v * this.frein) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

/** Nappe paramétrée (i, j) → point, avec ses coordonnées de texture. */
const nappe = (n: number, m: number, f: (u: number, v: number) => [number, number, number], uv?: (p: [number, number, number]) => [number, number]) => {
  const pos: number[] = [];
  const tex: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const p = f(i / n, j / m);
      pos.push(...p);
      tex.push(...(uv ? uv(p) : ([i / n, j / m] as [number, number])));
      if (i < n && j < m) {
        const a = i * (m + 1) + j;
        idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

const rayonTete = (t: number) => {
  // t : angle depuis le sommet, dans les deux sens.
  const a = (Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) / Math.PI) * 36;
  const i = Math.min(35, Math.floor(a));
  return THREE.MathUtils.lerp(TETE[i], TETE[i + 1], a - i);
};
const PROF = 0.6;
/** Profondeur de la tête en un point de sa face. */
const zTete = (x: number, y: number) => {
  const r = Math.min(1, Math.hypot(x, y) / rayonTete(Math.atan2(x, y)));
  return PROF * Math.sqrt(1 - r ** 2.5);
};
const largeurCorps = (y: number) => {
  let i = 0;
  while (i < CORPS.length - 2 && CORPS[i + 1][0] < y) i++;
  const [a, b] = [CORPS[i], CORPS[i + 1]];
  return THREE.MathUtils.lerp(a[1], b[1], THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1));
};

export interface Humeur {
  /** Point du monde que l'oiseau regarde. */
  regard: THREE.Vector3 | null;
  parle: boolean;
  vole: boolean;
  /** Aile levée pour montrer : -1 à gauche de l'écran, 1 à droite, 0 au repos. */
  montre: number;
  /** Tête penchée : il réfléchit ou n'est pas sûr. */
  penche: number;
  /** Lecture : les yeux balaient de gauche à droite. */
  lit: boolean;
}

/** Yeux et bec, en coordonnées de la tête (origine au centre du losange). */
const OEIL = { x: 0.408, y: px(0, 282)[1] - Y_TETE, l: 0.225, h: 0.272, p: 0.17 };
const Y_BEC = px(0, 368)[1] - Y_TETE;

export const creerOiseau = (couches: number) => {
  const racine = new THREE.Group();
  const poupee = new THREE.Group();
  racine.add(poupee);

  /* ---- Matières ------------------------------------------------------------ */
  // Grain partagé : il casse les reflets du bec, des pattes et des poches.
  const cGrain = document.createElement('canvas');
  cGrain.width = cGrain.height = 256;
  const gGrain = cGrain.getContext('2d')!;
  const bruit = gGrain.createImageData(256, 256);
  for (let i = 0; i < bruit.data.length; i += 4) {
    bruit.data[i] = bruit.data[i + 1] = bruit.data[i + 2] = 110 + Math.random() * 145;
    bruit.data[i + 3] = 255;
  }
  gGrain.putImageData(bruit, 0, 0);
  const grain = new THREE.CanvasTexture(cGrain);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.repeat.set(3, 3);
  const mat = (color: string, roughness = 0.5, plus: THREE.MeshPhysicalMaterialParameters = {}) =>
    new THREE.MeshPhysicalMaterial({ color, roughness, side: THREE.DoubleSide, ...plus });

  const vent = { value: new THREE.Vector3() };
  const gonfle = { value: 1 };
  /** Le duvet : `aPoil` donne sa longueur en chaque point, `aOmbre` l'ombre des creux. */
  const duvet = (longueur: number, couleur: string, map: THREE.Texture | null, peau: boolean, sens: number) => {
    // Éclairage simple : le duvet n'a pas de reflet, et chaque couche se calcule vite.
    const m = new THREE.MeshLambertMaterial({ color: couleur, map, side: peau ? THREE.DoubleSide : THREE.FrontSide });
    if (!peau) {
      // Bords lissés par la couverture, sans percer la transparence de la page derrière.
      m.alphaToCoverage = true;
      m.blending = THREE.CustomBlending;
      m.blendSrc = m.blendSrcAlpha = m.blendDstAlpha = THREE.OneFactor;
      m.blendDst = THREE.ZeroFactor;
    }
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uVent = vent;
      sh.uniforms.uGonfle = gonfle;
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute float aPoil, aOmbre; ${peau ? '' : 'attribute float aCouche;'}
          uniform vec3 uVent; uniform float uGonfle;
          varying float vHaut, vOmbre, vPoil, vTouffe; varying vec3 vRacine;
          float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
          float nuage(vec3 p) {
            vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
          }`,
        )
        .replace(
          '#include <begin_vertex>',
          `float haut = ${peau ? '0.0' : 'aCouche'};
          float lg = ${longueur.toFixed(3)} * aPoil * uGonfle;
          vec3 peigne = vec3(position.x * 0.25, ${sens.toFixed(2)}, -0.1) + uVent;
          vec3 transformed = position + normal * lg * haut + peigne * lg * haut * haut;
          vHaut = haut; vOmbre = aOmbre; vRacine = position;
          vPoil = aPoil;
          vTouffe = nuage((position + 4.0) * vec3(9.0, 6.0, 9.0));`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vHaut, vOmbre, vPoil, vTouffe; varying vec3 vRacine;
          float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
          float brin = 0.5;`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          // Grille tournée : les brins ne s'alignent sur aucun axe.
          vec3 q = mat3(0.80, 0.36, -0.48, -0.42, 0.91, -0.02, 0.43, 0.22, 0.88) * (vRacine + 4.0) * vec3(66.0, 40.0, 66.0);
          vec3 c = floor(q);
          brin = h31(c);
          ${
            peau
              ? ''
              : `vec3 e = (fract(q) - 0.5) - (vec3(h31(c + 7.1), h31(c + 3.7), h31(c + 9.2)) - 0.5) * 0.5;
          float d = length(e);
          float rayon = 0.68 * (1.0 - vHaut / ((0.5 + 0.5 * brin) * (0.55 + 0.6 * vTouffe)));
          float al = clamp((rayon - d) / max(fwidth(d), 0.02) + 0.5, 0.0, 1.0);
          if (al < 0.35 || vPoil < 0.08) discard;
          diffuseColor.a = al;`
          }
          diffuseColor.rgb *= mix(mix(0.42, 0.8, smoothstep(0.2, 0.7, diffuseColor.r)), 1.12, smoothstep(0.0, 0.9, vHaut)) * (0.88 + 0.2 * brin) * (0.8 + 0.4 * vTouffe) * vOmbre;`,
        )
        .replace(
          '#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>
          normal = normalize(normal + (vec3(brin, h31(c + 1.3), h31(c + 2.9)) - 0.5) * 0.45);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `// Liseré : les pointes accrochent la lumière sur les bords.
          float bord = pow(1.0 - clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0), 2.5);
          outgoingLight += diffuseColor.rgb * (0.36 + 0.36 * normal.y + bord * (0.25 + 0.75 * vHaut) * 0.7);
          #include <opaque_fragment>`,
        );
    };
    m.customProgramCacheKey = () => `duvet-${longueur}-${peau}-${!!map}-${sens}`;
    return m;
  };

  const ajouter = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number] = [0, 0, 0], e?: [number, number, number], ombre = true) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(...p);
    if (e) o.scale.set(...e);
    o.castShadow = ombre;
    o.receiveShadow = ombre;
    parent.add(o);
    return o;
  };
  type Point = (x: number, y: number, z: number) => number;
  // Une couche sur deux d'abord : en garder la moitié conserve un duvet régulier.
  const toisons: THREE.InstancedBufferGeometry[] = [];
  const rang = (i: number, n: number) => (i < Math.ceil(n / 2) ? i * 2 : (i - Math.ceil(n / 2)) * 2 + 1);
  /** Une forme couverte de duvet : la peau, puis ses couches instanciées. */
  const plumer = (parent: THREE.Object3D, g: THREE.BufferGeometry, longueur: number, couleur: string, poil: Point = () => 1, ombre: Point = () => 1, map: THREE.Texture | null = null, sens = -0.75) => {
    const P = g.getAttribute('position');
    const a = new Float32Array(P.count);
    const b = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) {
      a[i] = poil(P.getX(i), P.getY(i), P.getZ(i));
      b[i] = ombre(P.getX(i), P.getY(i), P.getZ(i));
    }
    g.setAttribute('aPoil', new THREE.BufferAttribute(a, 1));
    g.setAttribute('aOmbre', new THREE.BufferAttribute(b, 1));
    const o = new THREE.Group();
    parent.add(o);
    ajouter(o, g, duvet(longueur, couleur, map, true, sens));
    const n = Math.max(6, Math.round(couches * Math.min(1, longueur / 0.08)));
    const inst = new THREE.InstancedBufferGeometry();
    inst.index = g.index;
    for (const [nom, at] of Object.entries(g.attributes)) inst.setAttribute(nom, at);
    inst.setAttribute('aCouche', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (n - rang(i, n)) / n), 1));
    inst.instanceCount = n;
    toisons.push(inst);
    const f = ajouter(o, inst, duvet(longueur, couleur, map, false, sens));
    f.castShadow = f.receiveShadow = false;
    f.frustumCulled = false;
    return o;
  };
  /** Une nappe dont les normales regardent dehors. */
  const dehors = (g: THREE.BufferGeometry, centre: Point | null = null) => {
    const P = g.getAttribute('position');
    const N = g.getAttribute('normal');
    let somme = 0;
    g.computeBoundingSphere();
    const c = g.boundingSphere!.center;
    for (let i = 0; i < P.count; i++) somme += centre ? N.getZ(i) * centre(0, 0, 0) : (P.getX(i) - c.x) * N.getX(i) + (P.getY(i) - c.y) * N.getY(i) + (P.getZ(i) - c.z) * N.getZ(i);
    if (somme < 0) {
      const ix = g.index!;
      for (let i = 0; i < ix.count; i += 3) {
        const t = ix.getX(i);
        ix.setX(i, ix.getX(i + 1));
        ix.setX(i + 1, t);
      }
      g.computeVertexNormals();
    }
    return g;
  };
  /** Recolle les normales au raccord d'une nappe fermée (premier et dernier méridien). */
  const coudre = (g: THREE.BufferGeometry, n: number, m: number) => {
    const N = g.getAttribute('normal');
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const u = i * (m + 1);
      a.fromBufferAttribute(N, u).add(b.fromBufferAttribute(N, u + m)).normalize();
      N.setXYZ(u, a.x, a.y, a.z);
      N.setXYZ(u + m, a.x, a.y, a.z);
    }
    return g;
  };
  const boule = new THREE.SphereGeometry(1, 48, 32);

  /* ---- Tête ---------------------------------------------------------------- */
  const tete = new THREE.Group();
  tete.position.y = COU;
  poupee.add(tete);
  const dy = Y_TETE - COU;
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g2 = c.getContext('2d')!;
  g2.fillStyle = BLEU;
  g2.fillRect(0, 0, 1024, 1024);
  // La face occupe [-1, 1] en x et y ; la tache est dessinée dans les pixels de l'image d'origine.
  g2.setTransform(512 / 300, 0, 0, 512 / 300, 512 - (X0 * 512) / 300, 512 - (290 * 512) / 300);
  g2.fillStyle = JAUNE;
  g2.fill(new Path2D(TACHE));
  g2.fillRect(252, 40, 92, 46);
  // Joues un peu plus claires
  for (const x of [120, 474]) {
    const d = g2.createRadialGradient(x, 385, 5, x, 385, 75);
    d.addColorStop(0, 'rgb(120 175 255 / 0.55)');
    d.addColorStop(1, 'rgb(120 175 255 / 0)');
    g2.fillStyle = d;
    g2.fillRect(x - 80, 300, 160, 170);
  }
  const peau = new THREE.CanvasTexture(c);
  peau.colorSpace = THREE.SRGBColorSpace;
  peau.anisotropy = 8;
  const demiTete = (sens: number) => {
    const [n, m] = sens > 0 ? [44, 132] : [22, 88];
    const g = nappe(
      n,
      m,
      (u, v) => {
        const t = v * Math.PI * 2;
        const r = Math.sin((u * Math.PI) / 2) ** 0.92;
        const R = rayonTete(t) * r;
        return [Math.sin(t) * R, Math.cos(t) * R, sens * PROF * (sens > 0 ? 1 : 0.86) * Math.sqrt(Math.max(0, 1 - r ** 2.5))];
      },
      ([x, y]) => [0.5 + x / 2, 0.5 + y / 2],
    );
    return coudre(dehors(g, () => sens), n, m);
  };
  // Le duvet s'arrête autour des yeux et du bec, et s'allonge aux joues.
  const autourOeil = (x: number, y: number) => Math.hypot((Math.abs(x) - OEIL.x) / OEIL.l, (y - OEIL.y) / OEIL.h);
  const autourBec = (x: number, y: number) => Math.hypot(x / 0.27, (y - Y_BEC) / 0.2);
  const poilTete: Point = (x, y) => seuil(0.92, 1.22, autourOeil(x, y)) * seuil(0.7, 1.1, autourBec(x, y)) * (0.8 + 0.75 * seuil(0.6, 0.95, Math.abs(x)));
  const ombreTete: Point = (x, y) => (0.62 + 0.38 * seuil(0.95, 1.5, autourOeil(x, y))) * (0.6 + 0.4 * seuil(0.8, 1.6, autourBec(x, y))) * (0.72 + 0.28 * seuil(-0.72, -0.2, y));
  plumer(tete, demiTete(1), 0.085, '#ffffff', poilTete, ombreTete, peau).position.y = dy;
  plumer(tete, demiTete(-1), 0.085, BLEU, (x) => 0.8 + 0.75 * seuil(0.6, 0.95, Math.abs(x)), (_, y) => 0.72 + 0.28 * seuil(-0.72, -0.2, y)).position.y = dy;

  // Huppe : trois mèches qui ploient
  const meche = (a: [number, number], m: [number, number], b: [number, number], e: number, z: number) => {
    const pied = new THREE.Vector3(px(...a)[0], px(...a)[1] - COU, z);
    const courbe = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(),
      new THREE.Vector3(px(...m)[0] - pied.x, px(...m)[1] - COU - pied.y, 0.02),
      new THREE.Vector3(px(...b)[0] - pied.x, px(...b)[1] - COU - pied.y, -0.02),
    );
    const P = new THREE.Vector3();
    const g = nappe(22, 20, (u, v) => {
      courbe.getPoint(u, P);
      const d = courbe.getTangent(u);
      const r = e * Math.sqrt(Math.max(0, 1 - u ** 2.6)) * (0.8 + 0.35 * Math.sin(u * 2.4));
      const t = v * Math.PI * 2;
      return [P.x + d.y * Math.cos(t) * r, P.y - d.x * Math.cos(t) * r, P.z + Math.sin(t) * r * 0.8];
    });
    const o = plumer(tete, coudre(dehors(g), 22, 20), 0.05, JAUNE, () => 1, (_, y) => 0.7 + 0.35 * seuil(0, 0.22, y), null, 0.9);
    o.position.copy(pied);
    return o;
  };
  const huppe = [meche([292, 112], [280, 26], [338, -28], 0.095, 0.03), meche([308, 108], [324, 44], [376, 14], 0.075, 0.06), meche([282, 110], [254, 54], [266, 4], 0.065, 0)];

  /* ---- Regard ---------------------------------------------------------------- */
  // L'œil est une sphère unité, aplatie par son groupe : regard et paupières tournent dedans.
  const cIris = document.createElement('canvas');
  cIris.width = cIris.height = 1024;
  const gi = cIris.getContext('2d')!;
  // Texture polaire : la ligne donne l'angle depuis le centre du regard, de 0 à 90°.
  const deg = (d: number) => (d / 90) * 1024;
  gi.fillStyle = '#fdfcf8';
  gi.fillRect(0, 0, 1024, 1024);
  const blancBord = gi.createLinearGradient(0, deg(50), 0, deg(90));
  blancBord.addColorStop(0, 'rgb(150 175 215 / 0)');
  blancBord.addColorStop(1, 'rgb(120 150 205 / 0.55)');
  gi.fillStyle = blancBord;
  gi.fillRect(0, deg(50), 1024, 1024);
  const fond = gi.createLinearGradient(0, 0, 0, deg(48));
  [[0, '#120804'], [0.68, '#24110a'], [0.86, '#6b3612'], [0.95, '#1c0c07'], [1, '#080405']].forEach(([a, b]) => fond.addColorStop(a as number, b as string));
  gi.fillStyle = fond;
  gi.fillRect(0, 0, 1024, deg(48));
  // Fibres de l'iris, plus claires en bas : c'est là que la lumière ressort.
  for (let i = 0; i < 420; i++) {
    const x = (i / 420) * 1024 + Math.random() * 3;
    const bas = 0.5 + 0.5 * Math.cos((x / 1024) * Math.PI * 2 + Math.PI / 2);
    gi.strokeStyle = `rgb(${190 + 60 * bas} ${100 + 70 * bas} ${40 + 40 * bas} / ${0.08 + 0.85 * bas ** 2 * Math.random()})`;
    gi.lineWidth = 1 + Math.random() * 2.4;
    gi.beginPath();
    gi.moveTo(x, deg(31 + Math.random() * 5));
    gi.lineTo(x + (Math.random() - 0.5) * 9, deg(40 + Math.random() * 5));
    gi.stroke();
  }
  const adouci = gi.createLinearGradient(0, deg(45), 0, deg(51));
  adouci.addColorStop(0, 'rgb(14 8 6 / 0)');
  adouci.addColorStop(0.45, 'rgb(14 8 6 / 1)');
  adouci.addColorStop(1, 'rgb(14 8 6 / 0)');
  gi.fillStyle = adouci;
  gi.fillRect(0, deg(45), 1024, deg(6));
  const tIris = new THREE.CanvasTexture(cIris);
  tIris.colorSpace = THREE.SRGBColorSpace;
  tIris.anisotropy = 8;
  tIris.wrapS = THREE.RepeatWrapping;
  /** Calotte centrée sur +z, avec l'angle en v. */
  const calotte = (rayon: number, max: number) =>
    dehors(
      nappe(40, 64, (u, v) => {
        const a = u * max;
        const t = v * Math.PI * 2;
        return [Math.sin(a) * Math.cos(t) * rayon, Math.sin(a) * Math.sin(t) * rayon, Math.cos(a) * rayon];
      }),
      () => 1,
    );
  const gGlobe = calotte(1, Math.PI / 2);
  {
    const uv = gGlobe.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), 1 - uv.getX(i));
  }
  const gPupille = calotte(1.006, THREE.MathUtils.degToRad(33));
  const cVoile = document.createElement('canvas');
  cVoile.width = 4;
  cVoile.height = 128;
  const gv = cVoile.getContext('2d')!;
  const dv = gv.createLinearGradient(0, 0, 0, 128);
  dv.addColorStop(0, 'rgb(6 14 44 / 0.75)');
  dv.addColorStop(0.24, 'rgb(6 14 44 / 0.4)');
  dv.addColorStop(0.46, 'rgb(6 14 44 / 0)');
  gv.fillStyle = dv;
  gv.fillRect(0, 0, 4, 128);
  const tVoile = new THREE.CanvasTexture(cVoile);
  const mPaupiere = new THREE.MeshStandardMaterial({ color: '#0e43b4', roughness: 0.9, bumpMap: grain, bumpScale: 1.4, side: THREE.DoubleSide });
  const mCil = new THREE.MeshStandardMaterial({ color: '#0a1c4a', roughness: 0.8 });
  const demi = (haut: boolean) => new THREE.SphereGeometry(1.075, 40, 20, 0, Math.PI * 2, haut ? 0 : Math.PI / 2, Math.PI / 2);
  const gCil = new THREE.TorusGeometry(1.078, 0.03, 10, 48, Math.PI);
  gCil.rotateX(Math.PI / 2);
  const yeux = [-1, 1].map((cote) => {
    const g = new THREE.Group();
    g.position.set(cote * OEIL.x, dy + OEIL.y, zTete(OEIL.x, OEIL.y) - 0.1);
    g.rotation.set(-0.02, cote * 0.3, 0);
    g.scale.set(OEIL.l, OEIL.h, OEIL.p);
    tete.add(g);
    const globe = new THREE.Group();
    g.add(globe);
    ajouter(globe, gGlobe, new THREE.MeshPhysicalMaterial({ map: tIris, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.7 }), undefined, undefined, false);
    const pupille = ajouter(globe, gPupille, new THREE.MeshPhysicalMaterial({ color: '#050406', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 }), undefined, undefined, false);
    // Reflets : ils restent face à la lumière quand l'œil tourne.
    const reflet = (x: number, y: number, r: number, o: number) => {
      const m = ajouter(g, new THREE.CircleGeometry(r, 28), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: o, depthWrite: false }), undefined, undefined, false);
      m.position.set(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))).multiplyScalar(1.07);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), m.position.clone().normalize());
      m.renderOrder = 3;
      return m;
    };
    const reflets = [reflet(0.27, 0.36, 0.21, 1), reflet(-0.26, -0.3, 0.1, 0.75), reflet(0.02, 0.2, 0.055, 0.9)];
    const voile = ajouter(g, new THREE.SphereGeometry(1.02, 40, 24), new THREE.MeshBasicMaterial({ map: tVoile, transparent: true, depthWrite: false }), undefined, undefined, false);
    voile.renderOrder = 2;
    const haut = new THREE.Group();
    const bas = new THREE.Group();
    g.add(haut, bas);
    ajouter(haut, demi(true), mPaupiere, undefined, undefined, false);
    ajouter(bas, demi(false), mPaupiere, undefined, undefined, false);
    ajouter(haut, gCil, mCil, undefined, undefined, false);
    return { g, globe, pupille, reflets, haut, bas, cote };
  });

  /* ---- Bec ------------------------------------------------------------------- */
  const teinter = (g: THREE.BufferGeometry, a: string, b: string, t: Point) => {
    const P = g.getAttribute('position');
    const ca = new THREE.Color(a);
    const cb = new THREE.Color(b);
    const k = new THREE.Color();
    const out = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) k.lerpColors(ca, cb, THREE.MathUtils.clamp(t(P.getX(i), P.getY(i), P.getZ(i)), 0, 1)).toArray(out, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(out, 3));
    return g;
  };
  const corne: THREE.MeshPhysicalMaterialParameters = { vertexColors: true, bumpMap: grain, bumpScale: 0.7, clearcoat: 0.45, clearcoatRoughness: 0.35 };
  const mBec = mat('#ffffff', 0.5, corne);
  const bec = new THREE.Group();
  bec.position.set(0, dy + Y_BEC, zTete(0, Y_BEC) - 0.09);
  tete.add(bec);
  const haut = nappe(30, 56, (u, v) => {
    // Coque arrondie, resserrée vers la pointe, commissures relevées.
    const t = v * Math.PI * 2;
    const a = (u * Math.PI) / 2;
    const w = Math.cos(a);
    const cx = Math.cos(t);
    const cy = Math.sin(t);
    return [0.262 * cx * Math.abs(cx) ** 0.12 * w ** 0.8, (cy > 0 ? 0.175 : 0.055) * cy * w - 0.055 * Math.sin(a) ** 2 + 0.035 * Math.abs(cx) ** 3 * w, 0.37 * Math.sin(a)];
  });
  ajouter(bec, teinter(haut, '#e07a00', '#ffc21c', (x, y, z) => 0.25 + z * 1.9 + y * 1.6), mBec);
  for (const k of [-1, 1]) ajouter(bec, boule, mat('#8a3f00', 0.9), [k * 0.066, 0.1, 0.225], [0.013, 0.021, 0.012], false).rotation.z = k * 0.5;
  const machoire = new THREE.Group();
  machoire.position.set(0, -0.02, 0.02);
  bec.add(machoire);
  const bas = nappe(24, 48, (u, v) => {
    const t = Math.PI + v * Math.PI;
    const a = (u * Math.PI) / 2;
    const w = Math.cos(a) ** 0.7;
    return [0.215 * Math.cos(t) * w, 0.17 * Math.sin(t) * w - 0.012, 0.25 * Math.sin(a)];
  });
  ajouter(machoire, teinter(bas, '#d96f00', '#ffb30f', (_, y, z) => 0.2 + z * 2.2 - y * 1.2), mBec);
  ajouter(machoire, boule, mat('#6b1a0c', 0.65), [0, -0.03, 0.01], [0.195, 0.05, 0.215], false);
  const langue = ajouter(machoire, boule, mat('#ff7a66', 0.4, { clearcoat: 0.8, clearcoatRoughness: 0.2 }), [0, -0.005, 0.075], [0.1, 0.035, 0.125], false);

  /* ---- Corps ------------------------------------------------------------------- */
  const corps = new THREE.Group();
  poupee.add(corps);
  const zCorps = (x: number, y: number) => 0.84 * largeurCorps(y) * Math.sqrt(Math.max(0, 1 - (x / largeurCorps(y)) ** 2));
  const profil = new THREE.SplineCurve(CORPS.map(([y, w]) => new THREE.Vector2(w, y))).getPoints(44);
  const tronc = new THREE.LatheGeometry(profil, 72);
  tronc.scale(1, 1, 0.84);
  const POCHES: [number, number, number, number][] = [
    [-0.18, px(0, 556)[1], 0.125, 0.08],
    [0.18, px(0, 556)[1], 0.125, 0.08],
    [0, px(0, 623)[1], 0.132, 0.068],
  ];
  plumer(
    corps,
    tronc,
    0.062,
    BLEU,
    (x, y, z) => seuil(0.24, 0.36, y) * (z < 0 ? 1 : Math.min(...POCHES.map(([a, b, l, h]) => seuil(0.9, 1.15, Math.max(Math.abs(x - a) / l, Math.abs(y - b) / h))))),
    // L'ombre de la tête tombe sur le torse, celle du ventre sur les pattes.
    (_, y) => (0.5 + 0.5 * seuil(1.12, 0.78, y)) * (0.62 + 0.38 * seuil(0.24, 0.5, y)),
  );
  const cPoche = document.createElement('canvas');
  cPoche.width = cPoche.height = 256;
  const gp = cPoche.getContext('2d')!;
  gp.fillStyle = '#2f6be0';
  gp.fillRect(0, 0, 256, 256);
  // Trame de toile et surpiqûre
  for (let i = 0; i < 256; i += 4) {
    gp.fillStyle = 'rgb(255 255 255 / 0.07)';
    gp.fillRect(i, 0, 2, 256);
    gp.fillStyle = 'rgb(0 0 40 / 0.12)';
    gp.fillRect(0, i, 256, 2);
  }
  gp.strokeStyle = '#ffe066';
  gp.lineWidth = 5;
  gp.setLineDash([13, 9]);
  gp.beginPath();
  gp.roundRect(24, 24, 208, 208, [26, 26, 84, 84]);
  gp.stroke();
  const tPoche = new THREE.CanvasTexture(cPoche);
  tPoche.colorSpace = THREE.SRGBColorSpace;
  tPoche.anisotropy = 8;
  const mPoche = mat('#ffffff', 0.85, { map: tPoche, bumpMap: tPoche, bumpScale: 1.2 });
  for (const [x, y, l, h] of POCHES)
    ajouter(
      corps,
      nappe(
        8,
        44,
        (u, v) => {
          const t = v * Math.PI * 2;
          const [cx, cy] = [Math.cos(t), Math.sin(t)];
          // Rectangle arrondi, plus rond en bas
          const n = cy > 0 ? 9 : 2.8;
          const r = (Math.abs(cx) ** n + Math.abs(cy) ** n) ** (-1 / n) * u;
          const X = x + l * cx * r;
          const Y = y + h * cy * r;
          return [X, Y, zCorps(X, Y) + 0.045 * Math.sqrt(Math.max(0, 1 - u ** 7)) - 0.004];
        },
        ([X, Y]) => [0.5 + (X - x) / l / 2, 0.5 + (Y - y) / h / 2],
      ),
      mPoche,
    );

  /* ---- Ailes et pattes ----------------------------------------------------------- */
  const plume = (l: number, w: number, e: number, cote: number) =>
    coudre(
      dehors(
        nappe(22, 24, (u, v) => {
          const t = v * Math.PI * 2;
          const r = w * Math.sin(Math.min(1, u * 1.02) ** 0.72 * Math.PI) ** 0.62;
          return [cote * (l * u - 0.05), Math.cos(t) * r, Math.sin(t) * r * e];
        }),
      ),
      22,
      24,
    );
  const ailes = [-1, 1].map((cote) => {
    const pivot = new THREE.Group();
    pivot.position.set(cote * 0.43, 0.99, 0.02);
    corps.add(pivot);
    // Trois rémiges en éventail sous la couverture
    const remiges = [0, 1, 2].map((i) => {
      const r = plumer(pivot, plume(0.44 - i * 0.05, 0.085, 0.36, cote), 0.035, '#0c3fb0', undefined, (x) => 0.75 + 0.45 * seuil(0.05, 0.4, Math.abs(x)));
      r.position.set(cote * 0.2, -0.02 - i * 0.075, -0.015 - i * 0.02);
      return r;
    });
    plumer(pivot, plume(0.47, 0.18, 0.45, cote), 0.055, BLEU, undefined, (x) => 0.6 + 0.4 * seuil(0, 0.22, Math.abs(x)));
    return { pivot, remiges, cote };
  });
  const mPatte = mat('#ffffff', 0.6, corne);
  for (const k of [-1, 1]) {
    plumer(corps, new THREE.SphereGeometry(0.15, 28, 18), 0.05, BLEU, undefined, () => 0.62).position.set(k * 0.31, 0.27, 0.02);
    const doigt = (x: number, z: number, r: number, l: number, ry: number) => {
      const g = teinter(new THREE.SphereGeometry(1, 28, 20), '#c96500', '#ffbe1a', (_, y, zz) => 0.45 + y * 0.45 + zz * 0.25);
      const o = ajouter(corps, g, mPatte, [k * 0.31 + x, r * 0.92, z], [r, r * 0.92, l]);
      o.rotation.y = ry;
    };
    doigt(0, 0.02, 0.115, 0.15, 0);
    doigt(-0.105, 0.12, 0.072, 0.15, -0.42);
    doigt(0, 0.16, 0.078, 0.165, 0);
    doigt(0.105, 0.12, 0.072, 0.15, 0.42);
  }

  /* ---- Vie --------------------------------------------------------------------- */
  const cou = { x: new Ressort(0, 95, 13), y: new Ressort(0, 95, 13), z: new Ressort(0, 80, 9) };
  const regard = { x: 0, y: 0 };
  const saccade = { x: 0, y: 0, dans: 0.6 };
  const rPlume = new Ressort(0, 150, 7);
  const rTasse = new Ressort(0, 220, 14);
  const aile = new Ressort(0, 90, 11);
  const v = { bec: 0.3, vol: 0, joie: 0, sourire: 0, pupille: 1, paupiere: 0, ebroue: 0, geste: 0 };
  let clin = 1.6;
  let double = false;
  let humeurDans = 3;
  let manie = 0;
  let temps = 0;
  let parlait = false;
  const P = new THREE.Vector3();
  const avant = new THREE.Vector3();
  const ici = new THREE.Vector3();
  const vitesse = new THREE.Vector3();
  const Q = new THREE.Quaternion();
  let premiere = true;
  return {
    racine,
    /** Petit bond de joie. */
    bondir: () => (v.joie = 1),
    /** Appareil lent : une couche de duvet sur deux. */
    alleger: () => toisons.forEach((t) => (t.instanceCount = Math.max(4, Math.ceil(t.instanceCount / 2)))),
    animer(dt: number, h: Humeur) {
      temps += dt;
      /* Regard : les yeux partent d'abord, la tête suit avec un peu d'élan. */
      let gx = 0;
      let gy = 0;
      if (h.regard) {
        racine.worldToLocal(P.copy(h.regard));
        P.y -= Y_TETE;
        const d = Math.max(0.6, P.z);
        gx = THREE.MathUtils.clamp(Math.atan2(P.x, d), -1.1, 1.1);
        gy = THREE.MathUtils.clamp(Math.atan2(P.y, Math.hypot(P.x, d)), -0.8, 0.8);
      }
      saccade.dans -= dt;
      if (saccade.dans < 0) {
        saccade.dans = 0.5 + Math.random() * 1.7;
        saccade.x = (Math.random() - 0.5) * 0.16;
        saccade.y = (Math.random() - 0.5) * 0.12;
      }
      const balaie = h.lit ? Math.sin(temps * 6) * 0.45 : 0;

      /* Petites manies : pencher la tête, s'ébrouer, sautiller. */
      humeurDans -= dt;
      if (humeurDans < 0) {
        const libre = !h.parle && !h.vole && !h.montre && !h.lit;
        const tirage = Math.random();
        manie = libre ? (Math.random() < 0.5 ? -1 : 1) * 0.8 : 0;
        if (libre && tirage < 0.3) v.ebroue = 1;
        else if (libre && tirage < 0.5) v.joie = 0.55;
        humeurDans = 2.6 + Math.random() * 3;
      } else if (humeurDans < 1.3) manie = 0;
      v.ebroue = Math.max(0, v.ebroue - dt * 1.5);
      const secoue = Math.sin(temps * 42) * lisser(v.ebroue) * 0.2;

      const parle = h.parle ? 1 : 0;
      const penche = h.penche + (h.penche ? 0 : manie) + parle * Math.sin(temps * 2.3) * 0.28;
      const tx = cou.x.vers(gx, dt);
      const ty = cou.y.vers(gy, dt);
      const tz = cou.z.vers(penche, dt);
      tete.rotation.set(-ty * 0.42 - parle * 0.05 * Math.sin(temps * 5.2), tx * 0.5 + secoue, tz * 0.2 + secoue * 0.4 + Math.sin(temps * 1.1) * 0.02);
      regard.x = vers(regard.x, THREE.MathUtils.clamp((gx - tx * 0.5) * 1.1 + saccade.x + balaie, -0.62, 0.62), dt, 26);
      regard.y = vers(regard.y, THREE.MathUtils.clamp((gy - ty * 0.42) * 1.1 + saccade.y, -0.42, 0.42), dt, 26);

      /* Paupières : clins, parfois doubles, et yeux qui sourient. */
      clin -= dt;
      if (clin < -0.17) {
        clin = double ? 0.1 : 1.8 + Math.random() * 3.4;
        double = !double && Math.random() < 0.22;
      }
      const ferme = clin < 0 ? Math.sin((-clin / 0.17) * Math.PI) : 0;
      v.joie = Math.max(0, v.joie - dt * 0.95);
      v.sourire = vers(v.sourire, Math.max(lisser(Math.min(1, v.joie * 1.6)), v.ebroue > 0.1 ? 0.9 : 0, h.vole ? 0.35 : 0), dt, 10);
      v.paupiere = vers(v.paupiere, h.lit ? 0.34 : h.penche < -0.5 ? 0.3 : 0.12, dt, 7);
      v.pupille = vers(v.pupille, (h.lit ? 0.84 : h.montre ? 1.12 : parle ? 1.08 : 1) + 0.03 * Math.sin(temps * 0.9), dt, 5);
      for (const o of yeux) {
        o.globe.rotation.set(-regard.y, regard.x - o.cote * 0.14 - o.g.rotation.y * 0.55, 0);
        o.pupille.scale.set(v.pupille, v.pupille, 1);
        o.reflets.forEach((r) => (r.visible = ferme < 0.55));
        // 0 : grand ouvert ; 1 : fermé. La paupière du haut fait l'essentiel du trajet.
        const doute = h.penche < -0.5 && o.cote > 0 ? 0.22 : 0;
        const fh = THREE.MathUtils.lerp(Math.min(0.55, v.paupiere + doute + v.sourire * 0.12 - Math.max(0, regard.y) * 0.18), 1, ferme);
        const fb = THREE.MathUtils.lerp(v.sourire * 0.62, 0.42, ferme);
        o.haut.rotation.x = -1.12 + fh * 1.3;
        o.bas.rotation.x = 1.25 - fb * 1.05;
        o.haut.rotation.z = o.cote * (h.penche < -0.5 ? -0.12 : -0.05);
      }

      /* Bec : syllabes irrégulières, sourire au repos. */
      const syllabe = Math.abs(Math.sin(temps * 10.5) * Math.sin(temps * 3.7 + 1));
      v.bec = vers(v.bec, parle ? 0.2 + 0.55 * syllabe : 0.46 + 0.18 * v.sourire, dt, 26);
      machoire.rotation.x = v.bec;
      langue.rotation.x = -v.bec * 0.4;

      /* Ailes : repos, montrer, voler, accompagner la parole. */
      v.vol = vers(v.vol, h.vole ? 1 : 0, dt, 7);
      v.geste = vers(v.geste, parle && !h.montre ? 1 : 0, dt, 5);
      const versQui = aile.vers(h.montre, dt);
      const bat = Math.sin(temps * 24);
      const joie = lisser(Math.min(1, v.joie * 1.3)) * (1 - v.vol);
      for (const { pivot, remiges, cote } of ailes) {
        const montre = THREE.MathUtils.clamp(cote * versQui, 0, 1.2);
        let a = -0.95 + 0.04 * Math.sin(temps * 1.9 + cote);
        a += v.geste * (0.42 + 0.4 * Math.sin(temps * 4.6 + cote * 0.9));
        a += v.ebroue * 0.5;
        a = THREE.MathUtils.lerp(a, 0.3 + 0.06 * Math.sin(temps * 5), montre);
        a = THREE.MathUtils.lerp(a, 0.05 + bat * 0.85, v.vol);
        a += joie * (1.25 + 0.4 * bat);
        pivot.rotation.set(0, -cote * 0.4 * Math.max(montre, v.geste * 0.6), cote * a);
        const eventail = Math.max(v.vol, montre * 0.8, joie * 0.8, v.geste * 0.4);
        remiges.forEach((r, i) => (r.rotation.z = -cote * i * (0.1 + 0.26 * eventail + 0.05 * v.vol * bat)));
      }

      /* Souffle, bonds écrasés à l'arrivée, balancement. */
      const phase = v.joie * 2.6;
      const saut = v.joie > 0 ? Math.abs(Math.sin(phase * Math.PI)) * Math.min(1, v.joie * 1.4) : 0;
      const tasse = rTasse.vers(saut > 0.04 ? 0.35 : v.joie > 0 ? -1 : 0, dt) * 0.09;
      const souffle = Math.sin(temps * 2.3) * 0.016 * (1 - v.vol);
      poupee.position.y = saut * 0.36;
      poupee.scale.set(1 - tasse * 0.7 - souffle * 0.5, 1 + tasse + souffle, 1 - tasse * 0.7 + souffle * 0.8);
      poupee.rotation.z = Math.sin(temps * 1.15) * 0.018 + tz * 0.035 + secoue * 0.25;
      corps.rotation.set(v.vol * 0.28, secoue * 0.7, 0);

      /* Le duvet prend le vent du mouvement ; la huppe rebondit. */
      racine.getWorldPosition(ici);
      if (premiere) avant.copy(ici);
      premiere = false;
      vitesse.copy(ici).sub(avant).divideScalar(Math.max(dt, 0.001) * Math.max(0.05, racine.scale.x));
      avant.copy(ici);
      vitesse.applyQuaternion(Q.copy(racine.quaternion).invert()).clampLength(0, 6);
      const elan = -cou.y.v * 0.05 - cou.x.v * 0.06;
      vent.value.set(
        vers(vent.value.x, -vitesse.x * 0.22 + elan + secoue * 5 + Math.sin(temps * 1.3) * 0.1, dt, 9),
        vers(vent.value.y, -vitesse.y * 0.22 - (poupee.scale.y - 1) * 4, dt, 9),
        vers(vent.value.z, -vitesse.z * 0.22, dt, 9),
      );
      gonfle.value = vers(gonfle.value, 1 + v.ebroue * 0.75 + v.sourire * 0.12, dt, 9);
      const ploie = rPlume.vers(-cou.x.v * 0.09 - tasse * 2 + secoue * 1.6 - vitesse.x * 0.04, dt);
      huppe.forEach((m, i) => (m.rotation.z = ploie * (1 + i * 0.35) + Math.sin(temps * 1.7 + i) * 0.03 + v.vol * bat * 0.05));
      if (parlait && !h.parle) v.sourire = 0.7;
      parlait = h.parle;
    },
  };
};
export type Oiseau = ReturnType<typeof creerOiseau>;
