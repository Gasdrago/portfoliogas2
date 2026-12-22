import { avancement, clamp, lerp, smooth } from './outils';
import { reducedMotion } from '../motion';

/** Nombre d'images jouées par format : on s'arrête quand la lentille remplit la scène. */
const SERIES = { l: 82, p: 63 } as const;

/** Film d'ouverture : le défilement choisit l'image et la parole. */
export const initFilm = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-film]');
  if (!piste || reducedMotion()) return;
  const canvas = piste.querySelector('canvas')!;
  const g = canvas.getContext('2d', { alpha: false })!;
  const titre = piste.querySelector<HTMLElement>('[data-film-titre]')!;
  const paroles = Array.from(piste.querySelectorAll<HTMLElement>('[data-film-parole]'));
  piste.classList.add('est-anime');

  const serie: keyof typeof SERIES = window.innerWidth / window.innerHeight < 0.9 ? 'p' : 'l';
  const N = SERIES[serie];
  const images: (HTMLImageElement | undefined)[] = new Array(N);
  let derniere = -1;

  // Du plus grossier au plus fin : le film est jouable tout de suite.
  const ordre: number[] = [];
  for (let pas = 16; pas >= 1; pas /= 2) for (let i = 0; i < N; i += pas) if (!ordre.includes(i)) ordre.push(i);
  if (!ordre.includes(N - 1)) ordre.splice(6, 0, N - 1);
  const charger = async () => {
    for (let i = ordre.shift(); i !== undefined; i = ordre.shift()) {
      const im = new Image();
      im.src = `${piste.dataset.filmBase}${serie}/${String(i).padStart(3, '0')}.webp`;
      const n = i;
      await im.decode().then(
        () => (images[n] = im),
        () => undefined,
      );
      if (Math.abs(n - cible) < 9) reveiller();
    }
  };

  const proche = (i: number) => {
    for (let d = 0; d < N; d++) {
      if (images[i - d]) return i - d;
      if (images[i + d]) return i + d;
    }
    return -1;
  };

  let cible = 0;
  let lisse = 0;
  let id = 0;
  let avant = 0;

  const dessiner = () => {
    const i = proche(Math.round(lisse));
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const change = canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr);
    if (i < 0 || (i === derniere && !change)) return;
    if (change) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const im = images[i]!;
    const k = Math.max(canvas.width / im.naturalWidth, canvas.height / im.naturalHeight);
    const iw = im.naturalWidth * k;
    const ih = im.naturalHeight * k;
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, (canvas.width - iw) / 2, (canvas.height - ih) / 2, iw, ih);
    canvas.style.opacity = '1';
    derniere = i;
  };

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
    dessiner();
    const p = lisse / (N - 1);
    montrer(titre, 1 - smooth(p, 0.07, 0.15), -90 * smooth(p, 0, 0.15));
    paroles.forEach((el) => {
      const de = Number(el.dataset.de);
      const a = Number(el.dataset.a);
      const entre = smooth(p, de, de + 0.035);
      const sort = smooth(p, a - 0.03, a);
      montrer(el, entre * (1 - sort), 46 * (1 - entre) - 46 * sort);
    });
    piste.style.setProperty('--voile', (1 - 0.8 * smooth(p, 0.82, 0.96)).toFixed(3));
    id = lisse === cible ? 0 : requestAnimationFrame(image);
  };
  function reveiller() {
    if (id) return;
    avant = performance.now();
    derniere = -1;
    id = requestAnimationFrame(image);
  }
  const lire = () => {
    // La fin de course laisse le temps de lire dans l'objectif.
    cible = clamp(avancement(piste) / 0.86) * (N - 1);
    reveiller();
  };
  window.addEventListener('scroll', lire, { passive: true });
  window.addEventListener('resize', lire);
  lire();
  // Quatre files : assez pour remplir le réseau sans bloquer la page.
  for (let k = 0; k < 4; k++) void charger();
};
