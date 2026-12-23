import { reducedMotion } from '../motion';
import { clamp, lerp, smooth } from '../recit/outils';
import type { Face, Vue } from './faces';
import { police } from './faces';
import type { Objet } from './objet';

/** Un cadrage : point visé dans l'image (%), grossissement, place à l'écran (0 à 1). */
export interface Prise {
  fx: number;
  fy: number;
  z: number;
  ax: number;
  ay: number;
}
export interface Etat extends Prise {
  debout: boolean;
  face: Face;
  vue?: Vue;
}

const RATIO = 16 / 9;
const DEBOUT = -11;
const COUCHE = -90;

/** Un seul contexte 3D pour la page : le losange passe d'une scène à l'autre. */
let objet: Promise<Objet | null> | null = null;
const charger = (): Promise<Objet | null> =>
  (objet ??= Promise.all([import('./objet'), police()])
    .then(([m]) => m.creerObjet())
    .catch(() => null));

export const melange = (a: Prise, b: Prise, t: number): Prise => ({
  fx: lerp(a.fx, b.fx, t),
  fy: lerp(a.fy, b.fy, t),
  z: a.z * (b.z / a.z) ** t,
  ax: lerp(a.ax, b.ax, t),
  ay: lerp(a.ay, b.ay, t),
});

/** Transformation CSS qui pose un rectangle w × h sur quatre points (haut gauche, sens horaire). */
const poserSur = (w: number, h: number, p: [number, number][]): string => {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const [dx1, dx2, dx3] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3];
  const [dy1, dy2, dy3] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const i = (dx1 * dy3 - dx3 * dy1) / det;
  const [a, b, c, d] = [x1 - x0 + g * x1, x3 - x0 + i * x3, y1 - y0 + g * y1, y3 - y0 + i * y3];
  return `matrix3d(${[a / w, c / w, 0, g / w, b / h, d / h, 0, i / h, 0, 0, 1, 0, x0, y0, 0, 1].map((v) => +v.toFixed(8)).join(',')})`;
};

/**
 * Le tableau de bord : une image calculée, des détails en plus haute définition
 * aux endroits où l'on s'approche, et le losange en temps réel par-dessus.
 * `composer` reçoit l'avancement en hauteurs d'écran et renvoie le cadrage voulu.
 */
export const planche = (
  piste: HTMLElement,
  composer: (u: number, portrait: boolean, W: number, Ht: number) => Etat,
  { entree = false }: { entree?: boolean } = {},
): void => {
  const zone = piste.querySelector<HTMLElement>('[data-planche]')!;
  const couches = Array.from(zone.querySelectorAll<HTMLElement>('[data-r]')).map((el) => ({ el, r: JSON.parse(el.dataset.r!) as number[] }));
  const couche = zone.querySelector<HTMLElement>('[data-pl-couche]')!;
  const ecran = zone.querySelector<HTMLElement>('[data-pl-ecran]')!;
  const coins = JSON.parse(ecran.dataset.coins!) as [number, number][];
  const poses = Array.from(piste.querySelectorAll<HTMLElement>('[data-pose]')).map((el) => ({ el, p: JSON.parse(el.dataset.pose!) as number[] }));
  const fixe = reducedMotion();

  let [W, Ht, w0, h0, course] = [0, 0, 0, 0, 1];
  let o: Objet | null = null;
  let angle = entree && !fixe ? COUCHE : DEBOUT;
  let vitesse = 0;
  let lueur = 0;
  let depart = 0;

  const mesurer = () => {
    W = zone.clientWidth;
    Ht = zone.clientHeight;
    w0 = Math.max(W, Ht * RATIO);
    h0 = w0 / RATIO;
    course = Math.max(1, piste.offsetHeight - Ht);
    for (const { el, r } of couches) Object.assign(el.style, { width: `${(w0 * r[2]) / 100}px`, height: `${(h0 * r[3]) / 100}px` });
    // L'interface est composée à peu près à sa taille finale : le texte reste net une fois posé.
    ecran.style.setProperty('--e', `${((w0 * 0.285 * 1.5) / 1280).toFixed(4)}px`);
    ecran.style.transform = poserSur(ecran.offsetWidth, ecran.offsetHeight, coins.map(([x, y]) => [(x / 100) * w0, (y / 100) * h0]));
  };

  let dernier = '';
  const dessiner = (u: number, dt: number, t: number, force = false) => {
    const e = composer(u, W / Ht < 0.85, W, Ht);
    const [w, h] = [w0 * e.z, h0 * e.z];
    // L'image couvre toujours le bas et les côtés ; en haut, elle se fond dans le noir de la page.
    const x = clamp(e.ax * W - (e.fx / 100) * w, W - w, 0);
    const y = Math.max(e.ay * Ht - (e.fy / 100) * h, Ht - h);
    const cle = `${x.toFixed(2)} ${y.toFixed(2)} ${e.z.toFixed(4)}`;
    const bouge = cle !== dernier;
    if (bouge) {
      dernier = cle;
      for (const { el, r } of couches)
        el.style.transform = `translate3d(${(x + (w * r[0]) / 100).toFixed(2)}px, ${(y + (h * r[1]) / 100).toFixed(2)}px, 0) scale(${e.z.toFixed(5)})`;
      ecran.parentElement!.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${e.z.toFixed(5)})`;
      for (const { el, p } of poses) el.style.transform = `translate3d(${(x + (w * p[0]) / 100).toFixed(1)}px, ${(y + (h * p[1]) / 100).toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
    if (!o) return;

    // Le ressort de la charnière : un rappel franc, à peine amorti.
    const attend = entree && t - depart < 0.35 && !fixe;
    const but = e.debout && !attend ? DEBOUT : COUCHE;
    const [avant, eclat] = [angle, lueur];
    if (fixe) angle = but;
    else {
      vitesse += ((but - angle) * 46 - vitesse * 11.5) * dt;
      angle += vitesse * dt;
      if (Math.abs(but - angle) < 0.02 && Math.abs(vitesse) < 0.05) [angle, vitesse] = [but, 0];
      if (angle < COUCHE) [angle, vitesse] = [COUCHE, 0];
    }
    const allume = e.debout && angle > -30 ? 1 : 0;
    lueur = fixe ? allume : lueur + (allume - lueur) * (1 - Math.exp(-dt * 7));
    if (Math.abs(allume - lueur) < 0.004) lueur = allume;
    o.vers(allume ? e.face : 'coupe', e.vue);
    couche.style.opacity = smooth(angle, -45, -88).toFixed(3);
    if (force || bouge || angle !== avant || lueur !== eclat || (lueur > 0 && o.vivant)) o.rendre(W, Ht, { x, y, w, h }, angle, lueur, dt, t);
  };

  mesurer();
  const lire = () => clamp(-piste.getBoundingClientRect().top, 0, course) / Ht;
  let lisse = lire();
  let id = 0;
  let avant = 0;
  let t = 0;
  const image = (now: number) => {
    const dt = Math.min(0.04, (now - avant) / 1000);
    avant = now;
    t += dt;
    const cible = lire();
    lisse = lerp(lisse, cible, 1 - Math.exp(-dt * 13));
    if (Math.abs(cible - lisse) < 0.0004) lisse = cible;
    dessiner(lisse, dt, t);
    id = requestAnimationFrame(image);
  };
  const figer = () => {
    mesurer();
    dernier = '';
    dessiner(fixe ? 0 : lisse, 0, 1, true);
    if (fixe) dessiner(0, 1, 1, true);
  };

  let pris = false;
  const prendre = async () => {
    if (!pris) {
      pris = true;
      const recu = await charger();
      if (!recu) return zone.classList.add('sans-3d');
      o = recu;
      depart = t;
    }
    if (o && o.canvas.parentElement !== zone) {
      // L'autre scène reprend son image fixe.
      o.canvas.parentElement?.classList.remove('a-3d');
      zone.append(o.canvas);
    }
    if (o) {
      zone.classList.add('a-3d');
      figer();
    }
  };

  new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) {
        void prendre();
        if (!id && !fixe) {
          lisse = lire();
          avant = performance.now();
          id = requestAnimationFrame(image);
        }
      } else if (id) {
        cancelAnimationFrame(id);
        id = 0;
      }
    },
    { rootMargin: entree ? '0px' : '30% 0px' },
  ).observe(piste);
  new ResizeObserver(figer).observe(zone);
  figer();
};
