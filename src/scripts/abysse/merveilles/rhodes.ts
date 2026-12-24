import traces from '../traces/rhodes.json';
import type { Merveille } from '../types';

/**
 * Distance de chaque lettre. R, o, d, puis o, s, s, e : derrière les créneaux des tours.
 * Le premier « s » se glisse entre la lance et la jambe, le « o » de « Colosse » passe derrière l'autre jambe.
 */
const P = [71, 33, 84, 62, 26, 58.9, 38, 76, 30, 80, 72, 79, 70];

/** Affiche 10. */
const rhodes: Merveille = {
  id: 'rhodes',
  nom: 'Colosse de Rhodes',
  lieu: 'Grèce',
  affiche: '10',
  couleur: '#4f5b70',
  alignee: '#8fb2d8',
  oeil: [0, 22, 60],
  regard: [0, 17.347, 0],
  champ: 56,
  emprise: 36,
  lettres: traces.map((t, i) => ({ ...t, p: P[i], ...(i === 5 ? { e: 0.3 } : {}) })),
  ambiance: { teinte: [0.03, 0.055, 0.085], haut: [0.022, 0.036, 0.058], ciel: [0.34, 0.4, 0.48], sigma: [0.015, 0.012, 0.0105], soleil: [8, 5.3, 4.2], rayons: 0.8 },
  matieres: { bronze: { relief: 1.3, bosse: 0.2, metal: 0.42, poli: 0.42, vie: 0.3, double: true }, appareil: { joints: 0.6 } },
};
export default rhodes;
