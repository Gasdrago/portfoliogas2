import traces from '../traces/machu.json';
import type { Merveille } from '../types';

/**
 * Distance de chaque lettre : le premier « c » et le « h » passent derrière le petit pic, le « u » entre
 * la butte et le Huayna Picchu, le « i » et le « c » suivant derrière son épaule. Les autres flottent devant.
 */
const P = [30, 41, 58, 64, 54, 24, 69, 66, 36, 21, 47];

/** Affiche 03. */
const machu: Merveille = {
  id: 'machu',
  nom: 'Machu Picchu',
  lieu: 'Pérou',
  affiche: '03',
  couleur: '#d3af82',
  oeil: [0, 13, 42],
  regard: [0, 13, 0],
  champ: 56,
  emprise: 36,
  lettres: traces.map((t, i) => ({ ...t, p: P[i] })),
  ambiance: { teinte: [0.02, 0.105, 0.13], haut: [0.135, 0.05, 0.066], ciel: [1.1, 0.42, 0.34], sigma: [0.0175, 0.0118, 0.0112], soleil: [13.5, 7.2, 4.6], rayons: 0.9 },
  matieres: { appareil: { relief: 1.3, bosse: 0.55, joints: 0.9, vie: 0.8 } },
};
export default machu;
