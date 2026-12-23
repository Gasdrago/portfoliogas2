/**
 * La maquette : même cotes que le dessin, lumière du ciel cuite dans Blender
 * (scripts/blender/evobim.py), soleil et ombres calculés ici. Rien ne tourne en
 * dehors d'une demande de rendu.
 */
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { H, L, MODULES, USAGES, gens, type Trame, type Usage } from './plan';

const base = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/evobim/`;
const PAPIER = new THREE.Color().setRGB(0.86, 0.855, 0.835);
const BOIS = new THREE.Color().setRGB(0.7, 0.47, 0.27);
const ROUGE = new THREE.Color().setRGB(0.6, 0.04, 0.012);
const SOL = new THREE.Color().setRGB(0.9, 0.892, 0.875);
const EXPOSITION = 0.72;
/** Sens du soleil, comme dans Blender (z vers la personne ici). */
const SOLEIL = new THREE.Vector3(0.7, -0.6, -0.88).normalize();

interface Lots {
  n: number;
  lots: Record<string, [number, number]>;
}

const lireLots = async (nom: string): Promise<Record<string, THREE.BufferGeometry>> => {
  const [e, b] = await Promise.all([
    fetch(`${base}${nom}.json`).then((r) => r.json() as Promise<Lots>),
    fetch(`${base}${nom}.bin`).then((r) => r.arrayBuffer()),
  ]);
  const xyz = new Int16Array(b, 0, e.n * 20);
  const uv16 = new Uint16Array(b, 0, e.n * 20);
  const mats = new Uint8Array(b, e.n * 40);
  const out: Record<string, THREE.BufferGeometry> = {};
  for (const [cle, [debut, nb]] of Object.entries(e.lots)) {
    const pos = new Float32Array(nb * 12);
    const nor = new Float32Array(nb * 12);
    const uv = new Float32Array(nb * 8);
    const fil = new Float32Array(nb * 8);
    const bois = new Float32Array(nb * 4);
    const idx = new Uint32Array(nb * 6);
    const [p, q, r] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let f = 0; f < nb; f++) {
      const o = (debut + f) * 20;
      const pt = (i: number, v: THREE.Vector3) => v.set(xyz[o + i * 5] / 16, xyz[o + i * 5 + 1] / 16, -xyz[o + i * 5 + 2] / 16);
      pt(0, p);
      const lu = pt(1, q).sub(p).length();
      const lv = pt(3, r).sub(p).length();
      const n = q.cross(r).normalize();
      for (let i = 0; i < 4; i++) {
        const k = f * 4 + i;
        pt(i, p).toArray(pos, k * 3);
        n.toArray(nor, k * 3);
        uv[k * 2] = uv16[o + i * 5 + 3] / 65535;
        uv[k * 2 + 1] = uv16[o + i * 5 + 4] / 65535;
        // Le fil du bois suit le plus grand côté de la face.
        const a = i === 1 || i === 2 ? lu : 0;
        const c = i > 1 ? lv : 0;
        fil[k * 2] = (lu > lv ? a : c) / 640 + f * 0.137;
        fil[k * 2 + 1] = (lu > lv ? c : a) / 90 + f * 0.071;
        bois[k] = mats[debut + f] === 1 ? 1 : 0;
      }
      idx.set([0, 1, 2, 0, 2, 3].map((i) => f * 4 + i), f * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('fil', new THREE.BufferAttribute(fil, 2));
    g.setAttribute('bois', new THREE.BufferAttribute(bois, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    out[cle] = g;
  }
  return out;
};

const lumiere = async (nom: string): Promise<THREE.Texture> => {
  const im = await new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY' }).loadAsync(`${base}${nom}.webp`);
  const t = new THREE.Texture(im);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
};

/** Fil de bois, dessiné une fois. */
const grain = (): THREE.Texture => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e6e6e6';
  g.fillRect(0, 0, 512, 256);
  let s = 7;
  const al = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 420; i++) {
    const y = al() * 256;
    const v = al() < 0.6 ? 255 : 150;
    g.strokeStyle = `rgba(${v},${v},${v},${0.08 + al() * 0.2})`;
    g.lineWidth = 0.5 + al() * 2.2;
    const x = al() * 512;
    const l = 120 + al() * 380;
    const dy = (al() - 0.5) * 5;
    for (const d of [0, -512]) {
      g.beginPath();
      g.moveTo(x + d, y);
      g.quadraticCurveTo(x + d + l / 2, y + dy, x + d + l, y);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
};

/** Carton et bois : couleur, lumière cuite, soleil. Le rouge ne teinte que le carton. */
const matiere = (carte: THREE.Texture, fibre: THREE.Texture): THREE.MeshLambertMaterial => {
  const m = new THREE.MeshLambertMaterial({ lightMap: carte, lightMapIntensity: Math.PI });
  m.color.copy(PAPIER);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.fibre = { value: fibre };
    sh.uniforms.teinteBois = { value: BOIS };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 fil; attribute float bois; varying vec2 vFil; varying float vBois;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFil = fil; vBois = bois;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D fibre; uniform vec3 teinteBois; varying vec2 vFil; varying float vBois;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vBois > .5) diffuseColor.rgb = teinteBois * (.35 + .72 * texture2D(fibre, vFil).r);');
  };
  carte.channel = 0;
  return m;
};

const silhouette = (d: string): THREE.BufferGeometry => {
  const formes = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap((p) => p.toShapes());
  return new THREE.ExtrudeGeometry(formes, { depth: 1.6, bevelEnabled: false, curveSegments: 6 });
};

export interface Module {
  groupe: THREE.Group;
  corps: THREE.Mesh;
  facade: THREE.Mesh;
  gens: THREE.Mesh;
}

export interface Pose {
  /** Angle autour du bâtiment et hauteur du regard, en degrés. */
  tour: number;
  haut: number;
  /** Ouverture verticale, en degrés : presque nulle, on retrouve le dessin. */
  ouverture: number;
  /** Agrandissement par rapport au dessin, et décalage à l'écran en part de largeur et de hauteur. */
  zoom: number;
  dx: number;
  dy: number;
}

/** Rend la main entre deux étapes : le défilement reste fluide pendant la préparation. */
const souffle = () => new Promise<void>((suite) => requestAnimationFrame(() => setTimeout(suite)));

export const creerMaquette = async (canvas: HTMLCanvasElement, trame: Trame) => {
  const cle = `${trame.nx}x${trame.nz}`;
  const [lots, osLots, tMod, tOs, tSol] = await Promise.all([
    lireLots('modules'), lireLots(`ossature-${cle}`), lumiere('modules'), lumiere(`ossature-${cle}`), lumiere(`sol-${cle}`),
  ]);
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  rendu.resetState();
  await souffle();
  rendu.toneMapping = THREE.NeutralToneMapping;
  rendu.toneMappingExposure = EXPOSITION;
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = THREE.PCFShadowMap;
  rendu.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(10, 1, 100, 60000);
  const w = trame.nx * L;
  const h = trame.nz * H;

  const soleil = new THREE.DirectionalLight(new THREE.Color().setRGB(1, 0.945, 0.87), 5);
  const centre = new THREE.Vector3(w / 2 + 60, h / 2, -80);
  soleil.position.copy(centre).addScaledVector(SOLEIL, -2200);
  soleil.target.position.copy(centre);
  soleil.castShadow = true;
  const portee = Math.hypot(w + 700, h + 300) / 2 + 60;
  Object.assign(soleil.shadow.camera, { left: -portee, right: portee, top: portee, bottom: -portee, near: 600, far: 4200 });
  const taille = Math.min(4096, rendu.capabilities.maxTextureSize);
  soleil.shadow.mapSize.set(taille, taille);
  soleil.shadow.radius = 2.2;
  soleil.shadow.bias = -0.0002;
  soleil.shadow.normalBias = 1.1;
  scene.add(soleil, soleil.target);

  const fibre = grain();
  const ajouter = (geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = scene) => {
    const o = new THREE.Mesh(geo, m);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  ajouter(osLots.ossature, matiere(tOs, fibre));

  // Le sol : une grande feuille, fondue dans l'arrière-plan de la même couleur.
  const solG = new THREE.PlaneGeometry(w + 2000, 2200).rotateX(-Math.PI / 2).translate((w + 200) / 2, -10, 0);
  const matSol = new THREE.MeshLambertMaterial({ color: SOL, lightMap: tSol, lightMapIntensity: Math.PI });
  ajouter(solG, matSol).castShadow = false;
  const loin = new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2).translate(0, -11, 0);
  loin.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(8).fill(0.004), 2));
  ajouter(loin, matSol).castShadow = false;
  // Même calcul que la carte graphique : le fond ne montre aucun horizon.
  const teinteFond = (ciel: THREE.Color) => {
    const c = new THREE.Color(...(['r', 'g', 'b'] as const).map((k) => (SOL[k] * (ciel[k] + (soleil.color[k] * 5 * -SOLEIL.y) / Math.PI)) * EXPOSITION) as [number, number, number]);
    const x = Math.min(c.r, c.g, c.b);
    const dec = x < 0.08 ? x - 6.25 * x * x : 0.04;
    c.r -= dec; c.g -= dec; c.b -= dec;
    const pic = Math.max(c.r, c.g, c.b);
    const debut = 0.8 - 0.04;
    if (pic < debut) return c;
    const dd = 1 - debut;
    const np = 1 - (dd * dd) / (pic + dd - debut);
    c.multiplyScalar(np / pic);
    const g = 1 - 1 / (0.15 * (pic - np) + 1);
    return c.lerp(new THREE.Color(np, np, np), g);
  };
  {
    const c = document.createElement('canvas');
    c.width = c.height = 4;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(tSol.image as ImageBitmap, 0, 0, 4, 4, 0, 0, 4, 4);
    const [r, v, b] = g.getImageData(1, 1, 1, 1).data;
    scene.background = teinteFond(new THREE.Color().setRGB(r / 255, v / 255, b / 255, THREE.SRGBColorSpace));
  }

  const matSil = new THREE.MeshBasicMaterial({ color: 0x0b0b0b, toneMapped: false, side: THREE.DoubleSide });
  const matNoir = new THREE.MeshBasicMaterial({ color: 0x0b0b0b, toneMapped: false });
  const parUsage = {} as Record<Usage, THREE.BufferGeometry>;
  for (const u of USAGES) {
    await souffle();
    parUsage[u] = silhouette(MODULES[u].filter((t) => !t.e).map((t) => t.d).join(''));
  }
  const PROF: Record<Usage, number> = { bureau: 62, logement: 60, etudiant: 146, atelier: 84, public: 80 };

  const papier = matiere(tMod, fibre);
  /** Seuls les modules qui arrivent changent de couleur ; les autres partagent la même matière. */
  const creerModule = (teinte = false): Module => {
    const groupe = new THREE.Group();
    scene.add(groupe);
    const m = teinte ? matiere(tMod, fibre) : papier;
    const g = new THREE.Mesh(parUsage.bureau, matSil);
    g.scale.y = -1;
    g.castShadow = true;
    groupe.add(g);
    return { groupe, corps: ajouter(lots['m-bureau'], m, groupe), facade: ajouter(lots['f-bureau'], m, groupe), gens: g };
  };
  const etats = new WeakMap<Module, string>();
  let ombres = true;
  /** Place un module : case, sortie vers l'avant et hauteur de levage (en unités), rougeur. */
  const placer = (m: Module, u: Usage, i: number, sortie: number, rouge: number, monte = 0) => {
    const e = [u, i, sortie.toFixed(2), monte.toFixed(1)].join();
    if (etats.get(m) !== e) {
      etats.set(m, e);
      ombres = true;
      m.corps.geometry = lots[`m-${u}`];
      m.facade.geometry = lots[`f-${u}`];
      m.gens.geometry = parUsage[u];
      m.gens.position.set(0, 5, -PROF[u]);
      m.groupe.position.set((i % trame.nx) * L, Math.floor(i / trame.nx) * H + monte, sortie);
    }
    if (m.corps.material !== papier) (m.corps.material as THREE.MeshLambertMaterial).color.lerpColors(PAPIER, ROUGE, rouge);
  };

  /** Façade d'un module : 0, absente ; 1, en place. Elle descend devant les poteaux puis se plaque. */
  const fermer = (m: Module, t: number) => {
    const y = (1 - Math.min(1, t / 0.86)) ** 2 * (h + 420);
    const z = 16 * (1 - Math.max(0, (t - 0.86) / 0.14));
    if (m.facade.position.y !== y || m.facade.position.z !== z || m.facade.visible !== t > 0) ombres = true;
    m.facade.visible = t > 0;
    m.facade.position.set(0, y, z);
  };

  const dehors = [
    { x: -96, z: -120, d: gens(0, 0, 'marche', 1) },
    { x: w * 0.42, z: 96, d: gens(0, 0, 'debout', 1) },
    { x: w + 268, z: 60, d: gens(0, 0, 'marche', 1, -1) },
  ];
  for (const p of dehors) {
    const o = new THREE.Mesh(silhouette(p.d), matSil);
    o.scale.y = -1;
    o.castShadow = true;
    o.position.set(p.x, 0, p.z);
    scene.add(o);
  }

  /** Le soleil noir de la couverture, un disque derrière le bâtiment. */
  const astre = new THREE.Mesh(new THREE.CircleGeometry(1, 160), matNoir);
  astre.visible = false;
  scene.add(astre);

  let dims = { w: 1, h: 1 };
  const vise = new THREE.Vector3();
  const cadrer = (cadre: { w: number; h: number; vue: { k: number; x: number; y: number } }, p: Pose) => {
    if (dims.w !== cadre.w || dims.h !== cadre.h) {
      dims = { w: cadre.w, h: cadre.h };
      rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      rendu.setSize(cadre.w, cadre.h, false);
    }
    const { k, x, y } = cadre.vue;
    camera.fov = p.ouverture;
    camera.aspect = cadre.w / cadre.h;
    // On tourne autour du milieu du plan de coupe ; à plat, un pixel du dessin reste un pixel.
    const [px, py] = [w / 2 + 60, h / 2];
    const demi = cadre.h / 2 / (k * p.zoom);
    const dist = demi / Math.tan(THREE.MathUtils.degToRad(p.ouverture / 2));
    const [a, b] = [THREE.MathUtils.degToRad(p.tour), THREE.MathUtils.degToRad(p.haut)];
    const pivot = -135 * Math.min(1, Math.abs(p.tour) / 12);
    vise.set(px, py, pivot);
    camera.position.set(px + Math.sin(a) * Math.cos(b) * dist, py + Math.sin(b) * dist, pivot + Math.cos(a) * Math.cos(b) * dist);
    camera.lookAt(vise);
    camera.near = Math.max(50, dist - 3000);
    camera.far = dist + 30000;
    const ex = x + px * k - cadre.w / 2 + p.dx * cadre.w;
    const ey = y - py * k - cadre.h / 2 + p.dy * cadre.h;
    camera.setViewOffset(cadre.w, cadre.h, -ex, -ey, cadre.w, cadre.h);
    camera.updateProjectionMatrix();
  };

  return {
    creerModule,
    placer,
    fermer,
    cadrer,
    astre,
    trame,
    rendre: () => {
      if (ombres) rendu.shadowMap.needsUpdate = true;
      ombres = false;
      rendu.render(scene, camera);
    },
    /** Compile et envoie tout à la carte graphique avant que la scène n'entre à l'écran. */
    chauffer: async () => {
      for (const t of [tMod, tOs, tSol, fibre]) {
        await souffle();
        rendu.initTexture(t);
      }
      await rendu.compileAsync(scene, camera);
      await souffle();
    },
    /** Libère la carte graphique : la même toile sert à l'autre trame. */
    detruire: () => {
      [tMod, tOs, tSol].forEach((t) => t.dispose());
      scene.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
      soleil.shadow.dispose();
      rendu.renderLists.dispose();
      rendu.dispose();
    },
  };
};
export type Maquette = Awaited<ReturnType<typeof creerMaquette>>;
