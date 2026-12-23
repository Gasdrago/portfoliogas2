/**
 * Projection des axes de l'objet dans l'image, en % de la largeur du cadre par centimètre
 * (imprimée par copilote.py). En vue orthographique, écarter une pièce de
 * d centimètres revient exactement à la décaler de d × axe.
 */
export const AXES = {
  large: { y: [-2.457, -0.514], z: [0, -3.127] },
  haut: { y: [0, 6.518], z: [0, 0] },
};
/** Écart de chaque pièce, en centimètres : profondeur puis hauteur. */
export const ECARTS: Record<string, { large: [number, number]; haut: [number, number] }> = {
  verre: { large: [-9.5, 0], haut: [-6.6, 0] },
  dalle: { large: [-6.2, 0], haut: [-4.4, 0] },
  cadre: { large: [-2.6, 0], haut: [-2.1, 0] },
  carte: { large: [2.6, 0], haut: [0.7, 0] },
  coque: { large: [6.8, 0], haut: [2.7, 0] },
  axe: { large: [6.4, -1.5], haut: [4.9, 0] },
  logement: { large: [7.4, -3.2], haut: [5.9, 0] },
};
