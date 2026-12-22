/**
 * Plantes, bêtes et machines du champ interactif : rendus 3D vus du ciel
 * (scripts/blender/ciel.py), avant vers le haut, mis à l'échelle et gardés en
 * mémoire. Un tampon encore en chargement ne dessine rien.
 */
export type Plante = 'salade' | 'ble' | 'vigne' | 'herbe';
export type Machine = 'tracteur' | 'desherbeur' | 'enjambeur' | 'traite' | 'collier' | 'capteur' | 'irrigation' | 'station';
export type Dessin = Plante | Machine | 'vache' | 'ancien' | 'etable';

const urls = import.meta.glob<string>('@/assets/inrae/ciel/*.webp', { eager: true, query: '?url', import: 'default' });
const source = (nom: string): string | undefined =>
  Object.entries(urls).find(([chemin]) => chemin.endsWith(`/${nom}.webp`))?.[1];

/** Hasard reproductible : même graine, même dessin. */
export const hash = (a: number, b = 0, c = 0): number => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Nombre de variantes rendues, et marge du cadre autour du sujet (ombre comprise). */
const FORMES: Record<Dessin, { n: number; marge: number }> = {
  salade: { n: 8, marge: 1.42 },
  ble: { n: 4, marge: 1.25 },
  vigne: { n: 4, marge: 1.5 },
  herbe: { n: 4, marge: 1.25 },
  vache: { n: 3, marge: 1.2 },
  collier: { n: 1, marge: 1.2 },
  tracteur: { n: 1, marge: 1.26 },
  ancien: { n: 1, marge: 1.26 },
  desherbeur: { n: 1, marge: 1.34 },
  enjambeur: { n: 1, marge: 1.34 },
  traite: { n: 1, marge: 1.12 },
  etable: { n: 1, marge: 1.1 },
  capteur: { n: 1, marge: 1.5 },
  station: { n: 1, marge: 1.15 },
  irrigation: { n: 1, marge: 1.02 },
};

const images = new Map<string, HTMLImageElement>();
const tampons = new Map<string, HTMLCanvasElement>();
const attente = new Set<() => void>();

/** Prévient quand une image de plus est prête (utile sans boucle d'animation). */
export const surImage = (f: () => void): void => void attente.add(f);

export const imageDe = (nom: string): HTMLImageElement | null => {
  let im = images.get(nom);
  if (!im) {
    const src = source(nom);
    if (!src) return null;
    im = new Image();
    im.decoding = 'async';
    im.onload = () => attente.forEach((f) => f());
    im.src = src;
    images.set(nom, im);
  }
  return im.complete && im.naturalWidth ? im : null;
};

/** Dessine un tampon centré sur l'origine ; `s` est la taille du sujet en pixels CSS. */
export const poser = (g: CanvasRenderingContext2D, nom: Dessin, variante: number, s: number, dpr: number): void => {
  const f = FORMES[nom];
  const fichier = f.n > 1 ? `${nom}-${variante % f.n}` : nom;
  const cote = s * f.marge;
  const px = [48, 96, 160, 256, 512].find((p) => p >= cote * dpr) ?? 768;
  const cle = `${fichier}@${px}`;
  let t = tampons.get(cle);
  if (!t) {
    const im = imageDe(fichier);
    if (!im) return;
    t = document.createElement('canvas');
    t.width = t.height = Math.min(px, im.naturalWidth);
    const c = t.getContext('2d')!;
    c.imageSmoothingQuality = 'high';
    c.drawImage(im, 0, 0, t.width, t.height);
    tampons.set(cle, t);
  }
  g.drawImage(t, -cote / 2, -cote / 2, cote, cote);
};
