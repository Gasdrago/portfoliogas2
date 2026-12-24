import traces from '../traces/muraille.json';
import type { Merveille } from '../types';

/**
 * Distance de chaque lettre. « Grande » : le « r », le « a », le « n » et le « d » plongent derrière la crête et la
 * seconde tour ; le « g » et le « e » passent devant. « Muraille » : « m », « u » et « r » derrière les créneaux ;
 * le « a » les traverse, un pied derrière, un pied devant ; le « i » sort de derrière le tournant.
 */
const P = [26, 62, 61.6, 64, 63.5, 33, 42.5, 45, 43.5, 39.4, 50, 29, 23, 18.5];

/** Affiche 05. */
const muraille: Merveille = {
  id: 'muraille',
  nom: 'Grande Muraille',
  lieu: 'Chine',
  affiche: '05',
  couleur: '#be8e76',
  oeil: [0, 17, 45],
  regard: [0, 6.611, 0],
  champ: 60,
  emprise: 40,
  lettres: traces.map((t, i) => ({ ...t, p: P[i] })),
  ambiance: { teinte: [0.1, 0.142, 0.112], haut: [0.085, 0.108, 0.1], ciel: [0.62, 0.66, 0.64], sigma: [0.0165, 0.015, 0.0152], soleil: [10, 7, 4.4], rayons: 0.8 },
  matieres: { appareil: { relief: 1.4, bosse: 0.45, joints: 0.85, vie: 0.7 }, roche: { relief: 0.8, bosse: 1.6, vie: 0.6, teinte: [0.92, 0.74, 0.86] } },
};
export default muraille;
