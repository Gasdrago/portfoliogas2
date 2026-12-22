import { reducedMotion } from '../motion';
import { clamp, lerp } from './outils';

/** Largeur et hauteur de la scène ; `sur` : hauteur toujours visible, barre du navigateur comprise. */
export interface Taille {
  w: number;
  h: number;
  sur: number;
}

/**
 * Scène collante pilotée par le défilement : `dessiner` reçoit un avancement de
 * 0 à 1, à peine lissé pour adoucir les crans de la molette. Hors de l'écran,
 * rien ne tourne. En mouvement réduit, la page garde sa mise en page statique.
 */
export const scene = (selecteur: string, preparer: (piste: HTMLElement, taille: Taille) => (p: number) => void): void => {
  const piste = document.querySelector<HTMLElement>(selecteur);
  if (!piste || reducedMotion()) return;
  piste.classList.add('est-anime');
  const cadre = piste.firstElementChild as HTMLElement;
  const taille: Taille = { w: 0, h: 0, sur: 0 };
  let course = 1;
  const mesurer = () => {
    const w = cadre.clientWidth;
    // Sur téléphone, la barre d'adresse change la hauteur sans changer la largeur.
    taille.sur = w === taille.w ? Math.min(taille.sur, window.innerHeight) : window.innerHeight;
    taille.w = w;
    taille.h = cadre.clientHeight;
    course = Math.max(1, piste.offsetHeight - taille.h);
  };
  mesurer();
  const dessiner = preparer(piste, taille);
  const lirePosition = () => clamp(-piste.getBoundingClientRect().top / course);

  let cible = lirePosition();
  let lisse = cible;
  let id = 0;
  let avant = 0;
  let visible = false;

  const image = (now: number) => {
    lisse = lerp(lisse, cible, 1 - Math.exp(-Math.min(0.05, (now - avant) / 1000) * 22));
    avant = now;
    if (Math.abs(cible - lisse) < 0.0003) lisse = cible;
    dessiner(lisse);
    id = lisse === cible ? 0 : requestAnimationFrame(image);
  };
  const lire = () => {
    cible = lirePosition();
    if (cible === lisse || id) return;
    avant = performance.now() - 16;
    id = requestAnimationFrame(image);
  };
  const placer = () => {
    cible = lisse = lirePosition();
    dessiner(lisse);
  };

  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      placer();
    },
    { rootMargin: '25% 0px' },
  ).observe(piste);
  window.addEventListener('scroll', () => visible && lire(), { passive: true });
  new ResizeObserver(() => {
    mesurer();
    placer();
  }).observe(cadre);
};

/** Montre un bloc entre deux moments, avec un léger glissement. */
export const montrer = (el: HTMLElement, a: number, y = 0): void => {
  const vu = a >= 0.01;
  el.style.visibility = vu ? 'visible' : 'hidden';
  if (!vu) return;
  el.style.opacity = a.toFixed(3);
  el.style.translate = `0 ${y.toFixed(1)}px`;
};
