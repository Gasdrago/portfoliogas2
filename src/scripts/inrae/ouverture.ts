import { VARIANTES, hash, stamp } from './dessin';
import { ajuster, avancement, boucle, clamp, distRect, lerp, palier, pointeur, smooth, type Rect } from './outils';

/**
 * Ouverture : un champ de salades, désherbé autour du titre. Au défilement,
 * les salades quittent leurs rangs et écrivent « non. ».
 */
interface Plant {
  x: number;
  y: number;
  mx: number;
  my: number;
  mot: boolean;
  v: number;
  rot: number;
  retard: number;
  libre: number;
}

const MOT = 'non.';

const pointsDuMot = async (w: number, h: number, max: number) => {
  const c = document.createElement('canvas');
  const e = 0.5;
  c.width = Math.round(w * e);
  c.height = Math.round(h * e);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const police = (px: number) => `700 ${px}px "Instrument Sans Variable", "Helvetica Neue", Arial, sans-serif`;
  await document.fonts.load(police(100), MOT).catch(() => undefined);
  g.font = police(100);
  const m = g.measureText(MOT);
  const px = Math.min((c.width * 0.86 * 100) / m.width, (c.height * 0.66 * 100) / 58);
  g.font = police(px);
  g.textAlign = 'center';
  g.fillStyle = '#000';
  // Hauteur d'x ≈ 0,52 em : le mot est centré optiquement, un peu au-dessus du milieu.
  g.fillText(MOT, c.width / 2, c.height * 0.45 + px * 0.26);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const plein = (x: number, y: number) => data[(Math.round(y) * c.width + Math.round(x)) * 4 + 3] > 120;
  const semer = (pas: number) => {
    const pts: { x: number; y: number }[] = [];
    let rang = 0;
    for (let y = pas / 2; y < c.height - 1; y += pas * 0.87, rang++)
      for (let x = (rang % 2) * (pas / 2); x < c.width - 1; x += pas) if (plein(x, y)) pts.push({ x: x / e, y: y / e });
    return pts;
  };
  let a = 3;
  let b = 60;
  for (let i = 0; i < 14; i++) {
    const pas = (a + b) / 2;
    if (semer(pas).length > max) a = pas;
    else b = pas;
  }
  return { pts: semer(b), pas: b / e };
};

export const initOuverture = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-ouv]');
  if (!piste) return;
  const scene = piste.querySelector<HTMLElement>('[data-ouv-scene]')!;
  const canvas = scene.querySelector('canvas')!;
  const copie = scene.querySelector<HTMLElement>('[data-ouv-copie]')!;
  const refus = scene.querySelector<HTMLElement>('[data-ouv-refus]')!;
  const souris = pointeur(scene);

  let plants: Plant[] = [];
  let cell = 50;
  let pasMot = 28;
  let L = 0;
  let version = 0;
  let pousse = 0;

  const composer = async () => {
    const v = ++version;
    const { w, h } = ajuster(canvas);
    if (!w || !h) return;
    L = w;
    const nombre = clamp((w * h) / 1900, 330, 760);
    cell = Math.sqrt((w * h) / nombre);
    const zones: Rect[] = [];
    const o = scene.getBoundingClientRect();
    scene.querySelectorAll<HTMLElement>('[data-libre]').forEach((el) => {
      for (const r of el.getClientRects()) {
        const jeu = Math.min(r.height * 0.14, 16);
        zones.push({ x: r.left - o.left, y: r.top - o.top + jeu, w: r.width, h: r.height - 2 * jeu });
      }
    });
    // Le menu du site reste lisible : le haut du champ est désherbé.
    zones.push({ x: 0, y: 0, w, h: 56 });
    const colonnes = Math.ceil(w / cell) + 1;
    const lignes = Math.ceil(h / cell) + 1;
    const suite: Plant[] = [];
    for (let i = 0; i < colonnes; i++)
      for (let j = 0; j < lignes; j++) {
        const x = (i + 0.35) * cell + (hash(i, j) - 0.5) * cell * 0.12;
        const y = (j + 0.4) * cell + (hash(j, i, 2) - 0.5) * cell * 0.16;
        const d = Math.min(...zones.map((z) => distRect(x, y, z)), 999);
        suite.push({
          x,
          y,
          mx: 0,
          my: 0,
          mot: false,
          v: Math.floor(hash(i, j, 3) * VARIANTES),
          rot: hash(i, j, 4) * 6.28,
          retard: 0,
          libre: smooth(d, cell * 0.52, cell * 0.74),
        });
      }
    const { pts, pas } = await pointsDuMot(w, h, suite.length);
    if (v !== version) return;
    pasMot = pas;
    // Chaque salade rejoint une place proche : tri par colonnes, puis en hauteur.
    const trier = <T extends { x: number; y: number }>(l: T[], paquet: number) => {
      const s = [...l].sort((p, q) => p.x - q.x);
      const out: T[] = [];
      for (let i = 0; i < s.length; i += paquet) out.push(...s.slice(i, i + paquet).sort((p, q) => p.y - q.y));
      return out;
    };
    const choisis = suite
      .map((p, i) => ({ p, k: hash(i, 7) }))
      .sort((a, b) => a.k - b.k)
      .slice(0, pts.length)
      .map((o2) => o2.p);
    const paquet = Math.max(6, Math.round(Math.sqrt(pts.length)));
    const cibles = trier(pts, paquet);
    trier(choisis, paquet).forEach((p, i) => {
      p.mot = true;
      p.mx = cibles[i].x;
      p.my = cibles[i].y;
      p.retard = hash(i, 9) * 0.45;
    });
    plants = suite;
    b.redessiner();
  };

  const dessiner = (dt: number, t: number) => {
    const { w, h, g, dpr } = ajuster(canvas);
    if (Math.abs(w - L) > 1) void composer();
    g.clearRect(0, 0, w, h);
    souris.avancer(dt);
    pousse = b.fixe ? 1 : Math.min(1, pousse + dt / 1.5);
    const p = b.fixe ? 0 : avancement(piste);

    const ouvre = smooth(p, 0.02, 0.2);
    const mot = clamp((p - 0.22) / 0.4);
    copie.style.opacity = String(1 - smooth(p, 0.02, 0.13));
    copie.style.visibility = p > 0.14 ? 'hidden' : '';
    const dit = smooth(p, 0.6, 0.7);
    refus.style.opacity = b.fixe ? '' : String(dit);
    refus.style.transform = b.fixe ? '' : `translateY(${(1 - dit) * 24}px)`;

    // Planches de culture
    const sol = 1 - smooth(mot, 0, 0.6);
    if (sol > 0) {
      g.fillStyle = `rgb(9 38 38 / ${0.42 * sol})`;
      for (let x = cell * 0.35; x < w + cell; x += cell) g.fillRect(x - cell * 0.32, 0, cell * 0.64, h);
    }

    for (let i = 0; i < plants.length; i++) {
      const q = plants[i];
      const naissance = smooth(pousse * 1.9 - (1 - q.y / h) * 0.7 - hash(i, 5) * 0.25, 0, 0.45);
      const m = q.mot ? smooth(mot, q.retard, q.retard + 0.55) : 0;
      let taille = cell * 0.98 * Math.max(q.libre, ouvre) * naissance;
      if (q.mot) taille = lerp(taille, pasMot * 1.32, m);
      else taille *= 1 - smooth(mot, 0.05, 0.4);
      // Pas de miettes au bord des lettres.
      if (taille < cell * (m > 0 ? 0.16 : 0.34) * Math.min(1, naissance + 0.01)) continue;
      // Trajet légèrement courbe entre le rang et la lettre
      const arc = Math.sin(m * Math.PI) * 60 * (hash(i, 11) - 0.5);
      let x = lerp(q.x, q.mx, m) + arc;
      let y = lerp(q.y, q.my, m) - Math.sin(m * Math.PI) * 40 * hash(i, 12);
      const dx = x - souris.p.x;
      const dy = y - souris.p.y;
      const d = Math.hypot(dx, dy) || 1;
      const R = 130;
      let penche = 0;
      if (d < R && souris.p.force > 0.01) {
        const f = (1 - d / R) ** 2 * souris.p.force;
        x += (dx / d) * f * 46;
        y += (dy / d) * f * 46;
        penche = f * 0.7;
        taille *= 1 - f * 0.25;
      }
      g.save();
      g.translate(x, y);
      g.rotate(q.rot + Math.sin(t * 0.8 + q.x * 0.01 + q.y * 0.006) * 0.05 + m * 1.4 + penche);
      g.drawImage(stamp('salade', q.v, palier(taille * dpr)), -taille / 2, -taille / 2, taille, taille);
      g.restore();
    }
  };

  const b = boucle(scene, dessiner);
  void composer();
  void document.fonts.ready.then(composer);
  let attente = 0;
  window.addEventListener('resize', () => {
    clearTimeout(attente);
    attente = window.setTimeout(composer, 120);
  });
};
