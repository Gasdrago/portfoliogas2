/** Plantes, poissons, bulles : tout ce qui vit dans le monde. Voir scripts/abysse/VIE.md. */
import * as THREE from 'three';
import { REPERE } from '../grotte';
import type { Monde, Vie } from '../monde';
import type { Site } from '../plan';
import { Ailes } from './ailes';
import { neige } from './courants';
import { DEPART, Flore } from './flore';
import { Grands } from './grands';
import { planterJardin } from './jardin';
import { Bancs } from './poissons';

/** Peuple le monde entier ; `autour` ne change que l'endroit semé d'avance, le reste pousse à l'approche. */
export const peupler = (monde: Monde, autour?: Site): Vie => {
  const t = performance.now();
  const flore = new Flore(monde), bancs = new Bancs(monde), grands = new Grands(monde), flocons = neige(monde);
  monde.scene.add(flocons.points);
  if (autour) flore.semerAutour(new THREE.Vector3(autour.x, 0, autour.z), Infinity, DEPART);
  // Le jardin de la grotte pousse sur sa roche : il attend qu'elle soit là.
  let jardin: Generator<void> | null = null;
  const fleurs: THREE.Vector3[] = [];
  const ailes = new Ailes(monde, fleurs);
  let rocher: THREE.Object3D;
  monde.quand('grotte', (roche) => { rocher = roche; jardin = planterJardin(flore, roche, fleurs); });
  const duree = performance.now() - t;
  if (import.meta.env.DEV) Object.assign(window, { ailes, grands, bancs, flore });
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).vieInfos = () => ({ creation: Math.round(duree), semis: Math.round(flore.duree), cellules: flore.semees, flore: flore.triangles, comptes: flore.comptes.map((c) => c.join('+')).join(' ') });
  return (temps, dt, camera) => {
    if (jardin) {
      // De loin, quelques millisecondes par image ; si l'on arrive d'un saut, tout de suite.
      const t = performance.now(), pres = Math.hypot(camera.position.x - REPERE.x, camera.position.z - REPERE.z) < 170;
      while (pres || performance.now() - t < 3) if (jardin.next().done) { jardin = null; ailes.installer(rocher); break; }
    }
    flore.suivre(camera);
    bancs.suivre(camera.position);
    grands.suivre(temps, dt, camera.position);
    ailes.suivre(temps, dt, camera);
    flocons.echelle.value = monde.rendu.domElement.height * camera.projectionMatrix.elements[5] * 0.5;
  };
};
