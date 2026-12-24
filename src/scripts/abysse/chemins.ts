/**
 * Après l'œil, le courant ne contourne pas toujours : il traverse. Points dans le repère du monument,
 * cherchés et vérifiés sur la grille des obstacles (scripts/abysse/essais.cjs).
 * Trois nombres : la place. Trois de plus : ce que l'on regarde en y passant.
 */
/** Et avant l'œil, quand on n'arrive pas par le large. Même écriture. */
export const ARRIVEES: Record<string, number[][]> = {
  // La gorge monte, passe sous l'arche noyée ; puis on sort la tête de l'eau, et la façade est là, les pieds dans le lac.
  petra: [[22, -22, 152], [16.5, -21.5, 130], [11, -19.8, 115], [5.4, -17, 103], [2.6, -13.4, 92, 0.6, -8, 70], [1.6, -10.6, 82, 0, 4, 52], [0.8, -6.8, 74.5, 0, 14, 44], [0.2, -2.6, 68, 0, 15, 38], [-0.6, 1.4, 60.5, -1, 10, 10], [-3.4, 1.8, 52, -8, 6, 20], [-1.6, 2, 41, -1, 11, 0]],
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
  // Au ras de l'eau, devant les colonnes, le long de la rive ; puis on replonge et l'on sort par le fond.
  petra: [[5, 1.7, 26, 9, 9, 6], [11, 1.5, 29, 28, 4, 40], [14.5, -1.2, 33.5, 30, -5, 27], [20, -5.6, 32.5, 40, -9.5, 17], [29, -7.6, 26.6], [41, -9.6, 17], [54, -12.6, 5], [67, -16, -7], [84, -19, -23]],
  // On monte le long des statues et de la colonnade, jusqu'au quadrige.
  mausolee: [[36, 4, 17, 0, 14, 6], [30, 9, 11, 0, 15, 4], [24, 14, 5, 0, 19, 0], [19, 21, -6, 0, 24, 1], [24, 25, -17, 50, 15, -90], [36, 16, -34]],
  // Dans la nef, jusqu'au visage du dieu, puis dehors entre deux colonnes.
  zeus: [[0, 3.4, 37, 0, 13, -4], [0.8, 6, 28.5, 0, 15, -4], [3.8, 8.6, 23, 0, 17, -4], [4, 10.8, 18, 0, 18, -5], [0.5, 14, 13.5, 0, 18, -5], [-9, 14, 11, -16, 14, -3], [-21, 14, 10], [-34, 14, 4]],
  // Le voyage finit entre les jambes du colosse, puis on se retourne vers lui, à contre-jour.
  rhodes: [[0, 13, 40, 0, 17, 0], [0, 8.6, 22, 0, 18, 0], [0.4, 7.4, 9, 0.6, 24, -4], [1, 6.6, 0, 1, 15, -20], [1, 7.4, -13, 10, 11, -40], [4, 11, -27, 34, 14, -30], [3, 14, -40, 0, 19, 0]],
};
