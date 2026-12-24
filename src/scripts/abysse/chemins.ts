import type { Vec3 } from './types';

/**
 * Après l'œil, le courant ne contourne pas toujours : il traverse. Points dans le repère du monument,
 * cherchés et vérifiés sur la grille des obstacles (scripts/abysse/essais.cjs).
 */
export const CHEMINS: Record<string, Vec3[]> = {
  // Par une arcade du rez-de-chaussée, dans l'arène, puis au-dessus de l'anneau rompu.
  colisee: [[0, 2.4, 46], [0, 2.7, 29], [-0.2, 8, 20.5], [-0.9, 14, 13], [-0.5, 12.4, 7], [2.5, 9.8, 2], [9, 11, -1], [20, 15.6, -1.8], [37, 15, -5]],
};
