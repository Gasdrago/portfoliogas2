import { clamp, lerp, smooth } from '../recit/outils';
import { SIGNES, type Nom } from './traits';

/**
 * Les écrans du losange. Tout est dessiné en millimètres, à l'échelle de
 * l'objet (82 × 104), centré, y vers le bas : un signe, un chiffre au plus.
 */
export type Face =
  | 'veille' | 'ecoute' | 'direction' | 'appel' | 'detour' | 'arrivee' | 'recharge' | 'musique' | 'pluie' | 'oui' | 'non' | 'coupe';

export const L = 41;
export const H = 52;
const POLICE = '"Red Hat Display Variable", "Helvetica Neue", Arial, sans-serif';
type G = CanvasRenderingContext2D;
type P = [number, number];

/** Losange aux pointes adoucies. */
export const contour = (g: G, l = L, h = H, r = 7): void => {
  const p: P[] = [[l, 0], [0, h], [-l, 0], [0, -h]];
  g.beginPath();
  p.forEach(([x, y], i) => {
    const vers = (q: P): P => {
      const [dx, dy] = [q[0] - x, q[1] - y];
      const k = r / Math.hypot(dx, dy);
      return [x + dx * k, y + dy * k];
    };
    const [a, b] = [vers(p[(i + 3) % 4]), vers(p[(i + 1) % 4])];
    if (i) g.lineTo(...a);
    else g.moveTo(...a);
    g.quadraticCurveTo(x, y, ...b);
  });
  g.closePath();
};

/** Un trait qui se dessine : `u` de 0 à 1. */
const trait = (g: G, pts: P[], e: number, u = 1, coins: CanvasLineJoin = 'miter') => {
  if (u <= 0) return;
  g.lineWidth = e;
  g.lineJoin = coins;
  g.lineCap = 'butt';
  if (u < 1) {
    let l = 0;
    for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    g.setLineDash([l * u, l * 2]);
  }
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  g.setLineDash([]);
};

const signe = (g: G, nom: Nom, y: number, r: number, u: number) => {
  const s = SIGNES[nom];
  s.traits.forEach((t, i) => trait(g, t.map(([a, b]) => [a * r, y + b * r] as P), s.e * r, smooth(u, i * 0.12, 0.7 + i * 0.1)));
};

const texte = (g: G, t: string, y: number, taille: number, u: number, graisse = 500) => {
  const a = smooth(u, 0.35, 0.9);
  if (a <= 0) return;
  const avant = g.globalAlpha;
  g.globalAlpha = avant * a;
  g.font = `${graisse} ${taille}px ${POLICE}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  if ('letterSpacing' in g) g.letterSpacing = `${-taille * 0.025}px`;
  g.fillText(t, 0, y + (1 - a) * 2);
  g.globalAlpha = avant;
};

/** Le pourtour : deux traits qui partent du haut et se rejoignent en bas. */
const pourtour = (g: G, part: number, alpha = 1) => {
  const [l, h, r] = [L - 4.6, H - 5.9, 5.2];
  const avant = g.globalAlpha;
  const k = r / Math.hypot(l, h);
  for (const c of [-1, 1]) {
    // Demi-pourtour : les trois pointes arrondies de la même façon que l'objet.
    const pts: P[] = [];
    const coin = (a: P, m: P, b: P, de: number, vers: number) => {
      for (let i = 0; i <= 10; i++) {
        const v = de + ((vers - de) * i) / 10;
        const [q0, q1, q2] = [(1 - v) ** 2, 2 * v * (1 - v), v * v];
        pts.push([c * (q0 * a[0] + q1 * m[0] + q2 * b[0]), q0 * a[1] + q1 * m[1] + q2 * b[1]]);
      }
    };
    const [x, y] = [l * k, h * k];
    coin([-x, y - h], [0, -h], [x, y - h], 0.5, 1);
    coin([l - x, -y], [l, 0], [l - x, y], 0, 1);
    coin([x, h - y], [0, h], [-x, h - y], 0, 0.5);
    g.globalAlpha = avant * alpha * 0.2;
    trait(g, pts, 0.7, 1, 'round');
    g.globalAlpha = avant * alpha;
    trait(g, pts, 1.1, part, 'round');
  }
  g.globalAlpha = avant;
};

export interface Vue {
  /** Apparition du dessin, de 0 à 1. */
  u?: number;
  /** Temps qui passe, en secondes. */
  t?: number;
  /** Part allumée du pourtour ; absente, pas de pourtour. */
  part?: number;
  /** Volume, ou charge à atteindre, de 0 à 1. */
  niveau?: number;
  /** Le détour part de l'autre côté. */
  miroir?: boolean;
  /** Remplace le chiffre ou le mot affiché. */
  mot?: string;
}

/** Dessine une face, en blanc, dans un repère en millimètres. */
export const peindre = (g: G, face: Face, { u = 1, t = 0, part, mot, niveau, miroir }: Vue = {}): void => {
  g.strokeStyle = g.fillStyle = '#fff';
  if (part !== undefined) pourtour(g, part, smooth(u, 0, 0.5));
  switch (face) {
    case 'veille': {
      for (const x of [-4.4, 4.4]) trait(g, [[x, -4.6 * u], [x, 4.6 * u]], 3.6);
      break;
    }
    case 'ecoute':
      for (const k of [-1, 1]) {
        const pts: P[] = [];
        for (let i = 0; i <= 60; i++) {
          const x = i / 30 - 1;
          const enveloppe = Math.cos((x * Math.PI) / 2) ** 2;
          const voix = 0.55 + 0.45 * Math.sin(t * 3.1) * Math.sin(t * 1.7 + 1);
          pts.push([x * 25 * lerp(0.3, 1, u), k * 3.7 + Math.sin(x * 7 - t * 5) * 8.5 * enveloppe * voix * u]);
        }
        trait(g, pts, 2.5, 1, 'round');
      }
      break;
    case 'direction': {
      const y = -15;
      trait(g, [[-11, y + 13.5], [-11, y - 6.4], [5, y - 6.4]], 2.9, smooth(u, 0, 0.7));
      trait(g, [[-5.4, y + 13.5], [-5.4, y - 0.8], [5, y - 0.8]], 2.9, smooth(u, 0.1, 0.8));
      trait(g, [[4.2, y - 14.2], [14.2, y - 3.6], [4.2, y + 7]], 2.9, smooth(u, 0.4, 1));
      texte(g, mot ?? '300 m', 18.5, 14, u);
      break;
    }
    case 'appel':
      signe(g, 'appel', -14, 18, u);
      texte(g, mot ?? 'Camille', 17.5, 11.5, u);
      break;
    case 'detour':
      g.save();
      if (miroir) g.scale(-1, 1);
      signe(g, 'proposition', -13, 22, u);
      g.restore();
      texte(g, mot ?? '+3 min', 17.5, 12, u);
      break;
    case 'arrivee': {
      const y = -17;
      const goutte: P[] = [[0, y + 15]];
      for (let i = 0; i <= 40; i++) {
        const a = ((142 + (256 * i) / 40) * Math.PI) / 180;
        goutte.push([Math.cos(a) * 10, y + Math.sin(a) * 10]);
      }
      goutte.push([0, y + 15], [-1.4, y + 13.1]);
      trait(g, goutte, 2.8, u);
      const rond: P[] = [];
      for (let i = 0; i <= 32; i++) rond.push([Math.cos((i / 30) * Math.PI * 2) * 3.3, y + Math.sin((i / 30) * Math.PI * 2) * 3.3]);
      trait(g, rond, 2.4, smooth(u, 0.4, 1), 'round');
      texte(g, mot ?? '18:45', 19, 15, u);
      break;
    }
    case 'recharge': {
      const batterie = 0.18 * smooth(u, 0.1, 0.9);
      const a = g.globalAlpha;
      for (let y = 40; y >= -40; y -= 4) {
        if (y > -10 && y < 10) continue;
        const x = (L - 6) * (1 - Math.abs(y) / (H - 6));
        const n = (40 - y) / 80;
        g.globalAlpha = a * (n <= batterie ? 1 : n <= (niveau ?? 0) + 0.01 ? 0.62 * u : 0.2 * u);
        trait(g, [[-x, y], [x, y]], 1.7);
      }
      g.globalAlpha = a;
      texte(g, mot ?? '18 %', 6.2, 17, u);
      break;
    }
    case 'musique':
      for (let i = -2; i <= 2; i++) {
        const y = mot ? -9 : 0;
        const h = (6 + 11 * Math.abs(Math.sin(t * (1.9 + i * 0.23) + i * 1.7))) * u * (1 - Math.abs(i) * 0.16) * lerp(0.35, 1, niveau ?? 1);
        for (const d of [-1.9, 1.9]) trait(g, [[i * 10 + d, y - h], [i * 10 + d, y + h]], 2.1);
      }
      if (mot) texte(g, mot, 21, 13, u);
      break;
    case 'pluie': {
      const a = g.globalAlpha;
      for (let i = -1; i <= 1; i++)
        for (let j = 0; j < 2; j++) {
          const q = (((t * 0.55 + i * 0.37 + j * 0.5) % 1) + 1) % 1;
          const [x, y] = [i * 11 - (q - 0.5) * 8, -30 + q * 24];
          g.globalAlpha = a * smooth(q, 0, 0.25) * (1 - smooth(q, 0.75, 1));
          for (const d of [-2, 2]) trait(g, [[x + d + 1.6, y - 4.6], [x + d - 1.6, y + 4.6]], 2.2, u);
        }
      g.globalAlpha = a;
      texte(g, mot ?? '10 min', 18, 12.5, u);
      break;
    }
    case 'oui':
      signe(g, 'oui', 0, 23, u);
      break;
    case 'non':
      signe(g, 'non', 0, 21, u);
      break;
  }
};

/** Le verre noir vu de face : une lueur en haut, une arête claire. */
export const verre = (g: G): void => {
  contour(g);
  g.fillStyle = '#6f6f72';
  g.fill();
  contour(g, L - 0.55, H - 0.7, 6.7);
  g.fillStyle = '#050505';
  g.fill();
  const d = g.createLinearGradient(-14, -H, 10, H * 0.45);
  d.addColorStop(0, '#3b3b3e');
  d.addColorStop(0.55, '#141415');
  d.addColorStop(1, '#070707');
  contour(g, L - 1.5, H - 1.9, 6.2);
  g.fillStyle = d;
  g.fill();
};

/** Prépare un canvas dont le losange tient en hauteur ; renvoie l'échelle, en pixels par millimètre. */
export const cadrer = (canvas: HTMLCanvasElement, marge = 0.5): { g: G; k: number } | null => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  if (!w || !h) return null;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const g = canvas.getContext('2d')!;
  const k = Math.min(w / (2 * L + 2 * marge), h / (2 * H + 2 * marge)) * dpr;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2);
  return { g, k };
};

/** Les chiffres du losange attendent leur police. */
export const police = (): Promise<unknown> => document.fonts.load(`500 40px ${POLICE}`, '0123456789').catch(() => null);

/**
 * Un losange qui passe d'une face à l'autre : l'ancienne s'éteint, la nouvelle
 * se trace. À appeler à chaque image avec le temps écoulé.
 */
export const enchainement = (depart: Face = 'veille') => {
  let face = depart;
  let vue: Vue = {};
  let avant: { face: Face; vue: Vue } | null = null;
  let age = 9;
  let mot: string | undefined;
  let part: number | undefined;
  return {
    get face() {
      return face;
    },
    /** Retrace la face en cours : morceau suivant, autre route. */
    retracer() {
      avant = { face, vue };
      age = 0;
    },
    vers(f: Face, v: Vue = {}) {
      if (f !== face) {
        avant = { face, vue };
        age = 0;
      }
      face = f;
      vue = v;
    },
    /** Vrai si l'image doit changer : signe en cours de tracé, face animée, chiffre ou pourtour modifiés. */
    get vivant() {
      return age < 1 || face === 'ecoute' || face === 'musique' || face === 'pluie' || vue.mot !== mot || Math.abs((vue.part ?? -1) - (part ?? -1)) > 0.004;
    },
    peindre(g: G, dt: number, t: number) {
      age += dt;
      mot = vue.mot;
      part = vue.part;
      const sortie = clamp(1 - age / 0.22);
      const a = g.globalAlpha;
      if (avant && sortie > 0) {
        g.globalAlpha = a * sortie;
        peindre(g, avant.face, { ...avant.vue, t });
        g.globalAlpha = a;
      }
      peindre(g, face, { ...vue, t, u: clamp((age - 0.12) / 0.75) });
    },
  };
};
