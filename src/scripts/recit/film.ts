import { avancement, clamp, lerp, smooth } from './outils';
import { creerSuite } from './suite';
import { reducedMotion } from '../motion';

/**
 * Film d'ouverture : le défilement choisit l'image et la parole. Le nombre
 * d'images de chaque format vient de la page (`data-film-l`, `data-film-p`).
 */
export const initFilm = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-film]');
  if (!piste || reducedMotion()) return;
  const titre = piste.querySelector<HTMLElement>('[data-film-titre]')!;
  const paroles = Array.from(piste.querySelectorAll<HTMLElement>('[data-film-parole]'));
  piste.classList.add('est-anime');

  const serie = window.innerWidth / window.innerHeight < 0.9 ? 'p' : 'l';
  const N = Number(serie === 'p' ? piste.dataset.filmP : piste.dataset.filmL);
  const suite = creerSuite(piste.querySelector('canvas')!, (i) => `${piste.dataset.filmBase}${serie}/${String(i).padStart(3, '0')}.webp`, N);

  let cible = 0;
  let lisse = 0;
  let id = 0;
  let avant = 0;

  const montrer = (el: HTMLElement, a: number, y: number) => {
    el.style.opacity = a.toFixed(3);
    el.style.visibility = a < 0.01 ? 'hidden' : 'visible';
    el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
  };

  const image = (now: number) => {
    const dt = Math.min(0.05, (now - avant) / 1000);
    avant = now;
    lisse = lerp(lisse, cible, 1 - Math.exp(-dt * 11));
    if (Math.abs(cible - lisse) < 0.02) lisse = cible;
    suite.dessiner(lisse);
    const p = lisse / (N - 1);
    montrer(titre, 1 - smooth(p, 0.07, 0.15), -90 * smooth(p, 0, 0.15));
    paroles.forEach((el) => {
      const de = Number(el.dataset.de);
      const a = Number(el.dataset.a);
      const entre = smooth(p, de, de + 0.035);
      const sort = smooth(p, a - 0.03, a);
      montrer(el, entre * (1 - sort), 46 * (1 - entre) - 46 * sort);
    });
    piste.style.setProperty('--film', p.toFixed(4));
    piste.style.setProperty('--voile', (1 - 0.8 * smooth(p, 0.82, 0.96)).toFixed(3));
    id = lisse === cible ? 0 : requestAnimationFrame(image);
  };
  function reveiller() {
    if (id) return;
    avant = performance.now();
    id = requestAnimationFrame(image);
  }
  const lire = () => {
    // La fin de course laisse le temps de lire la dernière image.
    cible = clamp(avancement(piste) / 0.86) * (N - 1);
    reveiller();
  };
  window.addEventListener('scroll', lire, { passive: true });
  window.addEventListener('resize', lire);
  lire();
  suite.charger((n) => {
    if (Math.abs(n - cible) < 9) reveiller();
  });
};
