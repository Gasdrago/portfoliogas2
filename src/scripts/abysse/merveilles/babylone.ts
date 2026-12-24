import traces from '../traces/babylone.json';
import type { Merveille } from '../types';

/**
 * Distance de chaque lettre. Rien ne passe devant le lettrage sur l'affiche : les mots remontent les terrasses,
 * du fond à gauche jusque tout près de l'œil.
 */
const P = [
  52, 50.5, 49, 47, 45.5, 44, // jardin
  40, 38, 36, 34, 31.5, 29, 26.5, 24, 21.5, // suspendus
  38, 36, // de
  32, 30, 28, 26, 24, 22, 20, 17, // babylone
];

/** Affiche 04. */
const babylone: Merveille = {
  id: 'babylone',
  nom: 'Jardins suspendus de Babylone',
  lieu: 'Irak',
  affiche: '04',
  couleur: '#beb2b2',
  alignee: '#f6efec',
  oeil: [-6.7, 2.5, 64],
  regard: [-6.7, 18.1, 0],
  champ: 35.5,
  emprise: 34,
  lettres: traces.map((t, i) => ({ ...t, p: P[i] })),
  ambiance: { teinte: [0.11, 0.15, 0.26], haut: [0.045, 0.112, 0.265], ciel: [0.62, 0.76, 1], sigma: [0.0135, 0.011, 0.0104], soleil: [16, 8.6, 6.2], rayons: 0.8 },
  matieres: {
    pierre: { teinte: [1.15, 1, 0.95], relief: 1.6, bosse: 0.5, vie: 0.35 },
    appareil: { teinte: [1.35, 1.05, 1], relief: 1.6, bosse: 0.5, joints: 0.55, vie: 0.35 },
    marbre: { relief: 2, bosse: 0.3, vie: 0.15, poli: 0, double: true, feuille: true, teinte: [0.82, 0.86, 0.95] },
  },
};
export default babylone;
