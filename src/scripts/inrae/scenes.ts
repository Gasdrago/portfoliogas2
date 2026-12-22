import type { Machine, Plante } from './dessin';

/** Images de l'interface : rendus 3D (scripts/blender/scenes.py). */
const fichiers = import.meta.glob<string>('@/assets/inrae/scenes/*.webp', { eager: true, query: '?url', import: 'default' });
const reperes = import.meta.glob<Reperes>('@/assets/inrae/scenes/*.json', { eager: true, import: 'default' });

/** Ce que la caméra détecte, en pourcentage de l'image. */
export interface Reperes {
  traces: [number, number][][];
  points: { x: number; y: number; r: number; genre: 'plant' | 'adventice' }[];
}

type Nom = Machine | Plante | 'accueil' | 'sol-terre' | 'sol-pre' | `oeil-${string}`;
const trouver = <T>(table: Record<string, T>, fin: string): T | undefined =>
  Object.entries(table).find(([chemin]) => chemin.endsWith(`/${fin}`))?.[1];

export const scene = (nom: Nom): string => trouver(fichiers, `${nom}.webp`) ?? '';

/** Vue par la caméra, quand l'équipement en a une. */
export const oeil = (id: Machine): { src: string; reperes: Reperes } | null => {
  const r = trouver(reperes, `oeil-${id}.json`);
  return r ? { src: scene(`oeil-${id}`), reperes: r } : null;
};
