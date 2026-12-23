import { reducedMotion } from '../motion';
import { ajuster, clamp, lerp, smooth } from '../recit/outils';
import { montrer, scene } from '../recit/scene';
import { H, contour, peindre, police, verre } from './faces';

const PAS = 21;
/** Part de la course d'élan dans le parcours. */
const ELAN = 0.3;

/** Le saut : course debout, envol, passage sur le dos, réception debout. */
const pose = (q: number, w: number, h: number) => {
  const portrait = w < h;
  const k = (portrait ? Math.min(w * 0.2, h * 0.13) : Math.min(h * 0.21, w * 0.14)) / (2 * H);
  const sol = h * (portrait ? 0.93 : 0.95) - H * k;
  const [x0, x1, x2] = portrait ? [-0.12, 0.26, 0.82] : [-0.06, 0.4, 0.89];
  const haut = sol - h * (portrait ? 0.4 : 0.6);
  const barre = { x: lerp(x1, x2, 0.5) * w, y: haut + 41 * k + 14 };
  if (q < ELAN) return { x: lerp(x0, x1, q / ELAN) * w, y: sol, a: 0, k, sol, barre };
  const u = (q - ELAN) / (1 - ELAN);
  return { x: lerp(x1, x2, u) * w, y: lerp(sol, haut, 4 * u * (1 - u)), a: Math.PI * (u - Math.sin(u * Math.PI * 2) * 0.06), k, sol, barre };
};

const dessiner = (canvas: HTMLCanvasElement, q: number, allume: number) => {
  const { w, h, g, dpr } = ajuster(canvas);
  if (!w || !h) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const ici = pose(q, w, h);
  const sol = ici.sol + H * ici.k;

  // Le sol, le poteau et la barre vue par la tranche : des paires de traits, comme les signes.
  g.fillStyle = '#050505';
  g.fillRect(0, Math.round(sol) + 1, w, 1);
  for (const d of [-3.5, 1.5]) g.fillRect(ici.barre.x + d, ici.barre.y, 2, sol - ici.barre.y);
  g.fillRect(ici.barre.x - 8, ici.barre.y - 5, 16, 5);

  // Chaque instant du saut laisse sa trace.
  for (let i = 1; i < PAS; i++) {
    const qi = i / PAS;
    if (qi > q - 0.012) break;
    const p = pose(qi, w, h);
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.a);
    g.scale(p.k, p.k);
    contour(g);
    g.fillStyle = '#fff';
    g.fill();
    g.lineWidth = 1.1 / p.k;
    g.strokeStyle = '#050505';
    g.stroke();
    g.fillStyle = '#050505';
    for (const x of [-6.2, 2.6]) g.fillRect(x, -4.6, 3.6, 9.2);
    g.restore();
  }
  g.save();
  g.translate(ici.x, ici.y);
  // Le losange est symétrique : posé, il se lit à nouveau à l'endroit.
  g.rotate(allume > 0 ? 0 : ici.a);
  g.scale(ici.k, ici.k);
  verre(g);
  if (allume > 0) peindre(g, 'direction', { u: allume });
  else peindre(g, 'veille');
  g.restore();
};

export const initFosbury = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-fosbury]');
  if (!piste) return;
  const canvas = piste.querySelector<HTMLCanvasElement>('[data-fo-saut]')!;
  if (reducedMotion()) {
    const fixe = () => dessiner(canvas, 1, 1);
    void police().then(() => new ResizeObserver(fixe).observe(canvas));
    return;
  }
  void police();
  scene('[data-fosbury]', () => {
    const [question, mexico, ici] = Array.from(piste.querySelectorAll<HTMLElement>('[data-etape]'));
    return (p) => {
      const a = 1 - smooth(p, 0.24, 0.3);
      montrer(question, a, (a - 1) * 30);
      const b = smooth(p, 0.31, 0.38) * (1 - smooth(p, 0.62, 0.68));
      montrer(mexico, b, (1 - smooth(p, 0.31, 0.38)) * 30 - smooth(p, 0.62, 0.68) * 30);
      const c = smooth(p, 0.69, 0.76);
      montrer(ici, c, (1 - c) * 30);
      dessiner(canvas, lerp(0.16, 1, clamp(p / 0.72)), clamp((p - 0.74) / 0.12));
    };
  });
};
