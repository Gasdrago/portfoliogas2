/**
 * Le langage graphique du projet : tout signe est fait de deux traits
 * parallèles, comme les pictogrammes des touches du volant. Chaque trait est
 * une ligne brisée ; deux signes se fondent l'un dans l'autre point par point.
 * Repère : x et y de -1 à 1, y vers le bas.
 */
export type Trait = [number, number][];
export interface Signe {
  traits: Trait[];
  /** Épaisseur, en unités du repère. */
  e: number;
}

export type Nom =
  | 'accueil' | 'veille' | 'prete' | 'ecoute' | 'preparation' | 'proposition' | 'confirmation' | 'refus' | 'indisponible'
  | 'oui' | 'non' | 'gauche' | 'droite' | 'onde' | 'minimal' | 'recharge' | 'appel' | 'navigation' | 'musique' | 'parole';

const arc = (cx: number, cy: number, r: number, a: number, b: number, n = 14): Trait =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a + ((b - a) * i) / n) * Math.PI) / 180;
    return [cx + Math.cos(t) * r, cy + Math.sin(t) * r];
  });
const v = (x: number, a: number, b: number): Trait => [[x, a], [x, b]];

export const SIGNES: Record<Nom, Signe> = {
  // Deux traits ouverts, un peu hauts : la boule regarde.
  accueil: { e: 0.17, traits: [v(-0.24, -0.4, 0.16), v(0.24, -0.4, 0.16)] },
  veille: { e: 0.13, traits: [v(-0.24, -0.1, 0.1), v(0.24, -0.1, 0.1)] },
  // Les deux traits s'inclinent : « j'ai quelque chose ».
  prete: { e: 0.17, traits: [[[-0.12, -0.42], [-0.34, 0.2]], [[0.36, -0.42], [0.14, 0.2]]] },
  ecoute: { e: 0.12, traits: [-0.17, 0.17].map((dy) => [[-0.56, dy], [-0.36, dy], [-0.2, dy - 0.2], [0.02, dy + 0.2], [0.22, dy - 0.2], [0.36, dy], [0.56, dy]] as Trait) },
  preparation: { e: 0.13, traits: [arc(0, 0, 0.44, -80, 60), arc(0, 0, 0.44, 100, 240)] },
  // Deux voies parallèles, dont une s'écarte.
  proposition: { e: 0.15, traits: [[[-0.2, 0.52], [-0.2, -0.5]], [[0.06, 0.52], [0.06, 0.12], [0.44, -0.26], [0.44, -0.5]]] },
  confirmation: { e: 0.14, traits: [[[-0.54, -0.06], [-0.2, 0.42], [0.28, -0.5]], [[0.04, 0.42], [0.52, -0.5]]] },
  refus: { e: 0.17, traits: [v(-0.24, -0.16, 0.16), v(0.24, -0.16, 0.16)] },
  indisponible: { e: 0.13, traits: [[[-0.42, 0], [-0.14, 0]], [[0.14, 0], [0.42, 0]]] },
  oui: { e: 0.16, traits: [[[-0.82, -0.08], [-0.32, 0.64], [0.38, -0.74]], [[0, 0.64], [0.7, -0.74]], [[-0.48, -0.08], [-0.2, 0.32]]] },
  non: { e: 0.16, traits: [[[-0.72, -0.7], [0.36, 0.7]], [[-0.4, -0.7], [0.68, 0.7]], [[0.7, -0.7], [0.3, -0.18]], [[0.38, -0.7], [0.14, -0.39]], [[-0.7, 0.7], [-0.34, 0.23]], [[-0.38, 0.7], [-0.18, 0.44]]] },
  gauche: { e: 0.17, traits: [[[0.55, -0.62], [-0.62, 0], [0.55, 0.62]], [[0.55, -0.24], [0.1, 0], [0.55, 0.24]]] },
  droite: { e: 0.17, traits: [[[-0.55, -0.62], [0.62, 0], [-0.55, 0.62]], [[-0.55, -0.24], [-0.1, 0], [-0.55, 0.24]]] },
  onde: { e: 0.12, traits: [0, 1].map((k) => Array.from({ length: 17 }, (_, i) => [-0.56 + i * 0.07, Math.sin((i / 16) * Math.PI * 2) * -0.2 - 0.13 + k * 0.26] as [number, number])) },
  minimal: { e: 0.12, traits: [[[-0.4, -0.12], [0.4, -0.12]], [[-0.4, 0.12], [0.4, 0.12]]] },
  recharge: { e: 0.14, traits: [[[0.12, -0.6], [-0.34, 0.06], [0.02, 0.06]], [[-0.02, -0.06], [0.34, -0.06], [-0.12, 0.6]]] },
  appel: { e: 0.15, traits: [[[-0.66, 0.3], [-0.66, -0.06], [-0.32, -0.34], [0.32, -0.34], [0.66, -0.06], [0.66, 0.3]], [[-0.43, 0.3], [-0.43, -0.04]], [[0.43, 0.3], [0.43, -0.04]]].map((t) => t.map(([x, y]) => [(x * -0.71 - y * -0.71) * 1, x * -0.71 + y * -0.71] as [number, number])) },
  navigation: { e: 0.17, traits: [[[-0.3, 0.7], [-0.3, -0.66]], [[0.02, 0.7], [0.02, 0.2], [0.5, -0.24], [0.5, -0.66]]] },
  musique: { e: 0.17, traits: [[[-0.44, 0.62], [-0.44, -0.4], [0.5, -0.62], [0.5, 0.4]], [[-0.12, 0.54], [-0.12, -0.12], [0.18, -0.19], [0.18, 0.47]]] },
  parole: { e: 0.16, traits: [[[-0.18, -0.6], [-0.18, 0.12], [0.18, 0.12], [0.18, -0.6]], [[-0.5, -0.06], [-0.5, 0.48], [0.5, 0.48], [0.5, -0.06]]] },
};

const N = 24;
/** Le même trait, en N points régulièrement espacés. */
const etaler = (t: Trait): Trait => {
  const d = [0];
  for (let i = 1; i < t.length; i++) d.push(d[i - 1] + Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]));
  const L = d[d.length - 1] || 1;
  let k = 1;
  return Array.from({ length: N }, (_, i) => {
    const s = (L * i) / (N - 1);
    while (k < d.length - 1 && d[k] < s) k++;
    const u = (s - d[k - 1]) / (d[k] - d[k - 1] || 1);
    return [t[k - 1][0] + (t[k][0] - t[k - 1][0]) * u, t[k - 1][1] + (t[k][1] - t[k - 1][1]) * u];
  });
};
const ETALES = Object.fromEntries(Object.entries(SIGNES).map(([n, s]) => [n, s.traits.map(etaler)])) as Record<Nom, Trait[]>;

export const chemin = (t: Trait): string => t.map(([x, y], i) => `${i ? 'L' : 'M'}${+x.toFixed(3)} ${+y.toFixed(3)}`).join('');

/** Chemin et épaisseur entre deux signes (u de 0 à 1). */
export const fondre = (a: Nom, b: Nom, u: number): { d: string; e: number } => {
  const e = SIGNES[a].e + (SIGNES[b].e - SIGNES[a].e) * u;
  if (u <= 0 || u >= 1) return { d: SIGNES[u <= 0 ? a : b].traits.map(chemin).join(''), e };
  const d = ETALES[a].map((t, k) => chemin(t.map(([x, y], i) => [x + (ETALES[b][k][i][0] - x) * u, y + (ETALES[b][k][i][1] - y) * u]))).join('');
  return { d, e };
};

/** Trace un signe sur un canvas, centré en (x, y), demi-taille r. */
export const tracer = (g: CanvasRenderingContext2D, nom: Nom, x: number, y: number, r: number, couleur: string): void => {
  const s = SIGNES[nom];
  g.save();
  g.translate(x, y);
  g.scale(r, r);
  g.lineWidth = s.e;
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
  g.strokeStyle = couleur;
  for (const t of s.traits) {
    g.beginPath();
    t.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.stroke();
  }
  g.restore();
};
