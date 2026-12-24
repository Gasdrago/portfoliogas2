/** Plantes, poissons, bulles : tout ce qui vit dans le monde. Voir scripts/abysse/VIE.md. */
import type { Monde, Vie } from '../monde';
import type { Site } from '../plan';

/** Peuple le monde entier, ou seulement les environs d'un site. Rend la fonction appelée à chaque image. */
export const peupler = (_monde: Monde, _autour?: Site): Vie => () => {};
