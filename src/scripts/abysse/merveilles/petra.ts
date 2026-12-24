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
  alignee: '#f6bd97',
  oeil: [-0.34, 2, 30],
  regard: [-0.34, 18.08, 0],
  champ: 67.6,
  emprise: 30,
  decor: ['grotte'],
  lettres: traces.map((t, i) => ({ ...t, p: P[i], e: 0.35 })),
  // Dehors et sous le lac, une eau turquoise ; dedans, le plein soleil d'un ciel d'été.
  ambiance: { teinte: [0.012, 0.15, 0.175], haut: [0.02, 0.2, 0.24], ciel: [0.52, 0.72, 0.95], sigma: [0.03, 0.0125, 0.0125], soleil: [7.9, 5.7, 4], rayons: 0.9 },
  matieres: { pierre: { relief: 1.5, bosse: 0.55, vie: 0.35, teinte: [0.8, 0.54, 0.42] }, roche: { relief: 0.9, bosse: 1.7, vie: 0.8, teinte: [0.9, 0.67, 0.55] } },
};
export default petra;
