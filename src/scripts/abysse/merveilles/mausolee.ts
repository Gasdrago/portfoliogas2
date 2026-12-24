import traces from '../traces/mausolee.json';
import type { Merveille } from '../types';

/**
 * Distances. « mausolee » et la fin « sse » flottent devant tout. Le D passe derrière le grand guerrier ;
 * H, a, i, c, a, n, a se glissent entre les statues de la corniche et le mur.
 */
const P = [22, 30, 18.5, 26, 15.5, 24, 17, 28, 33, 25, 43.2, 42.12, 29, 41.05, 39.9, 38.7, 24, 36.45, 35.35, 20, 27, 15];
const MINCES = [10, 11, 13, 14, 15, 17, 18];

/** Affiche 11. L'œil est côté soleil : la grande face prend la lumière, comme sur l'affiche. */
const mausolee: Merveille = {
  id: 'mausolee',
  nom: 'Mausolée d’Halicarnasse',
  lieu: 'Bodrum, Turquie',
  affiche: '11',
  couleur: '#be8e76',
  alignee: '#b8654a',
  oeil: [43.29, 2.1, 17.07],
  regard: [-1.99, 14.53, 6.34],
  champ: 60.64,
  emprise: 24,
  lettres: traces.map((t, i) => ({ ...t, p: P[i], ...(MINCES.includes(i) && { e: 0.15 }) })),
  ambiance: { teinte: [0.046, 0.07, 0.135], haut: [0.005, 0.034, 0.15], ciel: [0.62, 0.48, 0.6], sigma: [0.015, 0.0125, 0.0108], soleil: [12.5, 8.4, 6], rayons: 0.8 },
  matieres: { appareil: { relief: 1.2, bosse: 0.55, joints: 0.6, vie: 0.5, teinte: [2.6, 1.6, 1.2] }, pierre: { relief: 1.5, bosse: 0.6, vie: 0.4, teinte: [2.6, 1.6, 1.2] }, marbre: { relief: 2.6, bosse: 0.3, vie: 0.3, teinte: [1.5, 1.35, 1.15] }, bronze: { metal: 0.6, poli: 0.4, vie: 0.35, teinte: [2.4, 2, 1.6] }, or: { metal: 0.6, vie: 0.3, teinte: [2, 1.8, 1.4] } },
};
export default mausolee;
