import { reducedMotion } from '../motion';
import { avancement, clamp, lerp } from '../recit/outils';
import { creerSuite } from '../recit/suite';

/** L'assemblage de la bouée-caméra, une image par cran de défilement. */
export const initObjet = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-objet]');
  if (!piste || reducedMotion()) return;
  piste.classList.add('est-anime');
  const N = Number(piste.dataset.objetN);
  const temps = Array.from(piste.querySelectorAll<HTMLElement>('[data-objet-temps]'));
  const fins = temps.map((t) => Number(t.dataset.objetTemps));
  const suite = creerSuite(piste.querySelector('canvas')!, (i) => `${piste.dataset.objetBase}${String(i).padStart(3, '0')}.webp`, N, { entiere: true, dprMax: 2 });
  let cible = 0;
  let lisse = 0;
  let id = 0;
  let avant = 0;

  const image = (now: number) => {
    lisse = lerp(lisse, cible, 1 - Math.exp(-Math.min(0.05, (now - avant) / 1000) * 11));
    avant = now;
    if (Math.abs(cible - lisse) < 0.02) lisse = cible;
    suite.dessiner(lisse);
    const actif = fins.findIndex((f) => lisse / (N - 1) < f);
    temps.forEach((t, i) => t.classList.toggle('est-la', i === actif));
    id = lisse === cible ? 0 : requestAnimationFrame(image);
  };
  const reveiller = () => {
    if (id) return;
    avant = performance.now();
    id = requestAnimationFrame(image);
  };
  const lire = () => {
    cible = clamp((avancement(piste) - 0.04) / 0.84) * (N - 1);
    reveiller();
  };
  window.addEventListener('scroll', lire, { passive: true });
  window.addEventListener('resize', lire);
  lire();

  // Les images ne partent qu'à l'approche de la section.
  const veille = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      veille.disconnect();
      suite.charger((n) => Math.abs(n - cible) < 9 && reveiller());
    },
    { rootMargin: '150% 0px' },
  );
  veille.observe(piste);
};
