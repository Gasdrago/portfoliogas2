import { reducedMotion } from '../motion';
import { planche } from './planche';

/**
 * Le cahier s'anime au défilement. Chaque scène [data-scene] reçoit --p (0 → 1) ;
 * l'essentiel du mouvement est ensuite décrit en CSS à partir de cette valeur.
 * Sans JavaScript, ou si l'utilisateur préfère moins de mouvement, tout reste
 * dans son état final (--p vaut 1 par défaut).
 */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v: number, a: number, b: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

interface Scene {
  el: HTMLElement;
  mesure: () => number;
  applique: (p: number) => void;
  p: number;
}

const vh = () => window.innerHeight;

/** Scène épinglée : 0 quand elle touche le haut, 1 quand elle se détache. */
const epingle = (el: HTMLElement) => () => {
  const r = el.getBoundingClientRect();
  return clamp(-r.top / Math.max(1, r.height - vh()));
};
/** Scène traversée : 0 quand elle entre par le bas, 1 quand son milieu passe le tiers haut. */
const traversee = (el: HTMLElement) => () => {
  const r = el.getBoundingClientRect();
  return clamp((vh() * 0.92 - r.top) / (vh() * 0.55 + r.height * 0.6));
};

const regle = (el: HTMLElement, nom: string, v: number) => el.style.setProperty(nom, v.toFixed(4));

/* ---- Couverture : les quatre dessins se colorient ------------------------ */
const couverture = (el: HTMLElement): ((p: number) => void) => {
  const persos = Array.from(el.querySelectorAll<HTMLElement>('[data-perso]'));
  // Un premier compagnon s'anime seul ; les autres suivent le défilement ou le pointeur.
  const ordre = [1, 3, 0, 2];
  const seul = persos.map(() => 0);
  let dernier = 0;
  const poser = () =>
    persos.forEach((perso, i) => {
      const k = ordre[i];
      const auDefil = k === 0 ? 0 : smooth(dernier, (k - 1) * 0.24 + 0.03, (k - 1) * 0.24 + 0.36);
      regle(perso, '--c', Math.max(auDefil, seul[i]));
    });
  const colorier = (i: number) => {
    if (seul[i] > 0) return;
    const debut = performance.now();
    const pas = (t: number) => {
      seul[i] = Math.max(0.001, smooth((t - debut) / 1500, 0, 1));
      poser();
      if (seul[i] < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  };
  window.setTimeout(() => colorier(ordre.indexOf(0)), 1100);
  persos.forEach((perso, i) =>
    perso.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') colorier(i);
    }),
  );
  return (p) => {
    dernier = p;
    poser();
  };
};

/* ---- Compagnons : des feuilles qui se posent l'une sur l'autre ------------ */
const feuilles = (el: HTMLElement): { mesure: () => number; applique: (p: number) => void } => {
  const items = Array.from(el.querySelectorAll<HTMLElement>('[data-feuille]'));
  const pas = () => (items.length > 1 ? items[0].offsetHeight + parseFloat(getComputedStyle(items[0]).marginBottom) : 1);
  let hauteur = pas();
  window.addEventListener('resize', () => (hauteur = pas()));
  return {
    // Position en « feuilles » : i = la feuille i vient de se poser.
    mesure: () => -el.getBoundingClientRect().top / hauteur,
    applique: (p) =>
      items.forEach((f, i) => {
        regle(f, '--e', clamp(1 + ((p - i) * hauteur) / vh()));
        regle(f, '--g', smooth(p, i - 0.42, i + 0.22));
      }),
  };
};

export const initScenes = (): void => {
  const racine = document.querySelector<HTMLElement>('[data-cahier]');
  if (!racine || reducedMotion()) return;
  document.documentElement.classList.add('idf-anime');

  const scenes: Scene[] = Array.from(document.querySelectorAll<HTMLElement>('[data-scene]')).map((el) => {
    const type = el.dataset.scene;
    if (type === 'feuilles') return { el, p: NaN, ...feuilles(el) };
    const extra = type === 'couverture' ? couverture(el) : type === 'eclate' ? planche(el) : undefined;
    return {
      el,
      p: NaN,
      mesure: type === 'passe' ? traversee(el) : epingle(el),
      applique: (p: number) => {
        regle(el, '--p', p);
        extra?.(p);
      },
    };
  });

  let id = 0;
  let avant = 0;
  const image = (now: number) => {
    const k = 1 - Math.exp(-Math.min(0.05, (now - avant) / 1000) * 12);
    avant = now;
    let bouge = false;
    for (const s of scenes) {
      const cible = s.mesure();
      const r = s.el.getBoundingClientRect();
      const loin = r.bottom < -vh() || r.top > vh() * 2;
      const p = Number.isNaN(s.p) || loin ? cible : s.p + (cible - s.p) * k;
      const suivant = Math.abs(cible - p) < 0.0004 ? cible : p;
      if (suivant !== s.p) {
        s.p = suivant;
        s.applique(suivant);
      }
      if (suivant !== cible) bouge = true;
    }
    id = bouge ? requestAnimationFrame(image) : 0;
  };
  const reveiller = () => {
    if (id) return;
    avant = performance.now() - 16;
    id = requestAnimationFrame(image);
  };
  window.addEventListener('scroll', reveiller, { passive: true });
  window.addEventListener('resize', reveiller);
  window.addEventListener('load', reveiller);
  reveiller();
};
