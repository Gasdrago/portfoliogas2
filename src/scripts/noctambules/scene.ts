/** La scène : le sol, les robots, la lampe, les traînées. Tout se dessine en une passe, sans filtre. */
import * as THREE from 'three';
import { formeCables, formeLampe, formeRobot } from './formes';
import { CABLE_V, LAMPE_F, LAMPE_V, ROBOT_F, ROBOT_V, SOL_F, SOL_V, TRAINEE_F, TRAINEE_V } from './glsl';
import { caractere, COTES, type Caractere, type Troupe } from './robots';

/** La couleur du feu arrière dit le caractère. */
export const TEINTES: Record<Caractere, [number, number, number]> = {
  fidele: [1, 0.5, 0.14],
  curieux: [0.12, 0.85, 0.42],
  fonceur: [1, 0.07, 0.03],
  peureux: [0.1, 0.27, 1],
};

const POINTS = 900;
const ATTRS = ['position', 'aAvant', 'aAutre', 'aNe', 'aTeinte'] as const;
const lisse = (x: number) => x * x * (3 - 2 * x);

/** Ce que l'œil voit d'un robot et que la simulation ignore. */
export interface Vue {
  croise: number; freine: number; signal: number; designe: number; z: number;
  prise: [number, number, number];
  teinte: [number, number, number];
}

export class Scene {
  rendu: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  vues: Vue[];
  lampeZ: number = COTES.lampe.z;
  /** Inclinaison de la lampe, quand un robot la cogne. */
  penche = new THREE.Vector2();
  eclat = 1;
  nuit = 1;
  echelle = 1;
  /** Durée de vie des traînées, en secondes. */
  duree = 26;
  forceTraits = 0;
  private u: Record<string, { value: unknown }>;
  private uT: Record<string, THREE.IUniform>;
  private aRob: THREE.InstancedBufferAttribute;
  private aEtat: THREE.InstancedBufferAttribute;
  private aTours: THREE.InstancedBufferAttribute;
  private aPrise: THREE.InstancedBufferAttribute;
  private lampe: THREE.Mesh;
  private ruban: THREE.Mesh;
  private tete: number[];
  private dernier: { x: number; y: number }[];
  private suivi: { x: number; y: number }[];
  private phases: Float32Array;
  private taille = '';
  temps = 0;

  constructor(readonly canvas: HTMLCanvasElement, private troupe: Troupe, finesse: number) {
    const n = troupe.robots.length;
    this.rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    this.rendu.setClearColor(0x000000);
    this.rendu.toneMapping = THREE.NoToneMapping;
    this.rendu.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.camera.up.set(0, 0, 1);
    this.vues = troupe.robots.map((r) => ({ croise: +r.croise, freine: +!r.freine, signal: 0, designe: 0, z: 0, prise: [0, 0, 0], teinte: [...TEINTES[caractere(r)]] }));
    this.phases = new Float32Array(n * 2);

    const v4 = () => Array.from({ length: n }, () => new THREE.Vector4());
    this.u = {
      uRob: { value: v4() }, uEtat: { value: v4() }, uSignal: { value: v4() },
      uFeu: { value: Array.from({ length: n }, () => new THREE.Vector3()) }, uTeinte: { value: Array.from({ length: n }, () => new THREE.Vector3()) },
      uGene: { value: new Int32Array(n * 2).fill(-1) },
      uLampe: { value: new THREE.Vector3() }, uLumiere: { value: new THREE.Vector3() }, uNuit: { value: 1 }, uTemps: { value: 0 },
    };
    const mat = (vertexShader: string, fragmentShader: string) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms: this.u });

    const sol = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), mat(SOL_V, SOL_F(n)));
    sol.renderOrder = 2;
    this.scene.add(sol);

    this.aRob = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.aEtat = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.aTours = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    this.aPrise = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    const rang = new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1);
    for (const a of [this.aRob, this.aEtat, this.aTours, this.aPrise]) a.setUsage(THREE.DynamicDrawUsage);
    const poser = (forme: THREE.BufferGeometry, m: THREE.Material) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = forme.index;
      for (const k of Object.keys(forme.attributes)) g.setAttribute(k, forme.attributes[k]);
      g.setAttribute('aRob', this.aRob); g.setAttribute('aEtat', this.aEtat); g.setAttribute('aTours', this.aTours); g.setAttribute('aPrise', this.aPrise); g.setAttribute('aRang', rang);
      g.instanceCount = n;
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false; o.renderOrder = 1;
      this.scene.add(o);
    };
    poser(formeRobot(finesse), mat(ROBOT_V(n), ROBOT_F(n)));
    poser(formeCables(finesse), mat(CABLE_V(n), ROBOT_F(n)));

    this.lampe = new THREE.Mesh(formeLampe(), mat(LAMPE_V, LAMPE_F(n)));
    this.lampe.renderOrder = 0;
    this.scene.add(this.lampe);

    // Un seul maillage pour toutes les traînées ; chacune tourne dans sa propre boucle.
    const V = n * POINTS * 2, g = new THREE.BufferGeometry(), idx = new Uint32Array(n * (POINTS - 1) * 6), cote = new Float32Array(V);
    for (let r = 0, o = 0; r < n; r++) for (let i = 0; i < POINTS; i++) {
      const a = (r * POINTS + i) * 2; cote[a] = 1; cote[a + 1] = -1;
      if (i < POINTS - 1) { idx[o++] = a; idx[o++] = a + 1; idx[o++] = a + 2; idx[o++] = a + 2; idx[o++] = a + 1; idx[o++] = a + 3; }
    }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.setAttribute('aCote', new THREE.BufferAttribute(cote, 1));
    for (const [k, t] of [['position', 3], ['aAvant', 3], ['aAutre', 3], ['aNe', 1], ['aTeinte', 3]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(V * t).fill(k === 'aNe' ? -1 : 0), t).setUsage(THREE.DynamicDrawUsage));
    this.uT = { uTemps: { value: 0 }, uDuree: { value: this.duree }, uLarge: { value: 0.036 }, uEcran: { value: new THREE.Vector2() }, uForce: { value: 0 } };
    this.ruban = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: TRAINEE_V, fragmentShader: TRAINEE_F, uniforms: this.uT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide }));
    this.ruban.frustumCulled = false; this.ruban.renderOrder = 5; this.ruban.visible = false;
    this.scene.add(this.ruban);
    this.tete = troupe.robots.map(() => 0);
    this.dernier = troupe.robots.map(() => ({ x: 1e9, y: 0 }));
    this.suivi = troupe.robots.map(() => ({ x: 1e9, y: 0 }));
  }

  /** Une traînée avance d'un point. Le dernier maillon de la boucle reste éteint : la tête ne rejoint jamais la queue. */
  private tracer(i: number, x0: number, y0: number, z: number, dt: number) {
    // La lumière a un peu d'inertie : les chocs secs ne laissent pas d'éclats.
    const s = this.suivi[i], k0 = Math.hypot(x0 - s.x, y0 - s.y) > 1.5 ? 1 : 1 - Math.exp(-dt * 11);
    s.x += (x0 - s.x) * k0; s.y += (y0 - s.y) * k0;
    const x = s.x, y = s.y, d = this.dernier[i], saut = Math.hypot(x - d.x, y - d.y);
    if (saut < 0.045) return;
    const a = this.ruban.geometry.attributes as Record<string, THREE.BufferAttribute>;
    const k = this.tete[i], v = (i * POINTS + k) * 2, prec = (i * POINTS + ((k + POINTS - 1) % POINTS)) * 2, suiv = (i * POINTS + ((k + 1) % POINTS)) * 2;
    const neuf = saut > 2 || k === 0;
    const t = this.vues[i].teinte;
    for (const c of [0, 1]) {
      a.position.setXYZ(v + c, x, y, z);
      // Chaque point vise le suivant ; le nouveau prolonge la direction du précédent.
      a.aAvant.setXYZ(v + c, neuf ? x : d.x, neuf ? y : d.y, z);
      a.aAutre.setXYZ(v + c, neuf ? x + 0.01 : 2 * x - d.x, neuf ? y : 2 * y - d.y, z);
      if (!neuf) a.aAutre.setXYZ(prec + c, x, y, z);
      a.aNe.setX(v + c, this.temps);
      a.aNe.setX(suiv + c, -1);
      a.aTeinte.setXYZ(v + c, t[0], t[1], t[2]);
    }
    for (const q of [prec, v, suiv]) for (const nom of ATTRS) a[nom].addUpdateRange(q * a[nom].itemSize, 2 * a[nom].itemSize);
    for (const nom of ATTRS) a[nom].needsUpdate = true;
    this.tete[i] = (k + 1) % POINTS;
    d.x = x; d.y = y;
  }

  oublierTraits() {
    const a = this.ruban.geometry.attributes.aNe as THREE.BufferAttribute;
    (a.array as Float32Array).fill(-1);
    a.clearUpdateRanges(); a.needsUpdate = true;
    this.dernier.forEach((d) => { d.x = 1e9; });
    this.suivi.forEach((d) => { d.x = 1e9; });
  }

  preparer() {
    const l = this.canvas.clientWidth, h = this.canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2) * this.echelle;
    const cle = `${l}|${h}|${d}`;
    if (cle === this.taille || !l || !h) return false;
    this.taille = cle;
    this.rendu.setPixelRatio(d);
    this.rendu.setSize(l, h, false);
    return true;
  }

  rendre(dt: number) {
    this.temps += dt;
    const { troupe, u, vues } = this, n = troupe.robots.length;
    const rob = u.uRob.value as THREE.Vector4[], etat = u.uEtat.value as THREE.Vector4[], sig = u.uSignal.value as THREE.Vector4[], feu = u.uFeu.value as THREE.Vector3[], te = u.uTeinte.value as THREE.Vector3[], gene = u.uGene.value as Int32Array;
    const lissage = 1 - Math.exp(-dt * 5);
    for (let i = 0; i < n; i++) {
      const r = troupe.robots[i], v = vues[i], cible = TEINTES[caractere(r)];
      for (let c = 0; c < 3; c++) v.teinte[c] += (cible[c] - v.teinte[c]) * lissage;
      v.freine += (+!r.freine - v.freine) * (1 - Math.exp(-dt * 14));
      const pas = dt / 0.55, va = +r.croise - v.croise;
      v.croise += Math.sign(va) * Math.min(Math.abs(va), pas);
      const cr = lisse(v.croise);
      rob[i].set(r.x, r.y, v.z, r.a); etat[i].set(cr, v.freine, v.signal, v.designe);
      this.phases[i * 2] += dt * (0.35 + 2.6 * r.lu[0]); this.phases[i * 2 + 1] += dt * (0.35 + 2.6 * r.lu[1]);
      sig[i].set(r.lu[0], r.lu[1], this.phases[i * 2] % 1, this.phases[i * 2 + 1] % 1);
      feu[i].set(v.teinte[0], v.teinte[1], v.teinte[2]).multiplyScalar(1.15 * troupe.feux); te[i].set(...v.teinte);
      rob[i].toArray(this.aRob.array, i * 4); etat[i].toArray(this.aEtat.array, i * 4);
      (this.aTours.array as Float32Array).set(r.tours.map((t) => t % (Math.PI * 2)), i * 2);
      (this.aPrise.array as Float32Array).set(v.prise, i * 3);
      // Les deux voisins qui peuvent masquer ce feu.
      if (troupe.feux > 0.01) {
        const ax = -Math.cos(r.a), ay = -Math.sin(r.a);
        let a = -1, b = -1, da = 9, db = 9;
        for (let k = 0; k < n; k++) {
          if (k === i) continue;
          const q = troupe.robots[k], dx = q.x - r.x, dy = q.y - r.y, d = Math.hypot(dx, dy);
          if (d > 4 || (dx * ax + dy * ay) / d < -0.1) continue;
          if (d < da) { db = da; b = a; da = d; a = k; } else if (d < db) { db = d; b = k; }
        }
        gene[i * 2] = a; gene[i * 2 + 1] = b;
        this.tracer(i, r.x + ax * 0.48, r.y + ay * 0.48, 0.205 + v.z, dt);
      }
    }
    for (const a of [this.aRob, this.aEtat, this.aTours, this.aPrise]) a.needsUpdate = true;
    const f = this.eclat * troupe.lampe.force, p = this.penche;
    this.lampe.position.set(troupe.lampe.x + p.x * 0.5, troupe.lampe.y + p.y * 0.5, this.lampeZ);
    this.lampe.rotation.set(-p.y, p.x, 0);
    (u.uLampe.value as THREE.Vector3).copy(this.lampe.position);
    // En s'allumant, le filament passe du rouge au blanc chaud.
    (u.uLumiere.value as THREE.Vector3).set(1, 0.64 * f ** 0.25, 0.33 * f ** 0.6).multiplyScalar(40 * f);
    u.uNuit.value = this.nuit; u.uTemps.value = this.temps;
    this.uT.uTemps.value = this.temps; this.uT.uDuree.value = this.duree; this.uT.uForce.value = this.forceTraits;
    this.ruban.visible = this.forceTraits > 0.004;
    this.rendu.getDrawingBufferSize(this.uT.uEcran.value as THREE.Vector2);
    this.rendu.render(this.scene, this.camera);
    for (const nom of ATTRS) (this.ruban.geometry.attributes[nom] as THREE.BufferAttribute).clearUpdateRanges();
  }

  detruire() {
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
    this.rendu.dispose();
  }
}
