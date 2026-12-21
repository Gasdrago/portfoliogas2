import { reducedMotion } from '../motion';

export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (v: number, a: number, b: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Distance d'un point au rectangle (0 à l'intérieur). */
export const distRect = (x: number, y: number, r: Rect): number =>
  Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h));

/** Avancement d'une scène collante, de 0 à 1. */
export const avancement = (piste: HTMLElement): number => {
  const r = piste.getBoundingClientRect();
  const course = r.height - window.innerHeight;
  return course <= 0 ? 0 : clamp(-r.top / course);
};

export const ajuster = (canvas: HTMLCanvasElement) => {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const g = canvas.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h, g, dpr };
};

/** Taille de tampon la plus proche au-dessus de la taille affichée. */
export const palier = (px: number): number => (px <= 64 ? 64 : px <= 128 ? 128 : 256);

/**
 * Boucle d'animation active seulement quand la scène est à l'écran.
 * En mouvement réduit, une image est dessinée à chaque appel de `redessiner`.
 */
export const boucle = (cible: HTMLElement, dessiner: (dt: number, t: number) => void) => {
  const fixe = reducedMotion();
  let id = 0;
  let avant = 0;
  let t = 0;
  const image = (now: number) => {
    const dt = Math.min(0.05, (now - avant) / 1000 || 0.016);
    avant = now;
    t += dt;
    dessiner(dt, t);
    id = requestAnimationFrame(image);
  };
  if (!fixe) {
    new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !id) {
          avant = performance.now();
          id = requestAnimationFrame(image);
        } else if (!e.isIntersecting && id) {
          cancelAnimationFrame(id);
          id = 0;
        }
      },
      { rootMargin: '10% 0px' },
    ).observe(cible);
  }
  return {
    fixe,
    redessiner: () => {
      if (fixe) requestAnimationFrame(() => dessiner(0, 3));
    },
  };
};

/** Pointeur lissé, en coordonnées du canvas. Ignoré au doigt. */
export const pointeur = (zone: HTMLElement) => {
  const p = { x: -999, y: -999, force: 0, tx: -999, ty: -999, dedans: false };
  zone.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      const r = zone.getBoundingClientRect();
      p.tx = e.clientX - r.left;
      p.ty = e.clientY - r.top;
      if (!p.dedans) {
        p.x = p.tx;
        p.y = p.ty;
      }
      p.dedans = true;
    },
    { passive: true },
  );
  zone.addEventListener('pointerleave', () => (p.dedans = false));
  return {
    p,
    avancer: (dt: number) => {
      const k = 1 - Math.exp(-dt * 14);
      p.x = lerp(p.x, p.tx, k);
      p.y = lerp(p.y, p.ty, k);
      p.force = lerp(p.force, p.dedans ? 1 : 0, 1 - Math.exp(-dt * 6));
    },
  };
};
