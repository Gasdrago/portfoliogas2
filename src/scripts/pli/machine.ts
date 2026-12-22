import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LETTRES, VOIES, type Voie } from './tri';

/**
 * Le centre de tri. Les lettres tombent en vrac (simulation enregistrée, voir
 * scripts/pli/chute.py), puis le défilement les fait passer une à une devant le
 * lecteur et tomber dans l'une des trois voies.
 */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const doux = (v: number, a: number, b: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const L = 1.1;
const H = 0.58;
const E = 0.022;
const TAS = new THREE.Vector3(-6.4, 0, 0.35);
const RAIL = { debut: -3.7, y: 1.62, z: 0.06 };
const LECTEUR = -1.5;
const SORTIES = [1.7, 4.1, 6.5];
// Défilement : première lettre, dernière lettre, et vitesse le long du rail.
const PREMIERE = 1.45;
const DERNIERE = 5.35;
const LEVEE = 0.12;
const BLEU = '#0c2f8f';

interface Vue {
  cible: THREE.Vector3;
  oeil: THREE.Vector3;
}
const vue = (c: [number, number, number], o: [number, number, number]): Vue => ({
  cible: new THREE.Vector3(...c),
  oeil: new THREE.Vector3(...o),
});
/** Une vue par étape : accueil, fourmilière, lecteur, trois voies, démonstration. */
const VUES: Vue[] = [
  vue([-6.4, 0.5, 0.3], [0.5, 4.1, 7.4]),
  vue([-6.4, 0.3, 0.3], [-0.9, 3.6, 4.9]),
  vue([LECTEUR, 2.15, 0], [-2.0, 0.8, 8]),
  vue([SORTIES[0], 1.25, 0.5], [-1.1, 1.7, 5.6]),
  vue([SORTIES[1], 1.25, 0.5], [-1.1, 1.7, 5.6]),
  vue([SORTIES[2], 1.25, 0.5], [-1.1, 1.7, 5.6]),
  vue([2.75, 1.25, 0.3], [10.6, 6, 12.8]),
];

/* ---- Dessin des enveloppes ------------------------------------------------ */
const POLICE = "'Archivo Variable', 'Instrument Sans Variable', sans-serif";

const enveloppe = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, texte: string[], teinte: string) => {
  const u = w / 1100;
  g.save();
  g.translate(x, y);
  g.fillStyle = teinte;
  g.fillRect(0, 0, w, h);
  // Fenêtre et demande
  g.fillStyle = '#ffffff';
  g.strokeStyle = 'rgb(12 47 143 / 0.28)';
  g.lineWidth = 3 * u;
  g.beginPath();
  g.roundRect(70 * u, 205 * u, 700 * u, 230 * u, 18 * u);
  g.fill();
  g.stroke();
  g.fillStyle = '#10131c';
  let corps = 74;
  const police = () => (g.font = `700 ${corps * u}px ${POLICE}`);
  police();
  while (corps > 34 && Math.max(...texte.map((t) => g.measureText(t).width)) > 640 * u) {
    corps -= 3;
    police();
  }
  g.textBaseline = 'middle';
  texte.forEach((t, i) => g.fillText(t, 100 * u, (320 + (i - (texte.length - 1) / 2) * corps * 1.18) * u));
  // Timbre
  g.save();
  g.translate(905 * u, 60 * u);
  g.fillStyle = BLEU;
  g.fillRect(0, 0, 130 * u, 160 * u);
  g.fillStyle = '#ffcc00';
  g.fillRect(12 * u, 12 * u, 106 * u, 136 * u);
  g.fillStyle = BLEU;
  g.font = `800 ${50 * u}px ${POLICE}`;
  g.textAlign = 'center';
  g.fillText('Pli', 65 * u, 84 * u);
  g.restore();
  // Cachet et flamme
  g.strokeStyle = 'rgb(16 19 28 / 0.62)';
  g.lineWidth = 5 * u;
  for (const r of [66, 46]) {
    g.beginPath();
    g.arc(800 * u, 118 * u, r * u, 0, 7);
    g.stroke();
  }
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    for (let k = 0; k <= 40; k++) g.lineTo((868 + k * 5) * u, (84 + i * 24 + Math.sin(k * 0.55) * 7) * u);
    g.stroke();
  }
  // Expéditeur
  g.fillStyle = 'rgb(16 19 28 / 0.35)';
  [230, 170, 200].forEach((l, i) => g.fillRect(70 * u, (62 + i * 30) * u, l * u, 10 * u));
  g.restore();
};

const dos = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#f3eee1';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgb(70 50 10 / 0.3)';
  g.lineWidth = w / 260;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(w / 2, h * 0.62);
  g.lineTo(w, 0);
  g.moveTo(0, h);
  g.lineTo(w * 0.4, h * 0.5);
  g.moveTo(w, h);
  g.lineTo(w * 0.6, h * 0.5);
  g.stroke();
  g.restore();
};

export interface Machine {
  regler(s: number): void;
  envoyer(texte: string, voie: Voie): Promise<void>;
  activer(actif: boolean): void;
}

export async function creerMachine(canvas: HTMLCanvasElement, base: string, oiseau: string): Promise<Machine> {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const [bin] = await Promise.all([
    fetch(`${base}chute.bin`).then((r) => {
      if (!r.ok) throw new Error('chute.bin');
      return r.arrayBuffer();
    }),
    document.fonts.load(`700 40px ${POLICE}`).catch(() => undefined),
  ]);
  const donnees = new Int16Array(bin);
  const N = donnees[0];
  const IMAGES = donnees[1];

  const petit = window.innerWidth < 900;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 60);
  const soleil = new THREE.DirectionalLight('#fff4d8', 2.5);
  soleil.castShadow = true;
  soleil.shadow.mapSize.setScalar(petit ? 1024 : 2048);
  soleil.shadow.radius = 4;
  soleil.shadow.bias = -0.0006;
  soleil.shadow.normalBias = 0.02;
  scene.add(soleil, soleil.target);

  const mat = (color: string, roughness = 0.55, plus: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, ...plus });
  const bleu = mat(BLEU, 0.42);
  const nuit = mat('#071d5c', 0.5);
  const blanc = mat('#fbfaf5', 0.5);
  const acier = mat('#c9ced9', 0.28, { metalness: 0.75 });
  const poser = (m: THREE.Mesh, x: number, y: number, z: number, ombre = true) => {
    m.position.set(x, y, z);
    m.castShadow = ombre;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const bloc = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = 0.05) =>
    poser(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m), x, y, z);

  const sol = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.ShadowMaterial({ color: '#9a4a00', opacity: 0.42 }));
  sol.rotation.x = -Math.PI / 2;
  sol.receiveShadow = true;
  scene.add(sol);

  /* ---- La machine ---------------------------------------------------------- */
  const X0 = RAIL.debut - 0.5;
  const X1 = SORTIES[2] + 1.15;
  const milieu = (X0 + X1) / 2;
  const long = X1 - X0;
  bloc(long, 1.02, 0.9, bleu, milieu, 0.63, -0.2, 0.1);
  bloc(long - 0.3, 0.14, 0.7, nuit, milieu, 0.07, -0.2, 0.03);
  bloc(long, 0.92, 0.12, bleu, milieu, 1.62, -0.24, 0.05);
  bloc(long, 0.07, 0.16, blanc, milieu, 2.1, -0.24, 0.03);
  // Tapis à rouleaux
  const rouleaux: THREE.Mesh[] = [];
  const gRouleau = new THREE.CylinderGeometry(0.075, 0.075, 0.34, 20);
  gRouleau.rotateX(Math.PI / 2);
  for (let x = X0 + 0.2; x < X1 - 0.1; x += 0.245) rouleaux.push(poser(new THREE.Mesh(gRouleau, acier), x, 1.22, 0.06));
  // Rebord avant, ouvert à chaque sortie
  let de = X0;
  for (const x of [...SORTIES, Infinity]) {
    const a = Math.min(X1, x - 0.68);
    if (a > de) bloc(a - de, 0.2, 0.07, blanc, (a + de) / 2, 1.24, 0.27, 0.03);
    de = x + 0.68;
  }

  const etiquette = (texte: string, fond: string, encre: string, w: number, h: number, corps: number) => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = Math.round((640 * h) / w);
    const g = c.getContext('2d')!;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const ecrire = (s: string, f = fond, e = encre) => {
      g.fillStyle = f;
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = e;
      let k = corps;
      do g.font = `800 ${k}px ${POLICE}`;
      while (g.measureText(s).width > c.width - 60 && (k -= 4) > 20);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(s, c.width / 2, c.height * 0.53);
      t.needsUpdate = true;
    };
    ecrire(texte);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
    return { m, ecrire };
  };

  const BAC = { y: 0.52, z0: 0.62, z1: 2.02 };
  SORTIES.forEach((x, i) => {
    const v = VOIES[i];
    const couleur = mat(v.couleur, 0.45);
    // Panneau de la voie
    bloc(1.5, 0.52, 0.08, couleur, x, 2.52, -0.24, 0.05);
    bloc(0.06, 0.4, 0.06, acier, x - 0.5, 2.2, -0.26, 0.02);
    bloc(0.06, 0.4, 0.06, acier, x + 0.5, 2.2, -0.26, 0.02);
    const e = etiquette(v.nom, v.couleur, '#ffffff', 1.36, 0.4, 118);
    e.m.position.set(x, 2.52, -0.193);
    scene.add(e.m);
    // Glissière
    const g = bloc(1.24, 0.03, 0.62, acier, x, 1.05, 0.5, 0.01);
    g.rotation.x = 0.62;
    // Bac et son socle
    const zc = (BAC.z0 + BAC.z1) / 2;
    const p = BAC.z1 - BAC.z0;
    bloc(1.5, 0.44, p + 0.1, nuit, x, 0.24, zc, 0.06);
    bloc(1.42, 0.05, p, blanc, x, BAC.y - 0.03, zc, 0.02);
    bloc(1.42, 0.34, 0.05, blanc, x, BAC.y + 0.13, BAC.z1, 0.02);
    bloc(1.42, 0.5, 0.05, blanc, x, BAC.y + 0.2, BAC.z0, 0.02);
    bloc(0.05, 0.42, p, blanc, x - 0.7, BAC.y + 0.16, zc, 0.02);
    bloc(0.05, 0.42, p, blanc, x + 0.7, BAC.y + 0.16, zc, 0.02);
    bloc(1.0, 0.13, 0.02, couleur, x, BAC.y + 0.13, BAC.z1 + 0.03, 0.01);
  });

  // Lecteur : un portique, son trait de lecture et son écran
  bloc(0.2, 1.25, 0.5, blanc, LECTEUR - 0.78, 1.72, 0.12, 0.08);
  bloc(0.2, 1.25, 0.5, blanc, LECTEUR + 0.78, 1.72, 0.12, 0.08);
  bloc(1.76, 0.62, 0.56, blanc, LECTEUR, 2.5, 0.1, 0.1);
  const rayon = new THREE.Mesh(new THREE.PlaneGeometry(0.022, 0.86), new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, opacity: 0.95 }));
  rayon.position.set(LECTEUR, 1.66, 0.2);
  scene.add(rayon);
  const ecran = etiquette('Lecture', '#071d5c', '#ffcc00', 1.44, 0.4, 116);
  ecran.m.position.set(LECTEUR, 2.5, 0.386);
  scene.add(ecran.m);
  const tOiseau = await new THREE.TextureLoader().loadAsync(oiseau);
  tOiseau.colorSpace = THREE.SRGBColorSpace;
  const perche = new THREE.Mesh(new THREE.PlaneGeometry(0.72, (0.72 * 776) / 596), new THREE.MeshBasicMaterial({ map: tOiseau, transparent: true, alphaTest: 0.35 }));
  perche.position.set(LECTEUR + 0.42, 2.8 + 0.465, 0.12);
  scene.add(perche);

  /* ---- Les lettres --------------------------------------------------------- */
  const COL = 4;
  const LIG = 3;
  const cw = petit ? 512 : 1024;
  const ch = Math.round((cw * H) / L);
  const planche = document.createElement('canvas');
  planche.width = cw * COL;
  planche.height = ch * LIG;
  const g2 = planche.getContext('2d')!;
  const teintes = ['#fffefa', '#fffefa', '#f0dfba', '#fffefa', '#e9f0ff'];
  LETTRES.forEach((l, i) => enveloppe(g2, (i % COL) * cw, Math.floor(i / COL) * ch, cw, ch, l.texte, teintes[i % 5]));
  for (let i = LETTRES.length; i < COL * LIG; i++) dos(g2, (i % COL) * cw, Math.floor(i / COL) * ch, cw, ch);
  const tex = new THREE.CanvasTexture(planche);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const geometrieLettre = () => {
    const g = new THREE.BoxGeometry(L, E, H);
    const face = new Float32Array(24);
    // Ordre des faces de BoxGeometry : +x, -x, +y, -y, +z, -z.
    for (let i = 0; i < 24; i++) face[i] = i >= 8 && i < 12 ? 1 : i >= 12 && i < 16 ? 2 : 0;
    g.setAttribute('aFace', new THREE.BufferAttribute(face, 1));
    return g;
  };
  /** Le code-barres est imprimé par le lecteur : il n'existe qu'une fois la lettre passée. */
  const materiauLettre = (map: THREE.Texture, instance: boolean) => {
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.72 });
    const u = { uCouleur: { value: new THREE.Color(VOIES[0].couleur) } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\nattribute float aFace; varying float vFace, vMondeX, vGraine; varying vec2 vPlat; ${instance ? 'attribute vec4 aLettre; varying vec3 vVoie;' : ''}`)
        .replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>
          vFace = aFace; vPlat = uv;
          ${
            instance
              ? `float cel = aFace > 1.5 ? ${LETTRES.length}.0 : aLettre.x;
          vMapUv = vec2((mod(cel, ${COL}.0) + uv.x) / ${COL}.0, 1.0 - (floor(cel / ${COL}.0) + 1.0 - uv.y) / ${LIG}.0);
          vVoie = aLettre.yzw; vGraine = aLettre.x;
          vMondeX = (modelMatrix * instanceMatrix * vec4(position, 1.0)).x;`
              : `vGraine = 5.0; vMondeX = (modelMatrix * vec4(position, 1.0)).x;`
          }`,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying float vFace, vMondeX, vGraine; varying vec2 vPlat; ${instance ? 'varying vec3 vVoie;' : 'uniform vec3 uCouleur;'}`)
        .replace(
          '#include <map_fragment>',
          `if (vFace > 0.5) {
            #include <map_fragment>
          } else diffuseColor.rgb = vec3(0.9, 0.87, 0.78);
          if (vFace > 0.5 && vFace < 1.5 && vMondeX > ${LECTEUR.toFixed(2)} && vPlat.y > 0.06 && vPlat.y < 0.17 && vPlat.x > 0.42 && vPlat.x < 0.95) {
            float b = floor((vPlat.x - 0.42) * 62.0);
            float dans = step(fract((vPlat.x - 0.42) * 62.0), 0.52);
            float la = step(0.38, fract(sin(b * 12.9898 + vGraine * 78.233) * 43758.5453));
            diffuseColor.rgb = mix(diffuseColor.rgb, ${instance ? 'vVoie' : 'uCouleur'}, dans * la);
          }`,
        );
    };
    return { m, u };
  };

  const gInst = geometrieLettre();
  const infos = new Float32Array(N * 4);
  const fin = (IMAGES - 1) * N * 7 + 2;
  // On prend les lettres du dessus en premier.
  const ordre = Array.from({ length: N }, (_, i) => i).sort((a, b) => donnees[fin + b * 7 + 1] - donnees[fin + a * 7 + 1]);
  const motif: Voie[] = [1, 0, 2, 1, 0, 1, 2, 0];
  const suite = [0, 0, 0];
  const lettres = ordre.map((i, rang) => {
    const voie = motif[rang % motif.length];
    const n = suite[voie]++;
    const modele = voie * 3 + (n % 3);
    const c = new THREE.Color(VOIES[voie].couleur);
    infos.set([modele, c.r, c.g, c.b], i * 4);
    return { i, rang, voie, n, depart: PREMIERE + (rang / (N - 1)) * (DERNIERE - PREMIERE) };
  });
  gInst.setAttribute('aLettre', new THREE.InstancedBufferAttribute(infos, 4));
  const { m: mInst } = materiauLettre(tex, true);
  const masse = new THREE.InstancedMesh(gInst, mInst, N);
  masse.castShadow = true;
  masse.receiveShadow = true;
  masse.frustumCulled = false;
  scene.add(masse);

  const VITESSE = (1.28 * (N - 1)) / (DERNIERE - PREMIERE); // un écart constant entre deux lettres
  const DEBOUT = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  const RANGE = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.16, 0, 0));
  const place = (voie: Voie, n: number, sortie: THREE.Vector3) => sortie.set(SORTIES[voie] + Math.sin(n * 7.3) * 0.05, BAC.y + H / 2 + 0.02, BAC.z0 + 0.12 + n * 0.029);

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const q0 = new THREE.Quaternion();
  const q1 = new THREE.Quaternion();
  const M = new THREE.Matrix4();
  const UN = new THREE.Vector3(1, 1, 1);
  const lire = (i: number, image: number) => {
    const a = Math.min(IMAGES - 1, Math.floor(image));
    const b = Math.min(IMAGES - 1, a + 1);
    const k = image - a;
    const ka = 2 + (a * N + i) * 7;
    const kb = 2 + (b * N + i) * 7;
    p0.fromArray(donnees as unknown as number[], ka).lerp(p1.fromArray(donnees as unknown as number[], kb), k).multiplyScalar(0.001).add(TAS);
    q0.fromArray(donnees as unknown as number[], ka + 3);
    q1.fromArray(donnees as unknown as number[], kb + 3);
    q0.normalize().slerp(q1.normalize(), k);
  };
  /** Trajet commun : tas → rail → lecteur → bac. d est la distance parcourue sur le rail. */
  const surRail = (d: number, voie: Voie, n: number) => {
    const course = SORTIES[voie] - RAIL.debut;
    if (d <= course) {
      p0.set(RAIL.debut + d, RAIL.y, RAIL.z);
      q0.copy(DEBOUT);
      return;
    }
    const t = clamp((d - course) / 1.5);
    place(voie, n, p1);
    const dz = 1 - (1 - t) ** 2;
    p0.set(THREE.MathUtils.lerp(SORTIES[voie], p1.x, t), THREE.MathUtils.lerp(RAIL.y, p1.y, t * t) + Math.sin(t * Math.PI) * 0.12, THREE.MathUtils.lerp(RAIL.z, p1.z, dz));
    q0.copy(DEBOUT).slerp(RANGE, t);
  };

  /* ---- Démonstration ------------------------------------------------------- */
  interface Envoi {
    mesh: THREE.Mesh;
    voie: Voie;
    n: number;
    t0: number;
    fini: () => void;
    lu: boolean;
    rendu: boolean;
  }
  const envois: Envoi[] = [];
  let numero = 0;

  /* ---- Boucle -------------------------------------------------------------- */
  let sCible = 0;
  let s = 0;
  let chute = 0;
  let horloge = 0;
  let largeur = 1;
  let hauteur = 1;
  let affiche = '';
  const cible = VUES[0].cible.clone();
  const oeil = VUES[0].oeil.clone();

  const taille = () => {
    largeur = canvas.clientWidth || 1;
    hauteur = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, petit ? 2 : 1.75));
    renderer.setSize(largeur, hauteur, false);
  };
  new ResizeObserver(taille).observe(canvas);
  taille();

  const cadrer = () => {
    const i = Math.min(VUES.length - 2, Math.floor(s));
    const k = doux(s - i, 0.12, 0.88);
    cible.lerpVectors(VUES[i].cible, VUES[i + 1].cible, k);
    oeil.lerpVectors(VUES[i].oeil, VUES[i + 1].oeil, k);
    const aspect = largeur / hauteur;
    const portrait = aspect < 0.95;
    // Le texte occupe la gauche, ou le bas en portrait : on élargit et on décale la vue.
    const tot = s > 5 ? doux(s, 5.2, 6) : 0;
    const recul = portrait ? THREE.MathUtils.clamp(0.86 / aspect, 1, 2) * (1 + 0.14 * tot) : Math.max(1, (1.5 + 0.32 * tot) / aspect);
    camera.position.copy(cible).addScaledVector(oeil, recul);
    camera.lookAt(cible);
    camera.aspect = aspect;
    if (portrait) camera.setViewOffset(largeur, hauteur, 0, hauteur * THREE.MathUtils.lerp(-0.14, 0.2 + 0.07 * tot, doux(s, 0, 1)), largeur, hauteur);
    else camera.setViewOffset(largeur, hauteur, -largeur * (0.19 + tot * (0.2 * clamp(1.6 - aspect) - 0.01)), s < 1 ? -hauteur * 0.08 * (1 - s) : 0, largeur, hauteur);
    camera.updateProjectionMatrix();
    soleil.target.position.copy(cible);
    soleil.position.copy(cible).add(p1.set(-4.5, 8, 5));
    const r = THREE.MathUtils.lerp(4.6, 9, tot);
    const o = soleil.shadow.camera;
    if (o.right !== r) {
      o.left = o.bottom = -r;
      o.right = o.top = r;
      o.near = 1;
      o.far = 24;
      o.updateProjectionMatrix();
    }
  };

  const placer = () => {
    let vu: Voie | null = null;
    for (const l of lettres) {
      const t = s - l.depart;
      if (t <= 0) lire(l.i, chute);
      else if (t < LEVEE) {
        lire(l.i, IMAGES - 1);
        const k = doux(t / LEVEE, 0, 1);
        p1.set(RAIL.debut, RAIL.y, RAIL.z);
        p0.lerp(p1, k);
        p0.y += Math.sin(k * Math.PI) * 0.9;
        q0.slerp(DEBOUT, doux(k, 0.1, 0.9));
      } else {
        const d = (t - LEVEE) * VITESSE;
        surRail(d, l.voie, l.n);
        if (Math.abs(p0.x - LECTEUR) < 0.64 && d < SORTIES[0] - RAIL.debut) vu = l.voie;
      }
      M.compose(p0, q0, UN);
      masse.setMatrixAt(l.i, M);
    }
    masse.instanceMatrix.needsUpdate = true;
    return vu;
  };

  const DUREE = 3.4;
  const demontrer = () => {
    let vu: Voie | null = null;
    for (const e of envois) {
      const t = horloge - e.t0;
      const course = SORTIES[e.voie] - RAIL.debut;
      const lu = LECTEUR - RAIL.debut;
      // Arrivée, arrêt net devant le lecteur, puis départ vers la voie.
      const d = t < 0.9 ? lu * (1 - (1 - t / 0.9) ** 3) : t < 1.6 ? lu : lu + (course + 1.5 - lu) * doux(t, 1.6, DUREE);
      surRail(clamp(d, 0, course + 1.5), e.voie, e.n);
      e.mesh.position.copy(p0);
      e.mesh.quaternion.copy(q0);
      if (t > 0.5 && t < 2.1) vu = t > 1.25 ? e.voie : null;
      if (t > 0.5 && t <= 1.25) ecrire('Lecture');
      // La réponse s'affiche dès que la lettre quitte le lecteur.
      if (t > 1.5 && !e.lu) {
        e.lu = true;
        e.fini();
      }
      if (t > DUREE) e.rendu = true;
    }
    return vu;
  };
  const ecrire = (texte: string, fond = '#071d5c', encre = '#ffcc00') => {
    if (affiche === texte) return;
    affiche = texte;
    ecran.ecrire(texte, fond, encre);
  };

  let id = 0;
  let avant = 0;
  const boucle = (ms: number) => {
    const dt = clamp(ms / 1000 - avant, 0, 0.05);
    avant = ms / 1000;
    horloge += dt;
    s += (sCible - s) * (1 - Math.exp(-dt * 7));
    if (Math.abs(sCible - s) < 0.0002) s = sCible;
    chute = Math.min(IMAGES - 1.001, chute + dt * 26);
    if (s > PREMIERE - 0.25) chute = IMAGES - 1.001;
    const a = placer();
    const b = demontrer();
    const vu = b ?? a;
    if (vu !== null) ecrire(VOIES[vu].court, vu === 0 ? '#1238a6' : VOIES[vu].couleur, '#ffffff');
    else if (!envois.some((e) => !e.rendu)) ecrire('Prêt');
    const roule = s * VITESSE * 4 + horloge * (envois.some((e) => !e.rendu) ? 9 : 0);
    rouleaux.forEach((r) => (r.rotation.z = -roule));
    rayon.material.opacity = 0.65 + 0.3 * Math.sin(horloge * 9);
    perche.position.y = 3.265 + Math.sin(horloge * 2.1) * 0.012;
    cadrer();
    renderer.render(scene, camera);
    id = requestAnimationFrame(boucle);
  };

  return {
    regler: (v) => (sCible = clamp(v, 0, VUES.length - 1)),
    envoyer: (texte, voie) =>
      new Promise((fini) => {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = Math.round((1024 * H) / L);
        const mots = texte.trim().split(/\s+/);
        const lignes = [''];
        for (const m of mots) {
          const l = lignes.length - 1;
          if ((lignes[l] + m).length > 19 && lignes[l]) lignes.push(m);
          else lignes[l] = `${lignes[l]} ${m}`.trim();
        }
        if (lignes.length > 3) lignes.splice(2, Infinity, `${lignes[2]}…`);
        enveloppe(c.getContext('2d')!, 0, 0, c.width, c.height, lignes, '#fffefa');
        const map = new THREE.CanvasTexture(c);
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 8;
        const { m, u } = materiauLettre(map, false);
        u.uCouleur.value.set(VOIES[voie].couleur);
        const mesh = new THREE.Mesh(gDemo, m);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
        // Le bac garde les six derniers envois du visiteur.
        if (envois.length >= 6) {
          const vieux = envois.shift()!;
          scene.remove(vieux.mesh);
          vieux.fini();
        }
        envois.push({ mesh, voie, n: suite[voie] + (numero++ % 6), t0: horloge, fini, lu: false, rendu: false });
      }),
    activer(actif) {
      cancelAnimationFrame(id);
      if (actif) {
        avant = performance.now() / 1000;
        id = requestAnimationFrame(boucle);
      }
    },
  };
}

const gDemo = (() => {
  const g = new THREE.BoxGeometry(L, E, H);
  const face = new Float32Array(24);
  for (let i = 0; i < 24; i++) face[i] = i >= 8 && i < 12 ? 1 : 0;
  g.setAttribute('aFace', new THREE.BufferAttribute(face, 1));
  return g;
})();
