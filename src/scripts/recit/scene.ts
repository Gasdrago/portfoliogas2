import { reducedMotion } from '../motion';
import { avancement, lerp } from './outils';

/**
 * Scène collante pilotée par le défilement : `dessiner` reçoit un avancement
 * lissé de 0 à 1. En mouvement réduit, rien n'est lancé et la page garde sa
 * mise en page statique.
 */
export const scene = (selecteur: string, preparer: (piste: HTMLElement) => (p: number) => void): void => {
  const piste = document.querySelector<HTMLElement>(selecteur);
  if (!piste || reducedMotion()) return;
  piste.classList.add('est-anime');
  const dessiner = preparer(piste);
  let cible = avancement(piste);
  let lisse = cible;
  let id = 0;
  let avant = 0;

  const image = (now: number) => {
    lisse = lerp(lisse, cible, 1 - Math.exp(-Math.min(0.05, (now - avant) / 1000) * 12));
    avant = now;
    if (Math.abs(cible - lisse) < 0.0004) lisse = cible;
    dessiner(lisse);
    id = lisse === cible ? 0 : requestAnimationFrame(image);
  };
  const lire = () => {
    const p = avancement(piste);
    if (p === cible && !id) return;
    cible = p;
    if (id) return;
    avant = performance.now();
    id = requestAnimationFrame(image);
  };
  window.addEventListener('scroll', lire, { passive: true });
  window.addEventListener('resize', () => requestAnimationFrame(() => dessiner(lisse)));
  dessiner(lisse);
};

/** Montre un bloc entre deux moments, avec un léger glissement. */
export const montrer = (el: HTMLElement, a: number, y = 0): void => {
  el.style.opacity = a.toFixed(3);
  el.style.visibility = a < 0.01 ? 'hidden' : 'visible';
  el.style.translate = `0 ${y.toFixed(1)}px`;
};
