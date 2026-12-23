/** Le bâtiment composé par la personne : partagé entre la composition, la maquette et la plateforme. */
import { VIES, type Usage } from './plan';

let plan: Usage[] = [...VIES[4].plan];
const suivis = new Set<() => void>();
export const lirePlan = (): Usage[] => plan;
export const changerPlan = (p: Usage[]): void => {
  plan = p;
  suivis.forEach((f) => f());
};
export const suivre = (f: () => void): void => void suivis.add(f);
