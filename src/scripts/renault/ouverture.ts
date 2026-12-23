import { reducedMotion } from '../motion';
import { smooth } from '../recit/outils';
import { montrer } from '../recit/scene';
import { melange, planche, type Prise } from './planche';

export const initOuverture = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-ouverture]');
  if (!piste) return;
  const [titre, veille, chiffre] = Array.from(piste.querySelectorAll<HTMLElement>('[data-etape]'));
  if (!reducedMotion()) piste.classList.add('est-anime');
  planche(
    piste,
    (u, portrait) => {
      const large: Prise = portrait ? { fx: 58.5, fy: 52.4, z: 1, ax: 0.5, ay: 0.62 } : { fx: 50, fy: 100, z: 1, ax: 0.5, ay: 1 };
      const pres: Prise = portrait ? { fx: 58.5, fy: 52.4, z: 2.7, ax: 0.5, ay: 0.63 } : { fx: 58.5, fy: 52.4, z: 3.5, ax: 0.68, ay: 0.5 };
      const s = 1 - smooth(u, 0.12, 0.6);
      montrer(titre, s, (1 - s) * -40);
      const v = smooth(u, 0.92, 1.15) * (1 - smooth(u, 1.45, 1.7));
      montrer(veille, v, (1 - smooth(u, 0.92, 1.15)) * 30 - smooth(u, 1.45, 1.7) * 30);
      const c = smooth(u, 1.75, 2.05);
      montrer(chiffre, c, (1 - c) * 30);
      return {
        ...melange(large, pres, smooth(u, 0.05, 1.25)),
        debout: true,
        face: u < 1.55 ? 'veille' : u < 2.3 ? 'direction' : 'arrivee',
        vue: u < 1.55 ? {} : u < 2.3 ? { part: 0.35 } : { mot: '18:42' },
      };
    },
    { entree: true },
  );
};
