import traces from '../traces/colisee.json';
import type { Merveille } from '../types';

/**
 * Distances. C, L, S et le dernier E passent devant la pierre. O, I et É flottent dans l'arène :
 * on voit le O par une arcade du troisième étage, comme sur l'affiche.
 */
const P = [33, 70, 24, 62, 38, 78, 28];

/** Affiche 07. */
const colisee: Merveille = {
  id: 'colisee',
  nom: 'Colisée',
  lieu: 'Rome, Italie',
  affiche: '07',
  // Sur l'affiche #fac291 ; un ton plus bas ici, sinon l'éclat fait baver les lettres.
  couleur: '#f6bd86',
  oeil: [-0.18, 2.05, 64],
  regard: [-0.18, 14.89, 0],
  champ: 65,
  emprise: 34,
  lettres: traces.map((t, i) => ({ ...t, p: P[i] })),
  ambiance: { teinte: [0.01, 0.128, 0.335], haut: [0.008, 0.07, 0.27], ciel: [0.42, 0.72, 1], sigma: [0.03, 0.0125, 0.0098], soleil: [14, 8.6, 6], rayons: 1 },
  // Le soleil arrive de la droite : la grande façade ne vit que de lumière diffuse, sa pierre est claire.
  matieres: { appareil: { relief: 1.1, bosse: 0.75, joints: 0.6, vie: 0.6, teinte: [2.7, 2.25, 1.8] }, pierre: { relief: 1.4, bosse: 0.7, vie: 0.55, teinte: [2.3, 2, 1.7] } },
};
export default colisee;
