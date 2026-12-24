import traces from '../traces/chichen.json';
import type { Merveille } from '../types';

/**
 * C, H, I, C, H, E, N, puis I, T, Z, A. Le « E » et le « N » se posent derrière la crête du temple ;
 * « I », « T » et « Z » sont devant la pyramide, le « A » derrière son dernier angle.
 */
const P = [30, 47, 24, 54, 38, 61, 59.6, 20, 29, 24, 63];

/** Affiche 02. */
const chichen: Merveille = {
  id: 'chichen',
  nom: 'Chichén Itzá',
  lieu: 'Mexique',
  affiche: '02',
  couleur: '#dcdfdf',
  couleur2: { valeur: '#a09752', lettres: [7, 8, 9, 10] },
  oeil: [1.55, 2.04, 60.56],
  regard: [1.55, 2.04 + 60.56 * Math.tan(0.1522), 0],
  champ: 54.35,
  emprise: 28,
  lettres: traces.map((t, i) => ({ ...t, p: P[i], e: P[i] * 0.014 })),
  ambiance: { teinte: [0.075, 0.128, 0.155], haut: [0.05, 0.095, 0.135], ciel: [0.62, 0.7, 0.76], sigma: [0.0145, 0.0118, 0.0115], soleil: [13, 9.4, 7.6], rayons: 0.8 },
  matieres: {
    appareil: { relief: 1.2, bosse: 0.9, joints: 0.5, vie: 0.5 },
    pierre: { relief: 2.2, bosse: 0.55, vie: 0.5 },
    nuit: { bosse: 0, vie: 0 },
    sable: { relief: 0.8, bosse: 0.35, vie: 0.5 },
  },
};
export default chichen;
