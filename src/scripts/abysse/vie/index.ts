/** Plantes, poissons, bulles : tout ce qui vit dans le monde. Voir scripts/abysse/VIE.md. */
import * as THREE from 'three';
import type { Monde, Vie } from '../monde';
import type { Site } from '../plan';
import { Flore } from './flore';

/** Peuple le monde entier ; `autour` ne change que l'endroit semé d'avance, le reste pousse à l'approche. */
export const peupler = (monde: Monde, autour?: Site): Vie => {
  const flore = new Flore(monde);
  const c = new THREE.Vector3(autour?.x ?? 0, 0, autour?.z ?? 0);
  flore.semerAutour(c);
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).vieInfos = () => ({ semis: Math.round(flore.duree), comptes: flore.comptes.map((c) => c.join('+')).join(' ') });
  return (_temps, _dt, camera) => {
    flore.suivre(camera);
  };
};
