import traces from '../traces/angkor.json';
import type { Merveille } from '../types';

/**
 * Distance de chaque lettre. « A », « g » et « r » sont devant le temple ; « n » est dans la cour de gauche,
 * « k » derrière la tour centrale, « o » au-delà du temple, caché par les galeries et la tour de droite.
 */
const P = [36, 57, 28, 70, 88, 21];

/** Affiche 12. */
const angkor: Merveille = {
  id: 'angkor',
  nom: 'Angkor Vat',
  lieu: 'Cambodge',
  affiche: '12',
  couleur: '#d08b40',
  oeil: [1.6, 9, 64],
  regard: [1.6, 4.898, 0],
  champ: 54,
  emprise: 32,
  lettres: traces.map((t, i) => ({ ...t, p: P[i] })),
  ambiance: { teinte: [0.045, 0.125, 0.17], sigma: [0.021, 0.0125, 0.012], soleil: [10.5, 6.8, 4], rayons: 1.1 },
  matieres: {
    pierre: { teinte: [1.25, 1, 0.8], relief: 2.2, bosse: 0.5, vie: 0.4 },
    appareil: { teinte: [1.25, 1, 0.8], relief: 2.2, bosse: 0.5, joints: 0.9, vie: 0.5 },
  },
};
export default angkor;
