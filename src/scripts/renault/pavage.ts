import { reducedMotion } from '../motion';
import { clamp } from '../recit/outils';
import { cadrer, peindre, police, verre, type Face } from './faces';

export const initFaces = (): void => {
  const zone = document.querySelector<HTMLElement>('[data-faces]');
  if (!zone) return;
  const dit = zone.querySelector<HTMLElement>('[data-fc-dit]')!;
  const [nom, phrase] = [dit.firstElementChild!, dit.lastElementChild!];
  const pavage = zone.querySelector<HTMLElement>('.faces__pavage')!;
  const cases = Array.from(zone.querySelectorAll<HTMLButtonElement>('[data-face]')).map((el) => ({
    el,
    canvas: el.firstElementChild as HTMLCanvasElement,
    face: el.dataset.face as Face,
  }));
  const fixe = reducedMotion();
  let actif = 0;
  let ligne = 0;
  let age = 9;
  let t = 1;
  let id = 0;
  let avant = 0;

  const dessiner = (i: number, u = 1) => {
    const c = cadrer(cases[i].canvas);
    if (!c) return;
    verre(c.g);
    peindre(c.g, cases[i].face, { u, t });
  };
  const toutes = () => cases.forEach((_, i) => dessiner(i));
  const choisir = (i: number) => {
    if (i === actif) return;
    dessiner(actif);
    cases[actif].el.setAttribute('aria-pressed', 'false');
    cases[i].el.setAttribute('aria-pressed', 'true');
    actif = i;
    age = 0;
    nom.textContent = cases[i].el.dataset.nom!;
    phrase.textContent = cases[i].el.dataset.dit!;
    if (fixe) dessiner(i);
  };
  cases.forEach(({ el }, i) => {
    el.addEventListener('click', () => choisir(i));
    el.addEventListener('focus', () => el.matches(':focus-visible') && choisir(i));
    el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && choisir(i));
  });

  const image = (now: number) => {
    const dt = Math.min(0.05, (now - avant) / 1000);
    avant = now;
    t += dt;
    age += dt;
    // Le défilement passe en revue les faces ; un choix tient jusqu'au cran suivant.
    const r = pavage.getBoundingClientRect();
    const p = clamp((window.innerHeight * 0.5 - r.top) / r.height);
    const l = Math.min(cases.length - 1, Math.floor(p * cases.length));
    if (l !== ligne) {
      ligne = l;
      choisir(l);
    }
    dessiner(actif, clamp(age / 0.8));
    id = requestAnimationFrame(image);
  };
  new ResizeObserver(toutes).observe(pavage);
  void police().then(toutes);
  if (fixe) return;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !id) {
      avant = performance.now();
      id = requestAnimationFrame(image);
    } else if (!e.isIntersecting && id) {
      cancelAnimationFrame(id);
      id = 0;
    }
  }).observe(pavage);
};
