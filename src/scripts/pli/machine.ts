import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { deplier, EXEMPLE, LETTRES, QUI, type Plan, type Qui } from './deplier';
import { creerFeuilles, V_H, V_W } from './feuilles';
import { creerOiseau, type Humeur } from './oiseau';

/**
 * Le centre de tri. Les lettres tombent en vrac (simulation enregistrée, voir
 * scripts/pli/chute.py). L'une d'elles passe devant le lecteur : l'IA la lit, la
 * déplie en démarche, puis chaque volet rejoint le bac de celui qui agit. L'oiseau
 * est cette IA : il suit la lecture, puis vient tenir compagnie pendant la démonstration.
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
const PREMIERE = 4.25;
const DERNIERE = 5.6;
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
/** Une vue par étape : accueil, fourmilière, lecture, dépliage, anticipation, répartition, démonstration. */
const VUES: Vue[] = [
  vue([-6.4, 0.5, 0.3], [0.5, 4.1, 7.4]),
  vue([-6.4, 0.3, 0.3], [-0.9, 3.6, 4.9]),
  vue([LECTEUR, 2.15, 0], [-2.0, 0.8, 8]),
  vue([-0.7, 1.9, 0], [-2.2, 1.1, 11.4]),
  vue([-0.2, 1.8, 0], [-1.6, 1.5, 11.4]),
  vue([SORTIES[1] + 0.45, 1.3, 0.5], [3.4, 4.9, 11.8]),
  vue([3.7, 0.55, 0.3], [10.6, 6, 12.8]),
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
  /** Glisse une demande dans la machine ; la promesse aboutit quand le pli est déplié. */
  ouvrir(plan: Plan): Promise<void>;
  /** L'usager signe : chaque volet part vers celui qui agit. */
  signer(): void;
  /** L'oiseau parle, le temps de lire la phrase. */
  parler(texte: string): void;
  /** L'usager est en train d'écrire. */
  ecouter(actif: boolean): void;
  /** L'oiseau montre un volet (0 : la lettre), ou aucun. */
  montrer(volet: number | null): void;
  activer(actif: boolean): void;
}

export async function creerMachine(canvas: HTMLCanvasElement, base: string, bulle: HTMLElement, carte: HTMLElement): Promise<Machine> {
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
    const v = QUI[i];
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

  // L'oiseau, et les colis sur lesquels il se pose pendant la démonstration
  const oiseau = creerOiseau(petit ? 12 : 22);
  scene.add(oiseau.racine);
  const perchoir = new THREE.Group();
  const carton = mat('#c98f4e', 0.85);
  const ruban = mat('#ffe9b8', 0.6);
  [[0, -0.5, 0.06], [0.1, -1.5, -0.1], [-0.06, -2.5, 0.04]].forEach(([x, y, r]) => {
    const colis = new THREE.Group();
    const boite = new THREE.Mesh(new RoundedBoxGeometry(2, 0.98, 1.5, 3, 0.04), carton);
    const bande = new THREE.Mesh(new RoundedBoxGeometry(0.3, 1, 1.52, 2, 0.04), ruban);
    for (const m of [boite, bande]) {
      m.castShadow = m.receiveShadow = true;
      colis.add(m);
    }
    const e = etiquette('Pli', '#ffcc00', BLEU, 0.5, 0.34, 300);
    e.m.position.set(0.58, 0.16, 0.765);
    colis.add(e.m);
    colis.position.set(x, y, 0);
    colis.rotation.y = r;
    perchoir.add(colis);
  });
  scene.add(perchoir);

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
  const materiauLettre = (map: THREE.Texture) => {
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.72 });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\nattribute float aFace; varying float vFace, vMondeX, vGraine; varying vec2 vPlat; attribute vec4 aLettre; varying vec3 vQui;`)
        .replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>
          vFace = aFace; vPlat = uv;
          float cel = aFace > 1.5 ? ${LETTRES.length}.0 : aLettre.x;
          vMapUv = vec2((mod(cel, ${COL}.0) + uv.x) / ${COL}.0, 1.0 - (floor(cel / ${COL}.0) + 1.0 - uv.y) / ${LIG}.0);
          vQui = aLettre.yzw; vGraine = aLettre.x;
          vMondeX = (modelMatrix * instanceMatrix * vec4(position, 1.0)).x;`,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying float vFace, vMondeX, vGraine; varying vec2 vPlat; varying vec3 vQui;`)
        .replace(
          '#include <map_fragment>',
          `if (vFace > 0.5) {
            #include <map_fragment>
          } else diffuseColor.rgb = vec3(0.9, 0.87, 0.78);
          if (vFace > 0.5 && vFace < 1.5 && vMondeX > ${LECTEUR.toFixed(2)} && vPlat.y > 0.06 && vPlat.y < 0.17 && vPlat.x > 0.42 && vPlat.x < 0.95) {
            float b = floor((vPlat.x - 0.42) * 62.0);
            float dans = step(fract((vPlat.x - 0.42) * 62.0), 0.52);
            float la = step(0.38, fract(sin(b * 12.9898 + vGraine * 78.233) * 43758.5453));
            diffuseColor.rgb = mix(diffuseColor.rgb, vQui, dans * la);
          }`,
        );
    };
    return m;
  };

  const gInst = geometrieLettre();
  const infos = new Float32Array(N * 4);
  const fin = (IMAGES - 1) * N * 7 + 2;
  // On prend les lettres du dessus en premier.
  const ordre = Array.from({ length: N }, (_, i) => i).sort((a, b) => donnees[fin + b * 7 + 1] - donnees[fin + a * 7 + 1]);
  const motif: Qui[] = [1, 0, 2, 0, 1, 0, 2, 1];
  const suite = [0, 0, 0];
  const lettres = ordre.map((i, rang) => {
    const voie = motif[rang % motif.length];
    const n = suite[voie]++;
    const modele = voie * 3 + (n % 3);
    const c = new THREE.Color(QUI[voie].couleur);
    infos.set([modele, c.r, c.g, c.b], i * 4);
    return { i, rang, voie, n, depart: PREMIERE + (rang / (N - 1)) * (DERNIERE - PREMIERE) };
  });
  gInst.setAttribute('aLettre', new THREE.InstancedBufferAttribute(infos, 4));
  const mInst = materiauLettre(tex);
  const masse = new THREE.InstancedMesh(gInst, mInst, N);
  masse.castShadow = true;
  masse.receiveShadow = true;
  masse.frustumCulled = false;
  scene.add(masse);

  const VITESSE = (1.28 * (N - 1)) / (DERNIERE - PREMIERE); // un écart constant entre deux lettres
  const DEBOUT = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  const RANGE = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.16, 0, 0));
  const place = (voie: Qui, n: number, sortie: THREE.Vector3) => sortie.set(SORTIES[voie] + Math.sin(n * 7.3) * 0.05, BAC.y + H / 2 + 0.02, BAC.z0 + 0.12 + n * 0.024);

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
  const surRail = (d: number, voie: Qui, n: number) => {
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

  /* ---- Le pli -------------------------------------------------------------- */
  /** Un pli en cours : ses volets, et l'état d'avancement de chaque geste (0 → 1). */
  interface Pli {
    feuilles: ReturnType<typeof creerFeuilles>;
    /** Arrivée au lecteur, venue devant la caméra, dépliage, volet mis en avant, départ vers les bacs. */
    arrive: number;
    avance: number;
    ouvre: number;
    /** Par volet : 1 quand il est mis en avant. */
    accents: number[];
    part: number;
    rang: number;
  }
  const nouveauPli = (plan: Plan, rang: number): Pli => {
    const feuilles = creerFeuilles(plan, POLICE, petit);
    feuilles.volets.forEach((v) => scene.add(v));
    return { feuilles, arrive: 0, avance: 0, ouvre: 0, accents: feuilles.volets.map(() => 0), part: 0, rang };
  };
  const vedette = nouveauPli(deplier(EXEMPLE), 0);
  const volantAccent = vedette.feuilles.plan.actions.findIndex((x) => x.prevu) + 1;
  let demo: Pli | null = null;

  const vp = new THREE.Vector3();
  const vd = new THREE.Vector3();
  const vh = new THREE.Vector3();
  const attache = new THREE.Vector3();
  const basQ = new THREE.Quaternion();
  const rot = new THREE.Quaternion();
  const pas = new THREE.Vector3();
  const vq = new THREE.Quaternion();
  const vq2 = new THREE.Quaternion();
  const AX = new THREE.Vector3(1, 0, 0);
  const AY = new THREE.Vector3(0, 1, 0);
  const D = 7.4;
  /** Décalage du cadre et largeur prise par la carte, en fraction de l'écran. */
  let decX = 0;
  let decY = 0;
  let bordCarte = 0.4;
  let largeurBulle = 0;
  const droite = new THREE.Vector3();
  /** Point de l'espace vu à l'écran en (x, y), fractions depuis le coin haut gauche. */
  const aEcran = (sortie: THREE.Vector3, x: number, y: number, d: number) => {
    const vis = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.getWorldDirection(vd);
    vh.set(0, 1, 0).applyQuaternion(camera.quaternion);
    droite.set(1, 0, 0).applyQuaternion(camera.quaternion);
    return sortie
      .copy(camera.position)
      .addScaledVector(vd, d)
      .addScaledVector(droite, (x - 0.5 - decX) * camera.aspect * vis)
      .addScaledVector(vh, (0.5 + decY - y) * vis);
  };
  /** Place du pli et de l'oiseau pendant la démonstration : centre, largeur et hauteur au plus. */
  const zones = () => {
    if (largeur / hauteur < 0.95) return { pli: { x: 0.71, y: 0.235, l: 0.52, h: 0.41 }, oiseau: { x: 0.22, sol: 0.432, l: 0.35, h: 0.2 } };
    const w = 1 - bordCarte;
    return { pli: { x: bordCarte + w * 0.31, y: 0.52, l: w * 0.5, h: 0.82 }, oiseau: { x: bordCarte + w * 0.8, sol: 0.88, l: w * 0.31, h: 0.4 } };
  };

  const poserPli = (pli: Pli) => {
    const { volets } = pli.feuilles;
    const n = volets.length;
    const visible = pli.arrive > 0;
    volets.forEach((v) => (v.visible = visible));
    if (!visible) return;
    const aspect = largeur / hauteur;
    const portrait = aspect < 0.95;
    const vis = 2 * D * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // Repère de la caméra : le pli se présente toujours de face, dans la zone laissée libre par le texte.
    camera.getWorldDirection(vd);
    vh.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const zone = pli === demo ? zones().pli : null;
    const libreL = (zone ? zone.l : portrait ? 0.86 : 0.52) * aspect * vis;
    const libreH = (zone ? zone.h : 0.82) * vis;
    const eFerme = Math.min((libreL * 0.86) / V_W, 1.35);
    const hautOuvert = n * V_H * 0.97;
    // En portrait, le pli garde sa largeur et défile vers le haut quand on descend.
    const eOuvert = portrait && pli === vedette ? libreL / V_W : Math.min(libreL / V_W, libreH / hautOuvert);
    const ech = THREE.MathUtils.lerp(eFerme, eOuvert, pli.ouvre);
    let haut = THREE.MathUtils.lerp(V_H / 2 - (portrait ? 0 : 0.9), hautOuvert / 2, pli.ouvre) * ech - (portrait ? 0 : 0.025 * vis * pli.ouvre);
    if (portrait && pli === vedette) haut = THREE.MathUtils.lerp(haut, V_H * ech * (0.9 + 2.1 * doux(s, 3.1, 4.1)), pli.ouvre);

    // Sur le rail, puis devant la caméra
    const x = THREE.MathUtils.lerp(RAIL.debut - 0.6, LECTEUR, pli.arrive);
    const eRail = 1.12 / V_W;
    const e = THREE.MathUtils.lerp(eRail, ech, pli.avance);
    if (zone) {
      aEcran(vp, zone.x, zone.y, D);
      haut = (THREE.MathUtils.lerp(V_H, hautOuvert, pli.ouvre) / 2) * ech;
    } else vp.copy(camera.position).addScaledVector(vd, D);
    vp.addScaledVector(vh, haut);
    attache.set(x, 1.33 + V_H * eRail, RAIL.z + 0.02).lerp(vp, pli.avance);
    basQ.identity().slerp(vq.copy(camera.quaternion).multiply(rot.setFromAxisAngle(AY, 0.16)), pli.avance);

    // Chaque volet s'accroche au bas du précédent et se déplie à son tour.
    let angle = 0;
    for (let k = 0; k < n; k++) {
      const t = k === 0 ? 1 : doux(pli.ouvre * (n - 0.2), k - 1, k + 0.6);
      const sens = k % 2 ? 1 : -1;
      angle += k === 0 ? -0.23 * pli.ouvre : sens * THREE.MathUtils.lerp(Math.PI * 0.992, 0.46, t);
      vq.copy(basQ).multiply(rot.setFromAxisAngle(AX, angle));
      pas.set(0, -V_H * e, 0).applyQuaternion(vq);
      const v = volets[k];
      v.position.copy(attache).addScaledVector(pas, 0.5);
      v.quaternion.copy(vq);
      let taille = e;
      const accent = pli.accents[k];
      if (accent > 0.001) {
        v.position.addScaledVector(vd, -(zone ? 0.7 : 1.15) * accent);
        v.quaternion.slerp(basQ, accent);
        taille *= 1 + 0.05 * accent;
      }
      attache.add(pas);
      // Départ : la lettre reste à l'usager, les volets rejoignent leur bac.
      const q: Qui = k === 0 ? 1 : pli.feuilles.plan.actions[k - 1].qui;
      const p = doux(pli.part * (1 + 0.14 * n), 0.14 * (n - 1 - k), 0.14 * (n - 1 - k) + 1);
      if (p > 0) {
        vp.set(SORTIES[q] + (k - 2) * 0.02, BAC.y + 0.36 + 0.03 * k, BAC.z0 + 1.16 + 0.035 * (k + pli.rang * 5));
        v.position.lerp(vp, p);
        v.position.y += Math.sin(p * Math.PI) * 0.7;
        v.quaternion.slerp(vq2.setFromAxisAngle(AX, -0.16), p);
        taille = THREE.MathUtils.lerp(taille, 1.2 / V_W, p);
      }
      v.scale.setScalar(taille);
    }
  };

  const reglerVedette = () => {
    vedette.arrive = s < 1.35 ? 0 : 0.001 + 0.999 * doux(s, 1.35, 1.8);
    vedette.avance = doux(s, 1.78, 2.08);
    vedette.feuilles.lire(doux(s, 1.95, 2.35));
    vedette.ouvre = doux(s, 2.4, 3);
    vedette.accents[volantAccent] = doux(s, 3.55, 3.95) * (1 - doux(s, 4.2, 4.4));
    vedette.part = clamp((s - 4.4) / 0.62);
    if (s > 5.6) vedette.part = 1;
  };

  /* La démonstration suit l'horloge, pas le défilement. */
  let t0 = 0;
  let tSigne = -1;
  let depliee: (() => void) | null = null;
  let montre: number | null = null;
  const reglerDemo = () => {
    if (!demo) return;
    const t = horloge - t0;
    demo.arrive = 0.001 + 0.999 * (1 - (1 - clamp(t / 0.8)) ** 3);
    demo.avance = doux(t, 0.95, 1.7);
    demo.feuilles.lire(doux(t, 1.3, 2.1));
    demo.ouvre = doux(t, 2.1, 3.4);
    demo.part = tSigne < 0 ? 0 : clamp((horloge - tSigne) / 1.9);
    demo.accents.forEach((a, k) => (demo!.accents[k] = a + ((montre === k && tSigne < 0 ? 1 : 0) - a) * (1 - Math.exp(-pasTemps * 9))));
    if (t > 2.9 && depliee) {
      depliee();
      depliee = null;
    }
  };

  /* ---- L'oiseau ------------------------------------------------------------ */
  const pointeur = new THREE.Vector2(-1, -1);
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') pointeur.set(e.clientX / window.innerWidth, e.clientY / window.innerHeight);
  });
  let ecoute = false;
  let finParole = 0;
  const humeur: Humeur = { regard: null, parle: false, vole: false, montre: 0, penche: 0, lit: false };
  // Ses perchoirs du défilement : le lecteur, à côté du pli ouvert, puis le panneau des postiers.
  const HAUTEUR = 2.6;
  const PERCHES = [new THREE.Vector3(LECTEUR + 0.42, 2.81, 0.12), new THREE.Vector3(SORTIES[0] + 0.1, 2.78, -0.2), new THREE.Vector3(SORTIES[2], 2.78, -0.2)];
  const oeilA = new THREE.Vector3();
  const oeilB = new THREE.Vector3();
  const D_OISEAU = 6.6;

  const animerOiseau = (dt: number) => {
    const portrait = largeur / hauteur < 0.95;
    const vis = 2 * D_OISEAU * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const z = zones().oiseau;
    const kPli = doux(s, 2.4, 2.9);
    const kPanneau = doux(s, 4.45, 5);
    const kDemo = doux(s, 5.3, 5.95);
    const o = oiseau.racine;
    o.visible = s > 1;
    if (!o.visible) return void bulle.classList.remove('est-visible');
    const eDemo = Math.min((z.l * camera.aspect * vis) / 2, (z.h * vis) / HAUTEUR);

    // Position : de perchoir en perchoir, en vol
    oeilA.lerpVectors(PERCHES[0], PERCHES[1], kPli).lerp(PERCHES[2], kPanneau);
    oeilA.y += (Math.sin(kPli * Math.PI) + Math.sin(kPanneau * Math.PI)) * 0.8;
    aEcran(oeilB, z.x, z.sol, D_OISEAU);
    perchoir.position.copy(oeilB).addScaledVector(vh, -(1 - kDemo) * vis * 0.7);
    o.position.copy(oeilA).lerp(oeilB, kDemo).addScaledVector(vh, Math.sin(kDemo * Math.PI) * 0.5);
    const e = THREE.MathUtils.lerp(0.36, eDemo, kDemo);
    o.scale.setScalar(e);
    // Il reste de face, à peine tourné vers le pli.
    vq.setFromAxisAngle(AY, Math.atan2(camera.position.x - o.position.x, camera.position.z - o.position.z) * 0.8);
    o.quaternion.copy(vq).slerp(vq2.copy(camera.quaternion).multiply(rot.setFromAxisAngle(AY, portrait ? 0.14 : -0.16)), kDemo);
    perchoir.visible = kDemo > 0;
    perchoir.scale.setScalar(eDemo);
    perchoir.quaternion.copy(camera.quaternion).multiply(rot.setFromAxisAngle(AY, -0.22)).multiply(rot.setFromAxisAngle(AX, 0.1));
    o.updateMatrixWorld();

    // Attention : ce qu'il regarde, et ce qu'il fait
    const h = humeur;
    h.vole = (kPli > 0.02 && kPli < 0.98) || (kPanneau > 0.02 && kPanneau < 0.98) || (kDemo > 0.02 && kDemo < 0.98);
    h.montre = h.penche = 0;
    h.lit = false;
    h.parle = horloge < finParole && kDemo > 0.9;
    h.regard = oeilA.copy(camera.position);
    const enDemo = kDemo > 0.5;
    const pli = enDemo ? demo : vedette;
    if (enDemo && !demo?.ouvre) {
      if (ecoute) aEcran(oeilA, portrait ? 0.4 : bordCarte * 0.6, portrait ? 0.75 : 0.35, D_OISEAU - 1.5);
      else if (pointeur.x >= 0) aEcran(oeilA, pointeur.x, pointeur.y, D_OISEAU - 2.6);
      h.penche = ecoute ? 0.7 : 0;
    }
    if (pli && pli.arrive > 0.05 && pli.part < 1) {
      const { volets, plan } = pli.feuilles;
      const k = pli.accents.findIndex((a) => a > 0.35);
      h.lit = pli.avance > 0.6 && pli.ouvre < 0.05;
      if (k > 0) {
        // Il montre le volet, puis revient vers la personne.
        h.montre = enDemo && portrait ? 1 : -1;
        if (Math.sin(horloge * 1.7) > -0.2) oeilA.copy(volets[k].position);
      } else if (pli.part > 0) oeilA.copy(volets[volets.length - 1].position);
      else if (pli.ouvre < 0.98) oeilA.copy(volets[Math.min(volets.length - 1, Math.floor(pli.ouvre * volets.length))].position);
      else if (enDemo && plan.doute) h.penche = -1;
    }
    oiseau.animer(dt, h);

    // La bulle se pose au-dessus de sa tête.
    const visible = kDemo > 0.96;
    bulle.classList.toggle('est-visible', visible);
    if (visible) {
      // Elle reste dans l'écran ; sa pointe, elle, suit l'oiseau.
      const demi = largeurBulle / 2 + 10;
      const x = THREE.MathUtils.clamp(z.x * largeur, demi, largeur - demi);
      bulle.style.setProperty('--x', `${x.toFixed(1)}px`);
      bulle.style.setProperty('--pointe', `${(z.x * largeur - x).toFixed(1)}px`);
      bulle.style.setProperty('--y', `${((z.sol - (HAUTEUR * eDemo) / vis) * 100).toFixed(2)}%`);
    }
  };

  /* ---- Boucle -------------------------------------------------------------- */
  let pasTemps = 0;
  let sCible = 0;
  let s = 0;
  let chute = 0;
  let horloge = 0;
  let largeur = 1;
  let hauteur = 1;
  let affiche = '';
  // Fluidité : si les images traînent, on allège le duvet, puis la définition.
  let finesse = 1;
  let lentes = 0;
  let palier = 0;
  const surveiller = (dt: number) => {
    if (palier > 2 || dt > 2) return;
    lentes = Math.max(0, lentes + (dt > 0.1 ? 6 : dt > 0.03 ? 1 : -1.5));
    if (lentes < 24) return;
    lentes = 0;
    if (++palier === 2) {
      finesse = 0.75;
      taille();
    } else oiseau.alleger();
  };
  const cible = VUES[0].cible.clone();
  const oeil = VUES[0].oeil.clone();

  const taille = () => {
    largeur = canvas.clientWidth || 1;
    hauteur = canvas.clientHeight || 1;
    bordCarte = carte.getBoundingClientRect().right / largeur;
    largeurBulle = bulle.offsetWidth;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, petit ? 2 : 1.75) * finesse);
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
    const recul = portrait ? THREE.MathUtils.clamp(0.86 / aspect, 1, 2) * (1 + 0.14 * tot) : Math.max(1, (1.5 + 0.46 * tot) / aspect);
    camera.position.copy(cible).addScaledVector(oeil, recul);
    camera.lookAt(cible);
    camera.aspect = aspect;
    decX = portrait ? 0 : 0.19 + tot * (0.2 * clamp(1.6 - aspect) - 0.01);
    decY = portrait ? -THREE.MathUtils.lerp(-0.14, 0.2 + 0.07 * tot, doux(s, 0, 1)) : s < 1 ? 0.08 * (1 - s) : 0;
    camera.setViewOffset(largeur, hauteur, -decX * largeur, -decY * hauteur, largeur, hauteur);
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
    let vu: Qui | null = null;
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

  const ecrire = (texte: string, fond = '#071d5c', encre = '#ffcc00') => {
    if (affiche === texte) return;
    affiche = texte;
    ecran.ecrire(texte, fond, encre);
  };

  let id = 0;
  let avant = 0;
  const boucle = (ms: number) => {
    surveiller(ms / 1000 - avant);
    const dt = clamp(ms / 1000 - avant, 0, 0.1);
    avant = ms / 1000;
    horloge += dt;
    pasTemps = dt;
    s += (sCible - s) * (1 - Math.exp(-dt * 7));
    if (Math.abs(sCible - s) < 0.0002) s = sCible;
    chute = Math.min(IMAGES - 1.001, chute + dt * 26);
    if (s > PREMIERE - 0.25) chute = IMAGES - 1.001;
    const a = placer();
    reglerVedette();
    reglerDemo();
    const lit = (vedette.arrive > 0.6 && vedette.ouvre < 0.1) || (demo && demo.arrive > 0.6 && demo.ouvre < 0.1);
    if (a !== null) ecrire(QUI[a].court, QUI[a].couleur, '#ffffff');
    else ecrire(lit ? 'Lecture' : vedette.ouvre > 0.1 && vedette.part < 1 ? 'Compris' : 'Prêt');
    const roule = s * 90 + (demo ? Math.min(horloge - t0, 0.8) * 9 : 0);
    rouleaux.forEach((r) => (r.rotation.z = -roule));
    rayon.material.opacity = 0.65 + 0.3 * Math.sin(horloge * 9);
    cadrer();
    poserPli(vedette);
    if (demo) poserPli(demo);
    animerOiseau(dt);
    renderer.render(scene, camera);
    id = requestAnimationFrame(boucle);
  };

  return {
    regler: (v) => (sCible = clamp(v, 0, VUES.length - 1)),
    ouvrir: (plan) =>
      new Promise((fini) => {
        depliee?.();
        if (demo) {
          demo.feuilles.volets.forEach((v) => scene.remove(v));
          demo.feuilles.liberer();
        }
        demo = nouveauPli(plan, 1);
        t0 = horloge;
        tSigne = -1;
        montre = null;
        depliee = fini;
        // Le contenu n'attend jamais l'animation plus de cinq secondes.
        window.setTimeout(fini, 5000);
      }),
    signer() {
      tSigne = horloge;
      montre = null;
      oiseau.bondir();
    },
    parler: (texte) => (finParole = horloge + Math.min(3.2, 0.5 + texte.length * 0.036)),
    ecouter: (actif) => (ecoute = actif),
    montrer: (volet) => (montre = volet),
    activer(actif) {
      cancelAnimationFrame(id);
      if (actif) {
        avant = performance.now() / 1000;
        id = requestAnimationFrame(boucle);
      }
    },
  };
}
