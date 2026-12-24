import traces from '../traces/taj.json';
import type { Merveille } from '../types';

/** Distance de chaque lettre. Les cyprès, entre 26 et 51 m, passent devant « A », « J », « A », « H » et « A ». */
const P = [22, 34, 46, 18, 51.8, 42.5, 31, 25];

/** Affiche 06. */
const taj: Merveille = {
  id: 'taj',
  nom: 'Taj Mahal',
  lieu: 'Inde',
  affiche: '06',
  couleur: '#ca9158',
  oeil: [0, 2.2, 64],
  regard: [0, 3.926, 0],
  champ: 50,
  emprise: 30,
  lettres: traces.map((t, i) => ({ ...t, p: P[i] })),
  ambiance: { teinte: [0.035, 0.17, 0.27], sigma: [0.026, 0.0115, 0.01], soleil: [8.6, 7, 5.6], rayons: 1 },
  matieres: {
    marbre: { teinte: [1.3, 1.2, 1.12], relief: 1.6, bosse: 0.16, poli: 0.4, vie: 0.32 },
    appareil: { teinte: [1.3, 1.2, 1.12], relief: 1.4, bosse: 0.35, joints: 0.55, poli: 0.3, vie: 0.35 },
    roche: { relief: 1.6, bosse: 0.7, vie: 0.55 },
    bronze: { relief: 1.6, bosse: 0.5, metal: 0.8, poli: 0.5, vie: 0.5 },
  },
};
export default taj;
