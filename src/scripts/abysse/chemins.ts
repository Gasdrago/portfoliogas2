/**
 * Après l'œil, le courant ne contourne pas toujours : il traverse. Points dans le repère du monument,
 * cherchés et vérifiés sur la grille des obstacles (scripts/abysse/essais.cjs).
 * Trois nombres : la place. Trois de plus : ce que l'on regarde en y passant.
 */
/** Et avant l'œil, quand on n'arrive pas par le large. Même écriture. */
export const ARRIVEES: Record<string, number[][]> = {
  // La gorge, étroite et haute ; la façade paraît au bout, puis la salle s'ouvre.
  petra: [[25, 12, 132], [14, 9, 110], [11.6, 8.4, 99], [5.2, 8.2, 89.5], [2.2, 8.2, 80], [3.6, 8.6, 71], [1, 9.4, 61, 0, 12, 0], [-1, 10, 49, 0, 13, 0]],
};

export const CHEMINS: Record<string, number[][]> = {
  // Au cœur du cercle, entre les pierres levées.
  stonehenge: [[0, 3, 28], [0, 3, 14], [0, 3.6, 5.5], [-0.8, 4.2, -0.5], [-0.4, 5.4, -4.5], [1.2, 7.8, -9], [-1, 10.2, -16], [-9, 11, -28]],
  // Par une arcade du rez-de-chaussée, dans l'arène, puis au-dessus de l'anneau rompu.
  colisee: [[0, 2.4, 46], [0, 2.7, 29], [-0.2, 8, 20.5], [-0.9, 14, 13], [-0.5, 12.4, 7], [2.5, 9.8, 2], [9, 11, -1], [20, 15.6, -1.8], [37, 15, -5]],
  // Dans le creux du vallon, sous les remparts, puis par-dessus la crête.
  muraille: [[0.6, 10.5, 31], [-0.8, 8.8, 18, 2, 9, -8], [5.4, 9.4, 6, 4, 12, -14], [1, 15.4, -7, -8, 17, -26], [-14, 18, -14], [-36, 16, -14]],
  // Au-dessus de la galerie, entre la tour centrale et la tour d'angle, puis le long du sanctuaire.
  angkor: [[-0.6, 11, 42, -2, 12, 0], [-1.6, 13, 29, -4, 14, 0], [-8, 13.8, 15, -4, 16, 0], [-9.4, 13, 3, -3, 16, -4], [-9, 12.6, -12], [-10, 12, -30]],
  // Le long des colonnes, par le jardin, puis dehors par la brèche.
  petra: [[-3, 7, 21.5], [4, 11.5, 20, 9, 12, 0], [15, 11, 23, 27, 4, 26], [26, 8.5, 17.5], [38, 8, 13], [48, 7.4, 5], [58, 7, -3], [70, 8.5, -12]],
  // On monte le long des statues et de la colonnade, jusqu'au quadrige.
  mausolee: [[36, 4, 17, 0, 14, 6], [30, 9, 11, 0, 15, 4], [24, 14, 5, 0, 19, 0], [19, 21, -6, 0, 24, 1], [24, 25, -17, 50, 15, -90], [36, 16, -34]],
  // Dans la nef, jusqu'au visage du dieu, puis dehors entre deux colonnes.
  zeus: [[0, 3.4, 37, 0, 13, -4], [0.8, 6, 28.5, 0, 15, -4], [3.8, 8.6, 23, 0, 17, -4], [4, 10.8, 18, 0, 18, -5], [0.5, 14, 13.5, 0, 18, -5], [-9, 14, 11, -16, 14, -3], [-21, 14, 10], [-34, 14, 4]],
  // Le voyage finit entre les jambes du colosse, puis on se retourne vers lui, à contre-jour.
  rhodes: [[0, 13, 40, 0, 17, 0], [0, 8.6, 22, 0, 18, 0], [0.4, 7.4, 9, 0.6, 24, -4], [1, 6.6, 0, 1, 15, -20], [1, 7.4, -13, 10, 11, -40], [4, 11, -27, 34, 14, -30], [3, 14, -40, 0, 19, 0]],
};
