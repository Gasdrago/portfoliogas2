import traces from '../traces/petra.json';
import type { Merveille } from '../types';

/**
 * Distances. Tout se joue dans l'épaisseur du porche : derrière les colonnes, devant le mur.
 * Le P sort devant la colonne latérale, plus en retrait ; le R occupe le vide de la colonne rompue.
 */
const P = [20.75, 22.3, 25, 20.8, 23.2];

/** Affiche 08, prise en forte contre-plongée. */
const petra: Merveille = {
  id: 'petra',
  nom: 'Pétra',
  lieu: 'Jordanie',
  affiche: '08',
  couleur: '#bb7352',
  oeil: [-0.34, 2, 30],
  regard: [-0.34, 18.08, 0],
  champ: 67.6,
  emprise: 30,
  decor: ['grotte'],
  lettres: traces.map((t, i) => ({ ...t, p: P[i], e: 0.35 })),
  ambiance: { teinte: [0.03, 0.125, 0.2], haut: [0.03, 0.125, 0.2], ciel: [0.5, 0.66, 0.78], sigma: [0.026, 0.0145, 0.0135], soleil: [8.6, 6.4, 5], rayons: 0.8 },
  matieres: { pierre: { relief: 1.5, bosse: 0.55, vie: 0.35, teinte: [1.5, 1.3, 1.2] }, roche: { relief: 0.9, bosse: 1.7, vie: 0.85, teinte: [1.4, 1.2, 1.1] } },
};
export default petra;
