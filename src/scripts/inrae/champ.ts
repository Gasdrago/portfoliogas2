import type { Tech } from './catalogue';
import { hash, poser, surImage, type Plante } from './dessin';
import { scene as sceneUrl } from './scenes';
import { ajuster, boucle, clamp, distRect, lerp, pointeur, smooth, type Rect } from '../recit/outils';

/**
 * Le champ de la solution : vu du ciel, il se replante selon l'activité,
 * change d'échelle avec la surface, et montre l'effet d'une technologie,
 * sans puis avec.
 */
export interface Etat {
  plante: Plante;
  ha: number;
  tech: Tech | null;
  avec: boolean;
}

export interface Zones {
  /** Zone désherbée (texte). */
  texte: Rect;
  /** Zone cachée par l'interface. */
  ecran: Rect;
  /** Zone visible où passe la machine. */
  libre: Rect;
  /** Rangs horizontaux (petits écrans). */
  couche: boolean;
}

const forme: Record<Plante, { pas: number; taille: number; jeu: number; tourne: number }> = {
  salade: { pas: 0.98, taille: 1.04, jeu: 0.1, tourne: 0.5 },
  ble: { pas: 0.6, taille: 1.3, jeu: 0.3, tourne: 0.4 },
  vigne: { pas: 0.8, taille: 1.05, jeu: 0.08, tourne: 0.12 },
  herbe: { pas: 1.5, taille: 1, jeu: 1.2, tourne: 0.6 },
};

interface Vache {
  x: number;
  y: number;
  a: number;
  bx: number;
  by: number;
}

export const creerChamp = (scene: HTMLElement, canvas: HTMLCanvasElement, zones: () => Zones) => {
  const etat: Etat = { plante: 'salade', ha: 12, tech: null, avec: false };
  const souris = pointeur(scene);
  let ancienne: Plante = 'salade';
  let onde = 1;
  let cell = 0;
  let derive = 1;
  let presence = 0;
  let affichee: Tech | null = null;
  let tete = 0;
  let pause = 0;
  let vaches: Vache[] = [];
  let cle = '';
  const sols = (['sol-terre', 'sol-pre'] as const).map((nom) => {
    const im = new Image();
    im.src = sceneUrl(nom);
    return im;
  });

  /** Sol photographié, cadré comme `object-fit: cover`. */
  const etaler = (g: CanvasRenderingContext2D, im: HTMLImageElement, w: number, h: number, a: number) => {
    if (a < 0.01 || !im.complete || !im.naturalWidth) return;
    const k = Math.max(w / im.naturalWidth, h / im.naturalHeight);
    g.globalAlpha = a;
    g.drawImage(im, (w - im.naturalWidth * k) / 2, (h - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k);
    g.globalAlpha = 1;
  };

  const maille = (ha: number, w: number) => {
    const k = clamp(Math.log10(Math.max(1, ha)) / 3);
    const petit = w < 768;
    return lerp(petit ? 72 : 104, petit ? 20 : 27, Math.pow(k, 0.8));
  };

  const dessiner = (dt: number, t: number) => {
    const { w, h, g, dpr } = ajuster(canvas);
    if (!w || !h) return;
    g.clearRect(0, 0, w, h);
    const fixe = dt === 0;
    const z = zones();
    const vers = maille(etat.ha, w);
    cell = !cell || fixe ? vers : lerp(cell, vers, 1 - Math.exp(-dt * 5));
    onde = fixe ? 1 : Math.min(1, onde + dt / 1.1);
    derive = fixe ? (etat.avec ? 0 : 1) : lerp(derive, etat.avec ? 0 : 1, 1 - Math.exp(-dt * 5));
    souris.avancer(dt);

    // La technologie affichée change une fois l'ancienne sortie du champ.
    if (affichee?.id !== etat.tech?.id) {
      presence = fixe ? 0 : Math.max(0, presence - dt * 4);
      if (presence === 0) {
        affichee = etat.tech;
        tete = 0;
      }
    } else if (affichee) presence = fixe ? 1 : Math.min(1, presence + dt * 2.5);
    const effet = affichee?.effet;

    const long = z.couche ? w : h;
    const travers = z.couche ? h : w;
    const axe = z.couche ? z.libre.y + z.libre.h / 2 : z.libre.x + z.libre.w / 2;
    const place = (a: number, c: number): [number, number] => (z.couche ? [a, c] : [c, h - a]);

    // Passage d'une machine le long de l'axe
    const mobile = effet === 'passage' || effet === 'eau';
    const marge = cell * 2.4;
    const vitesse = (long + 2 * marge) / 8;
    if (fixe) tete = long * 0.62;
    else if (mobile && presence > 0) {
      if (tete > long + 2 * marge) {
        pause += dt;
        if (pause > 0.7) {
          tete = 0;
          pause = 0;
        }
      } else tete += dt * vitesse;
    }
    const front = tete - marge;
    const efface = smooth(pause, 0.1, 0.7);
    const amp = effet === 'passage' ? derive : 0;
    const route = (a: number) =>
      axe + amp * cell * (0.8 * Math.sin(a / (cell * 1.9)) + 0.28 * Math.sin(a / (cell * 0.83) + 1.3));

    const vert = etat.plante === 'herbe' ? onde : ancienne === 'herbe' && onde < 1 ? 1 - onde : 0;
    etaler(g, sols[0], w, h, 1);
    etaler(g, sols[1], w, h, vert);

    // Planches de culture
    if (etat.plante !== 'herbe' || onde < 1) {
      const f = etat.plante === 'herbe' ? 1 - onde : ancienne === 'herbe' ? onde : 1;
      g.fillStyle = `rgb(18 10 5 / ${0.34 * f})`;
      for (let k = Math.floor(-axe / cell); axe + (k - 1) * cell < travers; k++) {
        const c = axe + k * cell - cell * 0.32;
        if (z.couche) g.fillRect(0, c, w, cell * 0.64);
        else g.fillRect(c, 0, cell * 0.64, h);
      }
    }

    const centre = { x: z.ecran.x + z.ecran.w / 2, y: z.ecran.y + z.ecran.h / 2 };
    const rMax = Math.hypot(Math.max(centre.x, w - centre.x), Math.max(centre.y, h - centre.y)) + 160;
    const rOnde = (1 - (1 - onde) ** 2) * rMax;

    const posteT = z.couche ? Math.min(z.libre.h * 0.8, 120) : clamp(cell * 2.4, 96, 190);
    const poste = place(long * (z.couche ? 0.5 : 0.56), axe);
    const fixePoste = affichee && !mobile && affichee.id !== 'collier' && presence > 0;

    const rangee = (plante: Plante, sens: 1 | -1) => {
      const f = forme[plante];
      const pas = cell * f.pas;
      const kMin = Math.floor(-axe / cell) - 1;
      const kMax = Math.ceil((travers - axe) / cell) + 1;
      const jMax = Math.ceil(long / pas) + 1;
      for (let k = kMin; k <= kMax; k++)
        for (let j = -1; j <= jMax; j++) {
          const h1 = hash(k, j);
          const h2 = hash(j, k, 3);
          const c = axe + k * cell + (h1 - 0.5) * cell * f.jeu;
          const a = (j + 0.5) * pas + (h2 - 0.5) * pas * f.jeu;
          let [x, y] = place(a, c);
          const e = z.ecran;
          if (x > e.x + cell && x < e.x + e.w - cell && y > e.y + cell && y < e.y + e.h - cell) continue;

          let s = cell * f.taille * smooth(distRect(x, y, z.texte), cell * 0.42, cell * 0.8);
          if (onde < 1) {
            const d = Math.hypot(x - centre.x, y - centre.y);
            const dedans = smooth(rOnde - d, 0, 120);
            s *= sens === 1 ? dedans : 1 - smooth(rOnde - d, -60, 40);
          }
          if (fixePoste) s *= smooth(Math.hypot(x - poste[0], y - poste[1]), posteT * 0.42, posteT * 0.62);
          if (s < cell * f.taille * 0.2) continue;

          let alpha = 1;
          let rot = h1 * f.tourne + Math.sin(t * 0.9 + x * 0.012 + y * 0.008) * 0.05;
          if (z.couche && plante !== 'salade' && plante !== 'herbe') rot += Math.PI / 2;

          if (effet === 'passage' && a < front) {
            // Les roues couchent ce qui se trouve sous elles.
            const e2 = Math.abs(c - route(a)) / cell;
            const roule = smooth(e2, 0.24, 0.36) * (1 - smooth(e2, 0.72, 0.86)) * presence * (1 - efface);
            s *= 1 - 0.5 * roule;
            alpha = 1 - 0.55 * roule;
            rot += roule * 1.2;
          } else if (effet === 'eau') {
            const soif = h2 < 0.28;
            const arrose = a < front ? 1 - efface : 0;
            const recu = soif ? arrose : arrose * derive;
            if (recu > 0.02 && presence > 0) {
              g.fillStyle = `rgb(96 190 236 / ${0.55 * recu * presence})`;
              g.beginPath();
              g.ellipse(x, y + s * 0.06, s * 0.58, s * 0.54, 0, 0, 6.2832);
              g.fill();
            }
            if (soif) {
              const sec = (1 - arrose) * presence;
              s *= 1 - 0.38 * sec;
              alpha = 1 - 0.45 * sec;
            }
          }

          const dx = x - souris.p.x;
          const dy = y - souris.p.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 110 && souris.p.force > 0.01) {
            const p = (1 - d / 110) ** 2 * souris.p.force;
            x += (dx / d) * p * 30;
            y += (dy / d) * p * 30;
            rot += p * 0.6;
          }

          g.globalAlpha = alpha;
          const co = Math.cos(rot) * dpr;
          const si = Math.sin(rot) * dpr;
          g.setTransform(co, si, -si, co, x * dpr, y * dpr);
          // Une salade rouge de temps en temps.
          poser(g, plante, h1 > 0.96 ? 7 : Math.floor(h2 * 7), s, dpr);
          g.setTransform(dpr, 0, 0, dpr, 0, 0);
          g.globalAlpha = 1;

          // Alerte : quelques endroits seulement, signalés.
          if (effet === 'alerte' && affichee?.id !== 'collier' && h1 * 97 % 1 < clamp(0.05 * (cell / 60), 0.022, 0.07)) {
            anneau(x, y, cell * 0.72, t + h2 * 3, (1 - derive) * presence);
          }
        }
    };

    const anneau = (x: number, y: number, r: number, tt: number, a: number) => {
      if (a < 0.02) return;
      const p = (tt * 0.7) % 1;
      g.lineWidth = Math.max(2, r * 0.09);
      g.strokeStyle = `rgb(255 198 41 / ${a})`;
      g.beginPath();
      g.arc(x, y, r * 0.86, 0, 6.2832);
      g.stroke();
      g.strokeStyle = `rgb(255 198 41 / ${a * (1 - p)})`;
      g.beginPath();
      g.arc(x, y, r * (0.86 + p * 0.7), 0, 6.2832);
      g.stroke();
    };

    // Traces de roues
    if (effet === 'passage' && presence > 0 && front > 0) {
      g.lineCap = 'butt';
      g.lineWidth = Math.max(3, cell * 0.2);
      g.strokeStyle = `rgb(12 7 4 / ${0.6 * presence * (1 - efface)})`;
      g.setLineDash([Math.max(3, cell * 0.09), Math.max(2, cell * 0.06)]);
      for (const c of [-1, 1]) {
        g.beginPath();
        for (let a = 0; a <= Math.min(front, long); a += Math.max(6, cell * 0.15)) g.lineTo(...place(a, route(a) + c * cell * 0.56));
        g.stroke();
      }
      g.setLineDash([]);
    }

    if (onde < 1 && ancienne !== etat.plante) rangee(ancienne, -1);
    rangee(etat.plante, 1);

    // Troupeau
    const n = clamp((etat.plante === 'herbe' ? onde : 0) + (ancienne === 'herbe' && onde < 1 ? 1 - onde * 2 : 0));
    if (n > 0) {
      const k = `${Math.round(z.libre.x)}-${Math.round(z.libre.w)}-${Math.round(z.libre.h)}`;
      const cols = z.couche ? 5 : 2;
      const lignes = z.couche ? 2 : 5;
      if (k !== cle) {
        cle = k;
        vaches = Array.from({ length: cols * lignes }, (_, i) => {
          const bx = z.libre.x + ((i % cols) + 0.5 + (hash(i, 1) - 0.5) * 0.5) * (z.libre.w / cols);
          const by = z.libre.y + (Math.floor(i / cols) + 0.5 + (hash(i, 2) - 0.5) * 0.4) * (z.libre.h / lignes);
          return { x: bx, y: by, bx, by, a: hash(i, 3) * 6.28 };
        });
      }
      const T = clamp(cell * 2.1, z.couche ? 40 : 58, z.couche ? 84 : 150);
      const robot = affichee?.id === 'traite' && presence > 0.5;
      const tour = Math.floor(t / 4.5) % vaches.length;
      vaches.forEach((v, i) => {
        let cx = v.bx + Math.sin(t * 0.13 + i * 2) * 16;
        let cy = v.by + Math.cos(t * 0.11 + i * 3) * 16;
        let droit: number | null = null;
        if (robot) {
          // Sans : la file, à heure fixe. Avec : une à la fois.
          if (!etat.avec) {
            const rang = i + 1;
            if (z.couche) {
              cx = poste[0] - posteT * 0.45 - rang * T * 0.62;
              cy = poste[1];
              droit = Math.PI / 2;
            } else {
              const col = i % 2 ? 1 : -1;
              cx = poste[0] + col * T * 0.24;
              cy = poste[1] + posteT * 0.55 + Math.ceil(rang / 2) * T * 0.72;
              droit = 0;
            }
          } else if (i === tour) {
            cx = poste[0] - (z.couche ? posteT * 0.7 : posteT * 0.12);
            cy = poste[1] + (z.couche ? 0 : posteT * 0.62);
            droit = z.couche ? Math.PI / 2 : 0;
          } else {
            const d = Math.hypot(cx - poste[0], cy - poste[1]) || 1;
            const m = posteT * 0.95;
            if (d < m) {
              cx = poste[0] + ((cx - poste[0]) / d) * m;
              cy = poste[1] + ((cy - poste[1]) / d) * m;
            }
          }
        }
        const q = fixe ? 1 : 1 - Math.exp(-dt * 1.6);
        const dx = (cx - v.x) * q;
        const dy = (cy - v.y) * q;
        v.x += dx;
        v.y += dy;
        const marche = Math.hypot(cx - v.x, cy - v.y);
        const cap = marche > 24 ? Math.atan2(dx, -dy) : (droit ?? v.a);
        const da = Math.atan2(Math.sin(cap - v.a), Math.cos(cap - v.a));
        v.a += fixe ? da : da * (1 - Math.exp(-dt * 4));
        const alerte = affichee?.id === 'collier' && i === (z.couche ? 7 : 4);
        if (alerte) anneau(v.x, v.y, T * 0.62, t, (1 - derive) * presence);
        g.save();
        g.translate(v.x, v.y);
        g.rotate(v.a + Math.sin(t * 1.4 + i) * 0.03);
        const s = T * n;
        const nom = affichee?.id === 'collier' && presence > 0.5 && etat.avec ? 'collier' : 'vache';
        poser(g, nom, nom === 'collier' ? 0 : i % 3, s, dpr);
        g.restore();
      });
    } else cle = '';

    // Machine
    if (affichee && presence > 0) {
      if (mobile) {
        const a = front;
        const c = effet === 'passage' ? route(a) : axe;
        const [x, y] = place(a, c);
        const M =
          effet === 'eau'
            ? clamp(cell * 5, 120, (z.couche ? z.libre.h : z.libre.w) * 0.96)
            : Math.max(cell * 2.15, z.couche ? 44 : 62);
        const pente = effet === 'passage' ? Math.atan((route(a + 4) - route(a - 4)) / 8) : 0;
        if (effet === 'passage' && derive < 0.5) {
          // Ligne lue par la caméra
          const visible = (1 - derive * 2) * presence;
          const portee = Math.max(cell * 2.6, 110);
          g.beginPath();
          g.moveTo(...place(a + M * 0.46, axe));
          g.lineTo(...place(a + M * 0.46 + portee, axe));
          g.strokeStyle = `rgb(15 43 44 / ${visible})`;
          g.lineWidth = 8;
          g.stroke();
          g.strokeStyle = `rgb(255 198 41 / ${visible})`;
          g.lineWidth = 3;
          g.setLineDash([10, 8]);
          g.lineDashOffset = -t * 40;
          g.stroke();
          g.setLineDash([]);
        }
        g.save();
        g.globalAlpha = presence;
        g.translate(x, y);
        g.rotate((z.couche ? Math.PI / 2 : 0) + pente);
        // Sans la technologie, c'est l'ancien tracteur qui passe.
        const nom = effet === 'passage' && derive > 0.5 ? 'ancien' : affichee.id;
        poser(g, nom, 0, M, dpr);
        g.restore();
      } else if (affichee.id !== 'collier') {
        // Sans : l'étable à la place du robot ; pas de capteur ni de station.
        const traite = affichee.id === 'traite';
        const la = traite ? presence : presence * (1 - derive);
        const M = posteT * (0.6 + 0.4 * (1 - (1 - la) ** 3)) * (traite ? 1.15 : 1);
        g.save();
        g.globalAlpha = la;
        g.translate(poste[0], poste[1]);
        poser(g, traite && derive > 0.5 ? 'etable' : affichee.id, 0, M, dpr);
        g.restore();
        if (!traite) {
          const p = (t * 0.35) % 1;
          g.strokeStyle = `rgb(255 198 41 / ${(1 - p) * 0.6 * (1 - derive) * presence})`;
          g.lineWidth = 2.5;
          g.beginPath();
          g.arc(poste[0], poste[1], posteT * (0.5 + p * 2.4), 0, 6.2832);
          g.stroke();
        }
      }
    }
  };

  const b = boucle(scene, dessiner);
  window.addEventListener('resize', b.redessiner);
  surImage(b.redessiner);
  sols.forEach((im) => im.addEventListener('load', b.redessiner));

  return {
    regler(suite: Partial<Etat>) {
      if (suite.plante && suite.plante !== etat.plante) {
        ancienne = etat.plante;
        onde = 0;
      }
      Object.assign(etat, suite);
      b.redessiner();
    },
  };
};
