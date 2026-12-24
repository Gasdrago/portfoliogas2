/** Le monde : sol, merveilles, lettres, lumière. La nage et l'interface sont ailleurs. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { terrain } from './fond';
import { REPERE, coque, surLeLac } from './grotte';
import { Lac, MIROIR } from './lac';
import { Image } from './image';
import { poserLettres, type LettrePosee } from './lettres';
import { creerFond, creerLettre, creerOmbre, creerPierre, uniformesEau, type Pierre } from './matieres';
import { MONDE, SITES, type Site } from './plan';
import { TextureEau, texturePierre } from './textures';
import type { Ambiance, Merveille, Qualite } from './types';

const base = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/abysse/`;
const SOLIDE = 1;

/** Matières connues des modèles : le nom dans le fichier suffit. */
const MATIERES: Record<string, Pierre> = {
  pierre: { relief: 1, bosse: 1, vie: 1 },
  appareil: { relief: 1, bosse: 0.9, joints: 1, vie: 1 },
  marbre: { relief: 1.4, bosse: 0.35, poli: 0.35, vie: 0.6 },
  roche: { relief: 0.8, bosse: 1.6, vie: 1 },
  bronze: { relief: 1.6, bosse: 0.7, metal: 0.85, poli: 0.45, vie: 0.8 },
  or: { relief: 1.6, bosse: 0.4, metal: 1, poli: 0.7, vie: 0.35 },
};

export interface SitePose {
  site: Site;
  donnees: Merveille;
  groupe: THREE.Group;
  lettres: LettrePosee[];
  matLettres: THREE.ShaderMaterial[];
  /** L'œil et le point regardé, dans le monde. */
  oeil: THREE.Vector3;
  cible: THREE.Vector3;
  /** 0 : lettres dispersées ; 1 : l'affiche est recomposée. */
  aligne: number;
  triangles: number;
}

export type Vie = (temps: number, dt: number, camera: THREE.PerspectiveCamera) => void;

export class Monde {
  rendu: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(52, 1, 0.15, 420);
  eau = uniformesEau();
  poses = new Map<string, SitePose>();
  /** Ce qui bouge en plus : plantes, poissons, bulles. */
  vies: Vie[] = [];
  image: Image;
  temps = 0;
  /** Échelle de résolution, baissée si la machine peine. */
  echelle = 1;
  /** Part des plantes gardée, baissée ensuite si cela ne suffit pas. */
  densite = 1;
  private surface: TextureEau;
  private carteOmbre: THREE.WebGLRenderTarget;
  private camOmbre = new THREE.OrthographicCamera(-80, 80, 80, -80, 1, 260);
  private matOmbre = creerOmbre();
  private centreOmbre = new THREE.Vector3(1e9, 0, 0);
  private solide = new THREE.Group();
  private lac: Lac;
  private air = false;
  private goutte = 0;
  private charge = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private tour = 0;

  constructor(canvas: HTMLCanvasElement, readonly qualite: Qualite, private donnees: Merveille[]) {
    this.rendu = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    const r = this.rendu;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.info.autoReset = false;
    const e = this.eau;
    e.tDetail.value = texturePierre(r, qualite.nom === 'basse' ? 512 : 1024).texture;
    this.surface = new TextureEau(qualite.eau);
    e.tEau.value = this.surface.cible.texture;
    const prof = new THREE.DepthTexture(qualite.ombre, qualite.ombre, THREE.UnsignedIntType);
    prof.compareFunction = THREE.LessEqualCompare;
    prof.minFilter = prof.magFilter = THREE.LinearFilter;
    this.carteOmbre = new THREE.WebGLRenderTarget(qualite.ombre, qualite.ombre, { depthTexture: prof });
    e.tOmbre.value = prof;
    e.uTexel.value = 1 / qualite.ombre;
    this.camOmbre.layers.set(SOLIDE);
    this.image = new Image(r, e, qualite);
    this.lac = new Lac(e, qualite);
    this.scene.add(this.solide, creerFond(e), this.lac.eau);
  }

  /** Sol entier, ou seulement les environs d'un site. */
  sol(autour?: Site, rayon = 170) {
    const m = creerPierre(this.eau, { terrain: true }, true);
    const b = autour ? { x0: autour.x - rayon, x1: autour.x + rayon, z0: autour.z - rayon, z1: autour.z + rayon } : MONDE;
    const g = terrain(m, b.x0, b.z0, b.x1, b.z1, this.qualite.nom === 'basse' ? 2.5 : 2);
    this.ajouterSolide(g);
  }

  ajouterSolide(o: THREE.Object3D) {
    o.traverse((x) => x.layers.enable(SOLIDE));
    this.solide.add(o);
    this.centreOmbre.x = 1e9;
  }

  charger(id: string): Promise<SitePose> {
    let p = this.enCours.get(id);
    if (!p) this.enCours.set(id, p = this.poser(id));
    return p;
  }
  private enCours = new Map<string, Promise<SitePose>>();
  private attentes = new Map<string, (o: THREE.Object3D) => void>();
  private pieces = new Map<string, THREE.Object3D>();
  /** Appelle `f` dès que ce modèle est en place, la première fois seulement. */
  quand(nom: string, f: (o: THREE.Object3D) => void) {
    const o = this.pieces.get(nom);
    if (o) f(o); else this.attentes.set(nom, f);
  }

  private async poser(id: string): Promise<SitePose> {
    const site = SITES.find((s) => s.id === id)!;
    const donnees = this.donnees.find((m) => m.id === id)!;
    const groupe = new THREE.Group();
    groupe.position.set(site.x, site.y, site.z);
    groupe.rotation.y = site.cap;
    groupe.updateMatrixWorld();
    let triangles = 0;
    await Promise.all([id, ...(donnees.decor ?? [])].map(async (nom) => {
      try {
        const leger = nom !== id && this.qualite.nom === 'basse' ? '-leger' : '';
        const { scene } = await this.charge.loadAsync(`${base}${nom}${leger}.glb`);
        scene.name = nom;
        triangles += this.habiller(scene, site, donnees);
        groupe.add(scene);
        // Prévenu une fois la pièce à sa place : son jardin ne se sème qu'une fois.
        const suite = this.attentes.get(nom);
        if (suite) { this.attentes.delete(nom); suite(scene); }
        this.pieces.set(nom, scene);
      } catch (err) {
        console.warn(`Modèle « ${nom} » absent`, err);
      }
    }));
    const matLettres = [donnees.couleur, donnees.couleur2?.valeur ?? donnees.couleur].map((c) => creerLettre(this.eau, c, donnees.alignee, id === 'petra'));
    const { groupe: gl, lettres } = poserLettres(donnees, matLettres);
    groupe.add(gl);
    this.ajouterSolide(groupe);
    if (id === 'petra') {
      groupe.traverse((o) => o.layers.enable(MIROIR));
      const c = coque();
      c.layers.set(SOLIDE);
      groupe.add(c);
    }
    groupe.updateMatrixWorld(true);
    const pose: SitePose = {
      site, donnees, groupe, lettres, matLettres, triangles, aligne: 0,
      oeil: new THREE.Vector3(...donnees.oeil).applyMatrix4(groupe.matrixWorld),
      cible: new THREE.Vector3(...donnees.regard).applyMatrix4(groupe.matrixWorld),
    };
    this.poses.set(id, pose);
    return pose;
  }

  /** Donne ses matières à un modèle ; renvoie son nombre de triangles. */
  private habiller(scene: THREE.Object3D, site: Site, donnees: Merveille): number {
    let triangles = 0;
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const nom = (m.material as THREE.Material).name;
      const reglage = { ...(MATIERES[nom] ?? MATIERES.pierre), sol: site.y, ...donnees.matieres?.[nom], emerge: site.id === 'petra' };
      if (!m.geometry.attributes.uv) reglage.joints = 0;
      m.material = creerPierre(this.eau, reglage, 'color' in m.geometry.attributes);
      const n = (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
      triangles += n * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
    });
    return triangles;
  }

  /** Libère un modèle : on garde peu de monuments en mémoire sur téléphone. */
  decharger(id: string) {
    const p = this.poses.get(id);
    if (!p) return;
    this.poses.delete(id);
    this.enCours.delete(id);
    p.donnees.decor?.forEach((nom) => this.pieces.delete(nom));
    p.groupe.removeFromParent();
    p.groupe.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      [m.material].flat().forEach((x) => (x as THREE.Material | undefined)?.dispose());
    });
    this.centreOmbre.x = 1e9;
  }

  /** Prépare les programmes graphiques avant que l'objet n'entre dans le champ : pas d'à-coup. */
  async preparer() {
    const vus = [...this.poses.values()].map((p) => [p.groupe, p.groupe.visible] as const);
    vus.forEach(([g]) => { g.visible = true; });
    this.rendu.setRenderTarget(this.image.scene);
    const fini = this.rendu.compileAsync(this.scene, this.camera);
    vus.forEach(([g, v]) => { g.visible = v; });
    await fini;
  }

  /** Place la caméra à l'œil de l'affiche. `large` : part de l'écran que doit occuper l'affiche. */
  viser(p: SitePose, camera = this.camera) {
    camera.position.copy(p.oeil);
    camera.up.set(0, 1, 0);
    camera.lookAt(p.cible);
  }

  taille(l: number, h: number, dpr: number) {
    const k = Math.min(dpr, this.qualite.dpr) * this.echelle;
    this.rendu.setPixelRatio(1);
    this.rendu.setSize(Math.max(2, Math.round(l * k)), Math.max(2, Math.round(h * k)), false);
    this.image.taille(this.rendu.domElement.width, this.rendu.domElement.height);
    this.lac.taille(this.rendu.domElement.width, this.rendu.domElement.height);
    this.camera.aspect = l / h;
    this.camera.updateProjectionMatrix();
  }

  /** L'eau change de couleur d'une merveille à l'autre. */
  private ambiance() {
    const c = this.camera.position;
    let t = 0;
    const s: Ambiance = { teinte: [0, 0, 0], haut: [0, 0, 0], ciel: [0, 0, 0], sigma: [0, 0, 0], soleil: [0, 0, 0], rayons: 0 };
    for (const m of this.donnees) {
      const site = SITES.find((q) => q.id === m.id)!;
      const d = Math.hypot(c.x - site.x, c.z - site.z);
      const w = 1 / (d ** 4 + 1e6);
      t += w;
      for (const k of ['teinte', 'haut', 'ciel', 'sigma', 'soleil'] as const) for (let i = 0; i < 3; i++) s[k][i] += m.ambiance[k][i] * w;
      s.rayons += m.ambiance.rayons * w;
    }
    const pose = (u: string, v: number[]) => (this.eau[u].value as THREE.Vector3).set(v[0] / t, v[1] / t, v[2] / t);
    pose('uTeinte', s.teinte);
    pose('uHaut', s.haut);
    pose('uCiel', s.ciel);
    pose('uSigma', s.sigma);
    pose('uLumiere', s.soleil);
    // Loin de la grotte, son calcul de lumière est sauté ; dedans, les faisceaux ressortent.
    this.eau.uAbri.value = THREE.MathUtils.smoothstep(-Math.hypot(c.x - REPERE.x, c.z - REPERE.z), -250, -190);
    this.image.force = (s.rayons / t) * (1 + 1.6 * THREE.MathUtils.smoothstep(-Math.hypot(c.x - REPERE.x, c.z - REPERE.z), -75, -50));
  }

  private ombres() {
    const c = this.camera.position;
    const avant = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).setY(0).normalize();
    // Sur le lac, la carte se recentre sur la salle.
    const lac = surLeLac(c.x, c.z);
    const vise = lac ? new THREE.Vector3(REPERE.x + avant.x * 9, 4, REPERE.z + avant.z * 9).add(new THREE.Vector3(REPERE.s, 0, REPERE.c).multiplyScalar(24)) : new THREE.Vector3(c.x + avant.x * 42, -30, c.z + avant.z * 42);
    if (vise.distanceTo(this.centreOmbre) < 9) return;
    this.centreOmbre.copy(vise);
    const o = this.camOmbre;
    const s = this.eau.uSoleil.value as THREE.Vector3;
    o.position.copy(vise).addScaledVector(s, 130);
    o.lookAt(vise);
    o.updateMatrixWorld();
    // Calé sur la grille de la carte : les ombres ne tremblent pas quand on avance.
    const pas = 160 / this.qualite.ombre;
    const l = o.position.clone().applyMatrix4(new THREE.Matrix4().extractRotation(o.matrixWorld).invert());
    const d = new THREE.Vector3(Math.round(l.x / pas) * pas - l.x, Math.round(l.y / pas) * pas - l.y, 0).applyMatrix4(new THREE.Matrix4().extractRotation(o.matrixWorld));
    o.position.add(d);
    o.updateMatrixWorld();
    o.updateProjectionMatrix();
    (this.eau.uOmbre.value as THREE.Matrix4).multiplyMatrices(o.projectionMatrix, o.matrixWorldInverse);
    this.scene.overrideMaterial = this.matOmbre;
    this.rendu.setRenderTarget(this.carteOmbre);
    this.rendu.clear();
    this.rendu.render(this.scene, o);
    this.scene.overrideMaterial = null;
  }

  /** Les lettres flottent, et se calent quand on approche de l'œil. */
  private lettres(dt: number) {
    for (const p of this.poses.values()) {
      const d = this.camera.position.distanceTo(p.oeil);
      p.groupe.visible = d < 250;
      const vise = THREE.MathUtils.smoothstep(5.5 - d, 0, 4.6);
      p.aligne += (vise - p.aligne) * Math.min(1, dt * 2.5);
      const libre = THREE.MathUtils.smoothstep(d, 5, 26);
      for (const l of p.lettres) {
        const t = this.temps * 0.35 + l.phase;
        l.mesh.position.set(l.repos.x + Math.sin(t) * 0.22 * libre, l.repos.y + Math.sin(t * 1.3 + 1) * 0.35 * libre, l.repos.z);
        l.mesh.rotation.set(Math.sin(t * 0.8) * 0.035 * libre, Math.sin(t * 0.6 + 2) * 0.05 * libre, Math.sin(t * 0.7) * 0.03 * libre);
      }
      p.matLettres.forEach((m) => { m.uniforms.uAligne.value = p.aligne; });
    }
  }

  rendre(dt: number) {
    const r = this.rendu;
    this.temps += dt;
    this.tour++;
    r.info.reset();
    this.camera.updateMatrixWorld();
    (this.eau.uCam.value as THREE.Vector3).copy(this.camera.position);
    this.eau.uTemps.value = this.temps;
    // La tête sort de l'eau.
    const air = this.camera.position.y > 0;
    if (air && !this.air) this.goutte = 1;
    this.air = air;
    this.goutte = air ? this.goutte * Math.exp(-dt * 1.5) : 0;
    this.image.goutte = this.goutte;
    this.surface.rendre(r, this.temps);
    this.ambiance();
    this.lettres(dt);
    this.vies.forEach((v) => v(this.temps, dt, this.camera));
    this.ombres();
    this.lac.refleter(r, this.scene, this.camera);
    r.setRenderTarget(this.image.scene);
    r.clear();
    r.render(this.scene, this.camera);
    this.image.finir(this.camera, this.tour);
  }

  detruire() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      [m.material].flat().forEach((x) => (x as THREE.Material | undefined)?.dispose());
    });
    this.image.detruire();
    this.lac.detruire();
    this.eau.tDetail.value.dispose();
    this.surface.cible.dispose();
    this.carteOmbre.dispose();
    this.rendu.dispose();
  }
}
