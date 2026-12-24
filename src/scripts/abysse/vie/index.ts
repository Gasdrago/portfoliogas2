/** Plantes, poissons, bulles : tout ce qui vit dans le monde. Voir scripts/abysse/VIE.md. */
import * as THREE from 'three';
import type { Monde, Vie } from '../monde';
import type { Site } from '../plan';
import { neige } from './courants';
import { DEPART, Flore } from './flore';
import { Grands } from './grands';
import { Bancs } from './poissons';

/** Peuple le monde entier ; `autour` ne change que l'endroit semé d'avance, le reste pousse à l'approche. */
export const peupler = (monde: Monde, autour?: Site): Vie => {
  const t = performance.now();
  const flore = new Flore(monde), bancs = new Bancs(monde), grands = new Grands(monde), flocons = neige(monde);
  monde.scene.add(flocons.points);
  if (autour) flore.semerAutour(new THREE.Vector3(autour.x, 0, autour.z), Infinity, DEPART);
  const duree = performance.now() - t;
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).vieInfos = () => ({ creation: Math.round(duree), semis: Math.round(flore.duree), cellules: flore.semees, flore: flore.triangles, comptes: flore.comptes.map((c) => c.join('+')).join(' ') });
  return (temps, dt, camera) => {
    flore.suivre(camera);
    bancs.suivre(camera.position);
    grands.suivre(temps, dt, camera.position);
    flocons.echelle.value = monde.rendu.domElement.height * camera.projectionMatrix.elements[5] * 0.5;
  };
};
