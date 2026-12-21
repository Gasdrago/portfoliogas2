import { VARIANTES, hash, stamp } from './dessin';
import { ajuster, avancement, boucle, palier } from './outils';
import { reducedMotion } from '../motion';

/** Bande de terrain : défilement vertical converti en travelling latéral. */
export const initTerrain = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-terrain]');
  if (!piste || reducedMotion()) return;
  const bande = piste.querySelector<HTMLElement>('[data-terrain-bande]')!;
  const canvas = piste.querySelector('canvas')!;
  piste.classList.add('est-anime');

  let course = 0;
  const mesurer = () => {
    course = Math.max(0, bande.scrollWidth - window.innerWidth);
    // Un cran de molette fait avancer la bande de deux.
    piste.style.height = `${course * 0.52 + window.innerHeight}px`;
  };
  mesurer();
  window.addEventListener('resize', mesurer);
  window.addEventListener('load', mesurer);

  let pLisse = avancement(piste);
  boucle(piste, (dt, t) => {
    const cible = avancement(piste);
    pLisse += (cible - pLisse) * (1 - Math.exp(-dt * 12));
    if (Math.abs(cible - pLisse) < 0.0002) pLisse = cible;
    bande.style.transform = `translate3d(${-pLisse * course}px, 0, 0)`;

    // Le rang défile avec la bande ; le tracteur y marque l'avancement.
    const { w, h, g, dpr } = ajuster(canvas);
    g.clearRect(0, 0, w, h);
    const cell = h * 0.44;
    const decale = pLisse * course;
    const tx = -h * 0.6 + pLisse * (w + h * 1.2);
    const y = h / 2;
    for (let i = Math.floor(decale / cell) - 1; (i - 1) * cell < decale + w; i++) {
      const x = i * cell + cell / 2 - decale;
      const s = cell * 0.96;
      g.save();
      g.translate(x, y);
      g.rotate(hash(i, 1) * 6.28 + Math.sin(t + i) * 0.04);
      g.drawImage(stamp('salade', Math.floor(hash(i, 2) * VARIANTES), palier(s * dpr)), -s / 2, -s / 2, s, s);
      g.restore();
    }
    const T = h * 1.02;
    g.save();
    g.translate(tx, y);
    g.rotate(Math.PI / 2);
    g.drawImage(stamp('tracteur', 0, 256), -T / 2, -T / 2, T, T);
    g.restore();
  });
};
