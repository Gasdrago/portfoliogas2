import traces from '../traces/pyramides.json';
import type { Merveille } from '../types';

/**
 * p, y, r, a, m, i, d, e, puis le fût central du « m » : sur l'affiche il passe devant la grande
 * pyramide, alors que les deux autres fûts passent derrière.
 */
const P = [52, 28, 52.5, 21, 75, 40, 100, 33, 36];

/** Affiche 01. */
const pyramides: Merveille = {
  id: 'pyramides',
  nom: 'Pyramides de Gizeh',
  lieu: 'Égypte',
  affiche: '01',
  couleur: '#e29a58',
  oeil: [0, 2.4, 60],
  regard: [0, 2.4 + 60 * (695 / 4213), 0],
  champ: 49,
  emprise: 34,
  lettres: traces.map((t, i) => ({ ...t, p: P[i], e: P[i] * 0.016 })),
  ambiance: { teinte: [0.078, 0.116, 0.138], haut: [0.098, 0.064, 0.084], ciel: [1, 0.5, 0.42], sigma: [0.014, 0.0122, 0.0116], soleil: [23, 8.8, 3.8], rayons: 1 },
  matieres: {
    pierre: { relief: 1, bosse: 1.1, vie: 0.72 },
    appareil: { relief: 1, bosse: 0.7, joints: 0.5, vie: 0.5 },
    sable: { relief: 0.8, bosse: 0.35, vie: 0.35 },
  },
};
export default pyramides;
