import traces from '../traces/zeus.json';
import type { Merveille } from '../types';

/**
 * Z E U S : le Z derrière la Victoire et l'accoudoir, le S entre le sceptre et le trône.
 * O L Y M P I E : le O et le dernier E derrière les colonnes, le P derrière le trône et l'estrade.
 */
const P = [66, 38, 27, 56.1, 58.5, 34, 44, 30, 68, 24, 60];

/** Affiche 09. */
const zeus: Merveille = {
  id: 'zeus',
  nom: 'Statue de Zeus',
  lieu: 'Olympie, Grèce',
  affiche: '09',
  couleur: '#d9b24c',
  oeil: [0, 2.3, 50],
  regard: [0, 11.042, 0],
  champ: 50,
  emprise: 30,
  lettres: traces.map((t, i) => ({ ...t, p: P[i], ...(i === 3 ? { e: 0.3 } : {}) })),
  ambiance: { teinte: [0.03, 0.125, 0.185], sigma: [0.02, 0.011, 0.0102], soleil: [8.6, 7.2, 5.5], rayons: 1.15 },
  matieres: {
    marbre: { relief: 1.2, bosse: 0.16, poli: 0.2, vie: 0.4 },
    // Le soleil n'atteint la façade qu'en rasant : l'or et l'ivoire du dieu gardent leur clarté d'eux-mêmes.
    ivoire: { teinte: [2.9, 2.5, 2.05], relief: 2, bosse: 0.05, poli: 0.3, vie: 0.05 },
    or: { teinte: [3.4, 2.4, 1.3], relief: 2, bosse: 0.05, metal: 0.3, poli: 0.6, vie: 0.05 },
    appareil: { joints: 0.6 },
  },
};
export default zeus;
