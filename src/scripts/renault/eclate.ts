import { smooth } from '../recit/outils';
import { montrer, scene } from '../recit/scene';

/**
 * Projection des axes de l'objet dans l'image, en % du cadre par centimètre
 * (imprimée par copilote.py). En vue orthographique, écarter une pièce de
 * d centimètres revient exactement à la décaler de d × axe.
 */
const AXES = {
  large: { y: [-3.1, -1.463], z: [0, -5.625] },
  haut: { y: [-2.351, -3.959], z: [0, -3.994] },
};
/** Écart de chaque pièce, en centimètres : profondeur puis hauteur. */
const ECARTS: Record<string, { large: [number, number]; haut: [number, number] }> = {
  verre: { large: [-10.2, 0], haut: [-8.6, 0] },
  dalle: { large: [-6.6, 0], haut: [-5.7, 0] },
  cadre: { large: [-2.8, 0], haut: [-2.6, 0] },
  carte: { large: [1.8, 0], haut: [0.9, 0] },
  coque: { large: [6, 0], haut: [4.2, 0] },
  axe: { large: [6, -1.6], haut: [4.2, -1.6] },
  logement: { large: [6, -3.4], haut: [4.2, -4.4] },
};

export const initEclate = (): void =>
  scene('[data-eclate]', (piste) => {
    // Même condition que la source des images.
    const portrait = window.matchMedia('(max-width: 899px) and (max-aspect-ratio: 1/1)');
    const objet = piste.querySelector<HTMLElement>('[data-ec-objet]')!;
    const pieces = Array.from(objet.querySelectorAll<HTMLElement>('[data-piece]')).map((el) => ({ el, nom: el.dataset.piece! }));
    const [titre, ...textes] = Array.from(piste.querySelectorAll<HTMLElement>('[data-etape]'));
    const N = textes.length;
    // Les sept images arrivent ensemble, bien avant la scène : l'objet n'apparaît qu'entier.
    objet.style.opacity = '0';
    new IntersectionObserver(
      ([e], obs) => {
        if (!e.isIntersecting) return;
        obs.disconnect();
        const images = Array.from(objet.querySelectorAll('img'));
        images.forEach((i) => (i.loading = 'eager'));
        void Promise.allSettled(images.map((i) => i.decode())).then(() => (objet.style.opacity = '1'));
      },
      { rootMargin: '200% 0px' },
    ).observe(piste);
    return (p) => {
      const haut = portrait.matches;
      const u = p * (6.4 - 1);
      const f = objet.offsetWidth / 100;
      const e = smooth(u, 0.15, 1.15) * (1 - smooth(u, 4.75, 5.3));
      const axes = haut ? AXES.haut : AXES.large;
      // Une pièce à la fois est éclairée ; les autres restent en retrait.
      const i = (u - 1.3) / 0.48;
      const entre = smooth(u, 1.1, 1.35) * (1 - smooth(u, 4.65, 4.85));
      for (const { el, nom } of pieces) {
        const [y, z] = ECARTS[nom][haut ? 'haut' : 'large'];
        el.style.transform = `translate3d(${((axes.y[0] * y + axes.z[0] * z) * e * f).toFixed(2)}px, ${((axes.y[1] * y + axes.z[1] * z) * e * f).toFixed(2)}px, 0)`;
        const k = textes.findIndex((t) => t.dataset.pour === nom);
        const choisie = 1 - smooth(Math.abs(i - k - 0.5), 0.45, 0.75);
        el.style.opacity = (1 - entre * (1 - choisie) * 0.72).toFixed(3);
      }
      const s = 1 - smooth(u, 0.45, 0.85);
      montrer(titre, s, (1 - s) * -34);
      textes.forEach((t, k) => {
        const a = k ? smooth(i, k - 0.04, k + 0.22) : smooth(u, 1.15, 1.4);
        const b = k < N - 1 ? smooth(i, k + 0.78, k + 0.98) : smooth(u, 4.62, 4.8);
        montrer(t, a * (1 - b), (1 - a) * 22 - b * 22);
      });
    };
  });
