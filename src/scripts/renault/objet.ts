import * as THREE from 'three';
import { H, L, contour, enchainement, type Face, type Vue } from './faces';

/**
 * Le losange en trois dimensions, posé sur l'image du tableau de bord. Repères,
 * caméra et lumières viennent de la scène Blender (scripts/blender/copilote.py) :
 * l'objet en temps réel se pose au millimètre sur le rendu.
 * Unités : mètres, z vers le haut.
 */
const CAMERA = [1, 0, 0, 0.15, 0, 0.161955, -0.986798, -0.36, 0, 0.986798, 0.161955, 1.17, 0, 0, 0, 1] as const;
const SOCLE = [0.965926, 0.258756, 0.005694, 0.262, -0.258819, 0.965692, 0.021251, 0.919887, 0, -0.022001, 0.999758, 0.90489, 0, 0, 0, 1] as const;
const FOCALE = 35 / 36;
const EPAISSEUR = 0.02;
const ENFONCE = 0.016;
export const DEBOUT = -11;
export const COUCHE = -90;
const mm = 0.001;

const matrice = (m: readonly number[]) => new THREE.Matrix4().set(...(m as unknown as Parameters<THREE.Matrix4['set']>));

const forme = (l: number, h: number, r = 0.007): THREE.Shape => {
  const s = new THREE.Shape();
  const p = [[l, 0], [0, h], [-l, 0], [0, -h]].map(([x, y]) => new THREE.Vector2(x, y));
  p.forEach((q, i) => {
    const a = p[(i + 3) % 4].clone().sub(q).setLength(r).add(q);
    const b = p[(i + 1) % 4].clone().sub(q).setLength(r).add(q);
    if (i) s.lineTo(a.x, a.y);
    else s.moveTo(a.x, a.y);
    s.quadraticCurveTo(q.x, q.y, b.x, b.y);
  });
  s.closePath();
  return s;
};

/** Studio réfléchi par le verre : mêmes boîtes à lumière que le rendu, vues depuis le losange. */
const studio = (rendu: THREE.WebGLRenderer): THREE.Texture => {
  const s = new THREE.Scene();
  const ciel = new THREE.Mesh(
    new THREE.SphereGeometry(20, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d;
        float m(float a, float b, float v){ return clamp((v - a) / (b - a), 0., 1.); }
        void main(){
          float z = (normalize(d).z + .4) / 1.3;
          float v = mix(.003, .072, m(0., .16, z));
          v = mix(v, .254, m(.16, .27, z)); v = mix(v, .102, m(.27, .36, z));
          v = mix(v, .012, m(.36, .6, z)); v = mix(v, .004, m(.6, 1., z));
          gl_FragColor = vec4(vec3(v * .55), 1.);
        }`,
    }),
  );
  s.add(ciel);
  const boite = (x: number, y: number, z: number, l: number, h: number, watts: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.material.color.setScalar(watts / (Math.PI * l * h));
    m.position.set(x, y, z);
    m.up.set(0, 1, 0);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  boite(0.2, 0.6, 0.62, 1.5, 0.3, 8);
  boite(-0.95, 0.3, 0.42, 0.2, 0.8, 1.6);
  boite(1.24, 0.43, 0.345, 0.5, 0.5, 16);
  const panneau = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 1.7),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 u; void main(){
        float f = 1.15 * smoothstep(0., .3, u.y) * smoothstep(1., .5, u.y) * smoothstep(0., .45, u.x) * smoothstep(1., .55, u.x);
        gl_FragColor = vec4(vec3(f), 1.); }`,
      blending: THREE.AdditiveBlending,
    }),
  );
  panneau.position.set(-0.05, -1.25, 0.88);
  panneau.rotation.x = Math.PI / 2;
  s.add(panneau);
  const pmrem = new THREE.PMREMGenerator(rendu);
  const t = pmrem.fromScene(s, 0, 0.01, 40).texture;
  pmrem.dispose();
  return t;
};

export interface Cadre {
  /** Image du tableau de bord dans la zone, en pixels CSS. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export const creerObjet = () => {
  const canvas = document.createElement('canvas');
  const rendu = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  rendu.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.environment = studio(rendu);

  // L'écran : 8 px par millimètre.
  const px = 8;
  const dessin = document.createElement('canvas');
  dessin.width = 2 * L * px;
  dessin.height = 2 * H * px;
  const g = dessin.getContext('2d')!;
  const texture = new THREE.CanvasTexture(dessin);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = rendu.capabilities.getMaxAnisotropy();
  texture.repeat.set(1 / (2 * L * mm), 1 / (2 * H * mm));
  texture.offset.set(0.5, 0.5);
  const face = enchainement();

  const verre = new THREE.MeshPhysicalMaterial({ color: '#030303', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08 });
  const devant = verre.clone();
  devant.emissive.set('#fff');
  devant.emissiveMap = texture;
  devant.emissiveIntensity = 0;
  const metal = new THREE.MeshStandardMaterial({ color: '#d9d9d9', roughness: 0.28, metalness: 1 });

  const bloc = (l: number, h: number, y0: number, y1: number, b: number, mats: THREE.Material | THREE.Material[]) => {
    const geo = new THREE.ExtrudeGeometry(forme(l - b, h - b), { depth: y1 - y0 - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 14 });
    // La face avant regarde -y ; le dessin est posé d'après x et z.
    geo.rotateX(Math.PI / 2);
    geo.translate(0, y1 - b, 0);
    return new THREE.Mesh(geo, mats);
  };
  const piece = new THREE.Group();
  piece.add(bloc(L * mm, H * mm, 0, EPAISSEUR, 0.0018, [devant, verre]));
  piece.add(bloc(L * mm + 0.0004, H * mm + 0.0005, 0.0085, 0.0108, 0.0003, metal));
  piece.position.z = H * mm - ENFONCE;
  const charniere = new THREE.Group();
  charniere.add(piece);
  const socle = new THREE.Group();
  socle.matrixAutoUpdate = false;
  socle.matrix.copy(matrice(SOCLE));
  socle.add(charniere);
  // La planche de bord, percée du logement, cache ce qui descend dedans.
  const plan = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x * 0.4, y * 0.4)));
  const trou = forme(L * mm + 0.0014, H * mm + 0.0018).getPoints(12).map((p) => new THREE.Vector2(p.x, p.y + H * mm - ENFONCE));
  plan.holes.push(new THREE.Path(trou));
  const cache = new THREE.Mesh(new THREE.ShapeGeometry(plan), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
  cache.renderOrder = -1;
  socle.add(cache);
  scene.add(socle);

  const camera = new THREE.PerspectiveCamera();
  camera.matrixAutoUpdate = false;
  camera.matrix.copy(matrice(CAMERA));
  camera.matrixWorldNeedsUpdate = true;

  let taille = '';
  return {
    canvas,
    vers: (f: Face, v?: Vue) => face.vers(f, v),
    /** Pose l'objet dans la zone w × h, l'image étant cadrée en `c`. */
    get vivant() {
      return face.vivant;
    },
    rendre(w: number, h: number, c: Cadre, angle: number, lueur: number, dt: number, t: number) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cle = `${w}x${h}x${dpr}`;
      if (cle !== taille) {
        taille = cle;
        rendu.setPixelRatio(dpr);
        rendu.setSize(w, h, false);
      }
      const n = 0.05;
      const f = far(n);
      const ex = (x: number) => (((x - c.x) / c.w - 0.5) / FOCALE) * n;
      const ey = (y: number) => (((0.5 - (y - c.y) / c.h) * (c.h / c.w)) / FOCALE) * n;
      camera.projectionMatrix.makePerspective(ex(0), ex(w), ey(0), ey(h), n, f);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      charniere.rotation.x = (angle * Math.PI) / 180;

      // L'écran n'est redessiné, puis envoyé à la carte graphique, que s'il change.
      if (lueur > 0 && face.vivant) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.fillStyle = '#000';
        g.fillRect(0, 0, dessin.width, dessin.height);
        g.setTransform(px, 0, 0, px, dessin.width / 2, dessin.height / 2);
        g.save();
        contour(g);
        g.clip();
        face.peindre(g, dt, t);
        g.restore();
        texture.needsUpdate = true;
      }
      devant.emissiveIntensity = 1.5 * lueur;
      rendu.render(scene, camera);
    },
  };
};
const far = (n: number) => n + 6;
export type Objet = ReturnType<typeof creerObjet>;
