import { reducedMotion } from '../motion';
import { smooth } from '../recit/outils';
import { montrer, scene } from '../recit/scene';
import { cadrer, enchainement, police, verre, type Face } from './faces';

export const initChoix = (): void =>
  scene('[data-choix]', (piste) => {
    const etapes = Array.from(piste.querySelectorAll<HTMLElement>('[data-etape]'));
    const mur = piste.querySelector<HTMLElement>('[data-ch-mur]')!;
    const vue = piste.querySelector<HTMLElement>('[data-ch-vue]')!;
    const infos = Array.from(mur.querySelectorAll<HTMLElement>('li')).map((el) => ({ el, tri: Number(el.dataset.tri), rang: 0, total: 1, b: -1 }));
    for (const tri of [1, 2]) {
      const g = infos.filter((x) => x.tri === tri);
      g.forEach((x, i) => Object.assign(x, { rang: i, total: g.length }));
    }
    // Début de chaque étape, en hauteurs d'écran.
    const T = [0, 0.75, 1.75, 2.65, 3.6];
    return (p) => {
      const u = p * 4.6;
      etapes.forEach((el, i) => {
        const a = i ? smooth(u, T[i], T[i] + 0.22) : 1;
        const b = i < T.length - 1 ? smooth(u, T[i + 1] - 0.2, T[i + 1] - 0.02) : 0;
        montrer(el, a * (1 - b), (1 - a) * 26 - b * 26);
      });
      for (const x of infos) {
        const d = T[x.tri] + 0.08 + (x.rang / x.total) * 0.5;
        const b = x.tri ? smooth(u, d, d + 0.2) : 0;
        if (b !== x.b) x.el.style.setProperty('--b', (x.b = b).toFixed(3));
      }
      const v = smooth(u, T[4] - 0.25, T[4] + 0.25);
      montrer(mur, 1 - smooth(u, T[4] - 0.35, T[4]));
      montrer(vue, v);
    };
  });

export const initMoments = (): void => {
  const zone = document.querySelector<HTMLElement>('[data-moments]');
  if (!zone) return;
  const canvas = zone.querySelector<HTMLCanvasElement>('[data-mo-losange]')!;
  const [dit, tait] = [zone.querySelector('[data-mo-dit]')!, zone.querySelector('[data-mo-tait]')!];
  const boutons = Array.from(zone.querySelectorAll<HTMLButtonElement>('button'));
  const fixe = reducedMotion();
  const face = enchainement('veille');
  let [id, avant, t] = [0, 0, 0];
  const dessiner = (dt: number) => {
    const c = cadrer(canvas);
    if (!c) return;
    verre(c.g);
    face.peindre(c.g, dt, (t += dt));
  };
  const image = (now: number) => {
    dessiner(Math.min(0.05, (now - avant) / 1000));
    avant = now;
    // Une fois le signe tracé, plus rien ne tourne.
    id = face.vivant ? requestAnimationFrame(image) : 0;
  };
  const lancer = () => {
    if (fixe) return dessiner(2);
    if (id) return;
    avant = performance.now();
    id = requestAnimationFrame(image);
  };
  const choisir = (b: HTMLButtonElement) => {
    boutons.forEach((x) => x.setAttribute('aria-pressed', `${x === b}`));
    dit.textContent = b.dataset.dit!;
    tait.textContent = b.dataset.tait!;
    face.vers(b.dataset.face as Face, { mot: b.dataset.mot });
    lancer();
  };
  boutons.forEach((b) => b.addEventListener('click', () => choisir(b)));
  void police().then(() => {
    new ResizeObserver(() => dessiner(0)).observe(canvas);
    new IntersectionObserver(
      ([e], obs) => {
        if (!e.isIntersecting) return;
        obs.disconnect();
        // Un choix fait avant que le losange soit visible est gardé.
        choisir(boutons.find((b) => b.getAttribute('aria-pressed') === 'true') ?? boutons[0]);
      },
      { threshold: 0.35 },
    ).observe(canvas);
  });
};
