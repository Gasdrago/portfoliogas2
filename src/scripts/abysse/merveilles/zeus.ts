import traces from '../traces/zeus.json';
import type { Merveille } from '../types';

/**
 * Z E U S : le Z derrière la Victoire et l'accoudoir, le S entre le sceptre et le trône.
 * O L Y M P I E : le O et le dernier E derrière les colonnes, le P derrière le trône et l'estrade.
 */
const P = [66, 38, 27, 56.1, 58.5, 34, 44, 30, 68, 24, 52];

/** Affiche 09. */
const zeus: Merveille = {
  id: 'zeus',
  nom: 'Statue de Zeus',
  lieu: 'Olympie, Grèce',
  affiche: '09',
  couleur: '#d9b24c',
  alignee: '#efbd3c',
  oeil: [0, 2.3, 50],
  regard: [0, 11.042, 0],
  champ: 50,
  emprise: 30,
  lettres: traces.map((t, i) => ({ ...t, p: P[i], ...(i === 3 ? { e: 0.3 } : {}) })),
  ambiance: { teinte: [0.048, 0.056, 0.056], haut: [0.075, 0.068, 0.048], ciel: [1, 0.8, 0.48], sigma: [0.012, 0.0115, 0.0115], soleil: [17, 9.6, 5.4], rayons: 1.7 },
  matieres: {
    marbre: { relief: 1.2, bosse: 0.16, poli: 0.2, vie: 0.4 },
    // Vus à travers cinquante mètres d'eau, l'or et l'ivoire du dieu gardent leur clarté d'eux-mêmes.
    ivoire: { teinte: [2.4, 2.1, 1.75], relief: 2, bosse: 0.05, poli: 0.3, vie: 0.05 },
    or: { teinte: [2.9, 2.1, 1.2], relief: 2, bosse: 0.05, metal: 0.3, poli: 0.6, vie: 0.05 },
    appareil: { joints: 0.6 },
  },
};
export default zeus;
