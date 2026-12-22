import { clamp, lerp, smooth } from '../recit/outils';
import { montrer, scene } from '../recit/scene';
import { creerSuite } from '../recit/suite';

type Reperes = Record<string, [number, number]>[];

/** Nombre et taille des images de chaque format. */
const FORMATS = {
  l: { n: 84, w: 1600, h: 1000 },
  p: { n: 56, w: 900, h: 1350 },
} as const;

/** L'éclaté : une image par cran de défilement, des légendes accrochées aux pièces. */
export const initEclate = (): void =>
  scene('[data-eclate]', (piste) => {
    const canvas = piste.querySelector('canvas')!;
    const nom = window.innerWidth / window.innerHeight < 0.9 ? 'p' : 'l';
    const f = FORMATS[nom];
    const base = `${piste.dataset.base}${nom}/`;
    const suite = creerSuite(canvas, (i) => `${base}${String(i).padStart(3, '0')}.webp`, f.n, { transparent: true, dprMax: 1.5 });
    const temps = Array.from(piste.querySelectorAll<HTMLElement>('[data-e-temps]'));
    const pieces = Array.from(piste.querySelectorAll<HTMLElement>('[data-e-piece]'));
    const traits = new Map(Array.from(piste.querySelectorAll<SVGPathElement>('[data-e-trait]')).map((t) => [t.dataset.eTrait!, t]));
    let reperes: Reperes = [];
    let dernier = 0;

    // L'image couvre l'écran quand les coques en sortent. Elle se resserre pour
    // montrer la bouée entière, et remonte pour laisser la place au texte.
    let [k, ox, oy] = [1, 0, 0];
    const cadrer = (t: number) => {
      const [w, h] = [canvas.parentElement!.clientWidth, canvas.parentElement!.clientHeight];
      const couvre = Math.max(w / f.w, h / f.h);
      const large = nom === 'l';
      const demonte = smooth(t, 0.36, 0.46) * (1 - smooth(t, 0.64, 0.73));
      const fermee = large ? 1 - smooth(t, 0.26, 0.33) + smooth(t, 0.86, 0.93) : 1 - smooth(t, 0.1, 0.2) + smooth(t, 0.9, 0.98);
      const hauteur = h / (f.h * couvre);
      const serre = large ? Math.min(1, 1.04 * hauteur, (1.02 * w) / (f.w * couvre)) : 0.92 * hauteur;
      const s = lerp(1, serre, fermee + demonte);
      k = couvre * s;
      ox = (w - f.w * k) / 2;
      oy = (h - f.h * k) / 2 - h * (large ? 0.09 * demonte : 0.13 * (fermee + demonte));
      canvas.style.width = `${f.w * couvre}px`;
      canvas.style.height = `${f.h * couvre}px`;
      canvas.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
    };

    const legender = (i: number, a: number) => {
      const r = reperes[Math.round(i)];
      const { clientWidth: w, clientHeight: h } = canvas.parentElement!;
      pieces.forEach((p, rang) => {
        const id = p.dataset.ePiece!;
        const trait = traits.get(id)!;
        const o = r ? clamp(a * (pieces.length + 3) - rang) : 0;
        p.style.opacity = trait.style.opacity = o.toFixed(3);
        if (!r || !o) return;
        const point = (bout: string) => [ox + r[`${id}-${bout}`][0] * f.w * k, oy + r[`${id}-${bout}`][1] * f.h * k];
        if (nom === 'l') {
          // Une légende sur deux passe au-dessus, l'autre en dessous de la pièce.
          const haut = p.dataset.cote === 'h';
          const [x, y] = point(haut ? 'h' : 'b');
          const l = h * 0.075 * o;
          const y1 = haut ? y - 10 - l : y + 10 + l;
          trait.setAttribute('d', `M${x.toFixed(1)} ${(haut ? y - 10 : y + 10).toFixed(1)}V${y1.toFixed(1)}`);
          p.style.transform = `translate(${x.toFixed(1)}px, ${(y1 + (haut ? -6 : 6)).toFixed(1)}px) translate(-50%, ${haut ? -100 : 0}%)`;
        } else {
          const [xa, ya] = point('h');
          const [xb, yb] = point('b');
          const droite = p.dataset.cote === 'h';
          const [x, y] = xa > xb === droite ? [xa, ya] : [xb, yb];
          const bord = droite ? Math.min(w - 12 - p.offsetWidth, x + 34) : Math.max(12 + p.offsetWidth, x - 34);
          trait.setAttribute('d', `M${(x + (droite ? 5 : -5)).toFixed(1)} ${y.toFixed(1)}H${(bord + (droite ? -6 : 6)).toFixed(1)}`);
          p.style.transform = `translate(${bord.toFixed(1)}px, ${y.toFixed(1)}px) translate(${droite ? 0 : -100}%, -50%)`;
        }
      });
    };

    const dessiner = (p: number) => {
      dernier = p;
      const i = clamp((p - 0.05) / 0.87) * (f.n - 1);
      const t = i / (f.n - 1);
      cadrer(t);
      suite.dessiner(i);
      montrer(temps[0], 1 - smooth(t, 0.12, 0.2), -40 * smooth(t, 0.12, 0.2));
      montrer(temps[1], smooth(t, 0.46, 0.53) * (1 - smooth(t, 0.7, 0.75)), 30 * (1 - smooth(t, 0.46, 0.53)));
      montrer(temps[2], smooth(t, 0.92, 0.99), 40 * (1 - smooth(t, 0.92, 0.99)));
      legender(i, smooth(t, 0.47, 0.56) * (1 - smooth(t, 0.68, 0.72)));
    };

    // Rien n'est téléchargé avant l'approche de la section.
    const veille = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        veille.disconnect();
        suite.charger(() => dessiner(dernier));
        fetch(`${piste.dataset.base}reperes-${nom}.json`)
          .then((r) => r.json())
          .then((r: Reperes) => {
            reperes = r;
            dessiner(dernier);
          })
          .catch(() => {});
      },
      { rootMargin: '200% 0px' },
    );
    veille.observe(piste);
    return dessiner;
  });
