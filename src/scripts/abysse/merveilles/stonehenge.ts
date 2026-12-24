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
  ambiance: { teinte: [0.012, 0.13, 0.26], sigma: [0.036, 0.0155, 0.012], soleil: [6.4, 6, 5.4], rayons: 1 },
};
export default stonehenge;
