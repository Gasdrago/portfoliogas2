import * as THREE from 'three';
import { ICONES, QUI, type Action, type Plan } from './deplier';

/** Les volets d'un pli : la lettre, puis une feuille par action. */
export const V_W = 2.5;
export const V_H = 0.95;
const PX = 1280;
const PY = Math.round((PX * V_H) / V_W);
const ENCRE = '#10131c';

const couper = (g: CanvasRenderingContext2D, texte: string, large: number) => {
  const lignes = [''];
  for (const mot of texte.split(' ')) {
    const essai = `${lignes.at(-1)} ${mot}`.trim();
    if (g.measureText(essai).width > large && lignes.at(-1)) lignes.push(mot);
    else lignes[lignes.length - 1] = essai;
  }
  return lignes;
};

const icone = (g: CanvasRenderingContext2D, nom: Action['icone'], x: number, y: number, taille: number, couleur: string) => {
  g.save();
  g.translate(x, y);
  g.scale(taille / 24, taille / 24);
  g.strokeStyle = couleur;
  g.lineWidth = 1.5;
  g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D(ICONES[nom]));
  g.restore();
};

/** La lumière tombe un peu moins au creux de chaque pli. */
const ombrePli = (g: CanvasRenderingContext2D) => {
  for (const [y0, y1] of [[0, 46], [PY, PY - 46]]) {
    const d = g.createLinearGradient(0, y0, 0, y1);
    d.addColorStop(0, 'rgb(90 60 10 / 0.22)');
    d.addColorStop(1, 'rgb(90 60 10 / 0)');
    g.fillStyle = d;
    g.fillRect(0, Math.min(y0, y1), PX, 46);
  }
};

const dessinerAction = (g: CanvasRenderingContext2D, a: Action, police: string) => {
  const c = QUI[a.qui].couleur;
  g.fillStyle = a.prevu ? '#ffd0b0' : '#fffdf5';
  g.fillRect(0, 0, PX, PY);
  ombrePli(g);
  icone(g, a.icone, 60, 130, 210, c);
  g.textBaseline = 'middle';
  g.font = `750 40px ${police}`;
  const nom = QUI[a.qui].nom;
  const l = g.measureText(nom).width + 44;
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(340, 44, l, 66, 12);
  g.fill();
  g.fillStyle = '#fff';
  g.fillText(nom, 362, 79);
  if (a.prevu) {
    g.fillStyle = '#c8340b';
    g.fillText('anticipé', 340 + l + 28, 79);
  }
  g.fillStyle = ENCRE;
  let corps = 78;
  do g.font = `800 ${corps}px ${police}`;
  while (g.measureText(a.titre).width > 880 && (corps -= 3) > 40);
  g.fillText(a.titre, 340, 180);
  g.font = `500 48px ${police}`;
  couper(g, a.texte, 880).forEach((t, i) => g.fillText(t, 340, 268 + i * 62));
};

/** La phrase de l'usager, dont l'IA surligne ce qu'elle retient. */
const dessinerLettre = (g: CanvasRenderingContext2D, plan: Plan, police: string, p: number) => {
  g.fillStyle = plan.dePli ? '#0c2f8f' : '#fffefa';
  g.fillRect(0, 0, PX, PY);
  g.textBaseline = 'middle';
  if (plan.photo) {
    // Un avis de passage, photographié de travers.
    g.fillStyle = '#d9c9a3';
    g.fillRect(0, 0, PX, PY);
    g.save();
    g.translate(PX / 2, PY / 2);
    g.rotate(-0.045);
    g.fillStyle = '#fffdf2';
    g.fillRect(-520, -200, 1040, 400);
    g.fillStyle = ENCRE;
    g.font = `800 62px ${police}`;
    g.fillText('Avis de passage', -480, -140);
    g.font = `500 42px ${police}`;
    ['Votre colis n’a pas pu être remis.', 'Envoi : 6A 1234 5678 901', 'Bureau : le plus proche'].forEach((t, i) => g.fillText(t, -480, -56 + i * 70));
    g.fillStyle = ENCRE;
    for (let i = 0, x = 200; i < 34; i++) {
      const w = 3 + ((i * 7) % 4) * 2;
      g.fillRect(x, 30, w, 130);
      x += w + 4 + ((i * 5) % 3) * 2;
    }
    // Ce que l'IA repère, encadré au fil de la lecture
    g.strokeStyle = '#ff4a1c';
    g.lineWidth = 8;
    [[-494, -14, 560, 62], [-494, 54, 500, 62], [186, 16, 300, 158]].forEach(([x, y, w, h], i) => {
      if (p > (i + 0.6) / 3.2) g.strokeRect(x, y, w, h);
    });
    g.restore();
    return;
  }
  let corps = 92;
  let lignes: string[] = [];
  do {
    g.font = `700 ${corps}px ${police}`;
    lignes = couper(g, plan.demande, 1130);
  } while (lignes.length * corps * 1.24 > 400 && (corps -= 4) > 34);
  const hl = corps * 1.24;
  const y0 = PY / 2 - ((lignes.length - 1) * hl) / 2;
  let debut = 0;
  lignes.forEach((ligne, i) => {
    const deb = plan.demande.indexOf(ligne, debut);
    debut = deb + ligne.length;
    const y = y0 + i * hl;
    plan.lu.forEach(([a, b], k) => {
      const da = Math.max(a, deb);
      const db = Math.min(b, debut);
      if (db <= da) return;
      const t = Math.min(1, Math.max(0, p * plan.lu.length - k));
      const x = 72 + g.measureText(ligne.slice(0, da - deb)).width;
      g.fillStyle = '#ffb199';
      g.fillRect(x - 8, y - corps * 0.52, (g.measureText(ligne.slice(da - deb, db - deb)).width + 16) * t, corps * 1.02);
    });
    g.fillStyle = plan.dePli ? '#ffcc00' : ENCRE;
    g.fillText(ligne, 72, y);
  });
};

const geometrie = new THREE.BoxGeometry(V_W, V_H, 0.016);

export const creerFeuilles = (plan: Plan, police: string, petit: boolean) => {
  const jetables: { dispose(): void }[] = [];
  const papier = new THREE.MeshStandardMaterial({ color: '#efe7d2', roughness: 0.8 });
  jetables.push(papier);
  const k = petit ? 0.7 : 1;
  const toile = () => {
    const c = document.createElement('canvas');
    c.width = PX * k;
    c.height = PY * k;
    const g = c.getContext('2d')!;
    g.scale(k, k);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const face = new THREE.MeshStandardMaterial({
      map,
      color: '#b4b4b4',
      roughness: 1,
      envMapIntensity: 0.5,
      // Le papier garde un fond de clarté : le texte reste lisible quel que soit l'angle.
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: 0.3,
    });
    jetables.push(map, face);
    const m = new THREE.Mesh(geometrie, [papier, papier, papier, papier, face, papier]);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.visible = false;
    return { g, map, m };
  };
  const lettre = toile();
  dessinerLettre(lettre.g, plan, police, 0);
  const volets = [lettre.m];
  for (const a of plan.actions) {
    const t = toile();
    dessinerAction(t.g, a, police);
    volets.push(t.m);
  }
  let vu = 0;
  return {
    plan,
    volets,
    /** Avancée de la lecture : le surligneur suit. */
    lire(p: number) {
      const q = Math.round(p * 48) / 48;
      if (q === vu) return;
      vu = q;
      dessinerLettre(lettre.g, plan, police, q);
      lettre.map.needsUpdate = true;
    },
    liberer: () => jetables.forEach((j) => j.dispose()),
  };
};
