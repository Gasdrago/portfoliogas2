import { reducedMotion } from '../motion';
import { smooth } from '../recit/outils';
import { montrer } from '../recit/scene';
import { melange, planche, type Prise } from './planche';

/** Départ de chaque étape, en hauteurs d'écran. */
const T = [0, 0.75, 1.85, 2.95, 4.15];
const DIT = {
  attente: 'Une question est posée. Répondez sur le volant.',
  oui: 'Validé : arrivée 18:45, trois minutes de plus.',
  non: 'Refusé : rien ne change, arrivée 18:42.',
};

export const initBord = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-bord]');
  if (!piste) return;
  const textes = Array.from(piste.querySelectorAll<HTMLElement>('[data-etape]'));
  const dit = piste.querySelector<HTMLElement>('[data-bord-dit]')!;
  const coucher = piste.querySelector<HTMLButtonElement>('[data-coucher]')!;
  const anime = !reducedMotion();
  if (anime) {
    piste.classList.add('est-anime');
    dit.textContent = DIT.attente;
  }

  let reponse: 'oui' | 'non' | null = null;
  let releve = false;
  piste.querySelectorAll<HTMLButtonElement>('[data-reponse]').forEach((b) =>
    b.addEventListener('click', () => {
      reponse = b.dataset.reponse as 'oui' | 'non';
      dit.textContent = DIT[reponse];
    }),
  );
  coucher.addEventListener('click', () => {
    releve = !releve;
    coucher.textContent = releve ? 'Le coucher' : 'Le relever';
  });

  planche(piste, (u, portrait) => {
    const P: Prise[] = portrait
      ? [
          { fx: 58.5, fy: 52.4, z: 1, ax: 0.42, ay: 0.6 },
          { fx: 58.5, fy: 52.4, z: 2.2, ax: 0.5, ay: 0.66 },
          { fx: 80, fy: 66, z: 0.8, ax: 0.5, ay: 0.68 },
          { fx: 51, fy: 68, z: 1.12, ax: 0.5, ay: 0.72 },
          { fx: 58.5, fy: 52.4, z: 2, ax: 0.5, ay: 0.7 },
        ]
      : [
          { fx: 50, fy: 100, z: 1, ax: 0.5, ay: 1 },
          { fx: 58.5, fy: 52.4, z: 2.6, ax: 0.7, ay: 0.6 },
          { fx: 80, fy: 66, z: 1.95, ax: 0.64, ay: 0.8 },
          { fx: 50, fy: 75, z: 1.55, ax: 0.6, ay: 0.74 },
          { fx: 58.5, fy: 52.4, z: 2.4, ax: 0.7, ay: 0.62 },
        ];
    const etape = T.reduce((k, d, i) => (u >= d - 0.1 ? i : k), 0);
    let prise = P[0];
    for (let i = 1; i < P.length; i++) prise = melange(prise, P[i], smooth(u, T[i] - 0.42, T[i] + 0.2));
    if (anime)
      textes.forEach((el, i) => {
        const entre = i ? smooth(u, T[i] - 0.02, T[i] + 0.24) : 1;
        const sort = i < T.length - 1 ? smooth(u, T[i + 1] - 0.42, T[i + 1] - 0.18) : 0;
        montrer(el, entre * (1 - sort), (1 - entre) * 28 - sort * 28);
      });
    const repond = etape === 3;
    piste.classList.toggle('repond', repond && anime);
    if (etape < 3 && reponse) {
      reponse = null;
      dit.textContent = DIT.attente;
    }
    if (etape < 4 && releve) {
      releve = false;
      coucher.textContent = 'Le relever';
    }
    return {
      ...prise,
      debout: etape < 4 || releve,
      face: etape === 0 || etape === 4 ? 'veille' : (reponse ?? 'detour'),
      vue: reponse || etape === 0 || etape === 4 ? {} : { part: 1 - smooth(u, T[1], T[4] - 0.4) * 0.65 },
    };
  });
};
