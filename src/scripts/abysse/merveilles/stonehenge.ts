import traces from '../traces/stonehenge.json';
import type { Merveille } from '../types';

/** Distance de chaque lettre : « s », le premier « e » et le « h » passent derrière une pierre, comme sur l'affiche. */
const P = [48.6, 40, 33, 44, 62, 52.2, 37, 45, 31, 41];

/** Affiche 13. */
const stonehenge: Merveille = {
  id: 'stonehenge',
  nom: 'Stonehenge',
  lieu: 'Royaume-Uni',
  affiche: '13',
  couleur: '#99a6d3',
  oeil: [0, 2.6, 52],
  regard: [0, 11.4, 0],
  champ: 58,
  emprise: 26,
  lettres: traces.map((t, i) => ({ ...t, p: P[i] })),
  ambiance: { teinte: [0.05, 0.07, 0.2], haut: [0.014, 0.03, 0.12], ciel: [0.34, 0.42, 0.78], sigma: [0.0155, 0.0145, 0.0115], soleil: [11, 6, 5], rayons: 1 },
};
export default stonehenge;
