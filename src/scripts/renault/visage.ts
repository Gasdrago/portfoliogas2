import { reducedMotion } from '../motion';
import { fondre, type Nom } from './traits';

/** Un signe à deux traits qui passe d'un état à l'autre en un tiers de seconde. */
export const creerVisage = (path: SVGPathElement) => {
  let de = (path.dataset.signe ?? 'accueil') as Nom;
  let vers = de;
  let t0 = 0;
  let id = 0;
  const poser = (q: number) => {
    const { d, e } = fondre(de, vers, q);
    path.setAttribute('d', d);
    path.setAttribute('stroke-width', e.toFixed(3));
  };
  const image = (now: number) => {
    const q = Math.min(1, (now - t0) / 340);
    poser(1 - (1 - q) ** 3);
    id = q < 1 ? requestAnimationFrame(image) : 0;
    if (q === 1) de = vers;
  };
  return {
    vers: (n: Nom) => {
      if (n === vers) return;
      if (id) de = vers;
      vers = n;
      if (reducedMotion()) {
        de = n;
        return poser(1);
      }
      t0 = performance.now();
      cancelAnimationFrame(id);
      id = requestAnimationFrame(image);
    },
    get signe() {
      return vers;
    },
  };
};
