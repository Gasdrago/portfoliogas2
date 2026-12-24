/**
 * Les lettres de l'affiche, posées dans l'espace. Chacune garde exactement, vue de l'œil,
 * sa place et sa taille sur l'affiche, quelle que soit sa distance.
 */
import * as THREE from 'three';
import type { Merveille } from './types';

const L = 3840;
const H = 2160;

/** Lit un tracé « M L Q C Z » absolu. Les contours intérieurs deviennent des trous. */
export const formes = (d: string): THREE.Shape[] => {
  const j = d.match(/[MLQCZ]|-?\d+(?:\.\d+)?/g) ?? [];
  const p = new THREE.ShapePath();
  let i = 0;
  let cmd = '';
  const n = () => Number(j[i++]);
  while (i < j.length) {
    if (/[A-Z]/.test(j[i])) cmd = j[i++];
    const y = () => -n();
    if (cmd === 'M') { p.moveTo(n(), y()); cmd = 'L'; }
    else if (cmd === 'L') p.lineTo(n(), y());
    else if (cmd === 'Q') p.quadraticCurveTo(n(), y(), n(), y());
    else if (cmd === 'C') p.bezierCurveTo(n(), y(), n(), y(), n(), y());
    else if (cmd === 'Z') cmd = '';
    else throw new Error(`tracé illisible : ${d.slice(0, 40)}`);
  }
  // Emboîtement : un contour contenu dans un nombre impair d'autres est un trou.
  const s = p.subPaths.map((sp) => ({ pts: sp.getPoints(14), sp }));
  const dedans = (q: THREE.Vector2, poly: THREE.Vector2[]) => {
    let c = false;
    for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
      if (poly[a].y > q.y !== poly[b].y > q.y && q.x < ((poly[b].x - poly[a].x) * (q.y - poly[a].y)) / (poly[b].y - poly[a].y) + poly[a].x) c = !c;
    }
    return c;
  };
  const niveau = s.map((a, x) => s.filter((b, y) => x !== y && dedans(a.pts[0], b.pts)).length);
  const pleins = s.map((a, x) => ({ x, forme: niveau[x] % 2 ? null : new THREE.Shape(a.pts) }));
  s.forEach((a, x) => {
    if (niveau[x] % 2 === 0) return;
    const parent = pleins.filter((b) => b.forme && b.x !== x && niveau[b.x] === niveau[x] - 1 && dedans(a.pts[0], s[b.x].pts))[0];
    parent?.forme?.holes.push(new THREE.Path(a.pts));
  });
  return pleins.flatMap((q) => (q.forme ? [q.forme] : []));
};

/** Repère de l'œil : x à droite, y en haut, z vers l'arrière, dans le repère du monument. */
export const repereOeil = (m: Merveille): THREE.Matrix4 => {
  const oeil = new THREE.Vector3(...m.oeil);
  const t = new THREE.Matrix4().lookAt(oeil, new THREE.Vector3(...m.regard), new THREE.Vector3(0, 1, 0));
  return t.setPosition(oeil);
};

export interface LettrePosee {
  mesh: THREE.Mesh;
  repos: THREE.Vector3;
  phase: number;
}

export const poserLettres = (m: Merveille, matieres: THREE.Material[]): { groupe: THREE.Group; lettres: LettrePosee[] } => {
  const groupe = new THREE.Group();
  groupe.applyMatrix4(repereOeil(m));
  const f = L / 2 / Math.tan(THREE.MathUtils.degToRad(m.champ) / 2);
  const lettres = m.lettres.map((l, i) => {
    const e = l.p / f;
    const ep = (l.e ?? Math.max(0.7, l.p * 0.022)) / e;
    const g = new THREE.ExtrudeGeometry(formes(l.d), { depth: ep, bevelEnabled: true, bevelThickness: ep * 0.07, bevelSize: 3, bevelOffset: -3, bevelSegments: 2, curveSegments: 1 });
    g.computeBoundingBox();
    const c = g.boundingBox!.getCenter(new THREE.Vector3());
    c.z = ep;
    g.translate(-c.x, -c.y, -c.z);
    // Le devant exactement à la distance p ; l'épaisseur part vers l'arrière.
    g.scale(e, e, e);
    const mesh = new THREE.Mesh(g, matieres[m.couleur2?.lettres.includes(i) ? 1 : 0]);
    mesh.position.set((c.x - L / 2) * e, (c.y + H / 2) * e, -l.p);
    mesh.name = l.c;
    groupe.add(mesh);
    return { mesh, repos: mesh.position.clone(), phase: i * 1.7 };
  });
  return { groupe, lettres };
};
