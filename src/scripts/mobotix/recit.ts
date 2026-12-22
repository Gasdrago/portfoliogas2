import { clamp, lerp, smooth } from '../recit/outils';
import { montrer, scene } from '../recit/scene';
import { finePointer } from '../motion';

const un = <T extends Element = HTMLElement>(piste: HTMLElement, s: string) => piste.querySelector<T & HTMLElement>(s)!;
const tous = (piste: HTMLElement, s: string) => Array.from(piste.querySelectorAll<HTMLElement>(s));

/** Le soleil se lève, puis devient l'œil d'une caméra. */
const soleil = (piste: HTMLElement) => {
  const [astre, oeil, titre, mer, nuit, pied, viseur] = ['astre', 'oeil', 'titre', 'mer', 'nuit', 'pied', 'viseur'].map((n) => un(piste, `[data-s-${n}]`));
  const paroles = tous(piste, '[data-s-parole]');
  const regard = { x: 0, y: 0 };
  let p = 0;

  const placer = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const large = w >= 900;
    const horizon = h * 0.74;
    const d = astre.offsetWidth;
    const monte = smooth(p, 0.02, 0.2);
    const x = w * (large ? 0.7 : 0.5);
    const y = lerp(horizon - (large ? 0 : d * 0.04), h * (large ? 0.42 : 0.34), monte) + (large ? h * 0.07 * smooth(p, 0.26, 0.4) : 0);
    astre.style.transform = `translate3d(${(x - d / 2).toFixed(1)}px, ${(y - d / 2).toFixed(1)}px, 0)`;
    // Sous l'horizon, le disque est caché par la mer.
    const cache = p < 0.2 ? Math.max(0, y + d / 2 - horizon) : 0;
    astre.style.clipPath = `inset(0 -1px ${cache.toFixed(1)}px -1px)`;
    titre.style.transform = `translate3d(0, ${((large ? h * 0.8 : -h * 0.6) * smooth(p, 0.02, 0.2)).toFixed(1)}px, 0)`;
    montrer(pied, 1 - smooth(p, 0.02, 0.09));
    mer.style.transform = `translate3d(0, ${(74 * (1 - smooth(p, 0.2, 0.34))).toFixed(2)}%, 0)`;
    nuit.style.transform = `translate3d(0, ${(100 * (1 - smooth(p, 0.26, 0.4))).toFixed(2)}%, 0)`;
    oeil.style.setProperty('--ouvre', smooth(p, 0.26, 0.42).toFixed(4));
    oeil.style.setProperty('--doux', smooth(p, 0.66, 0.78).toFixed(4));
    const lit = smooth(p, 0.66, 0.76);
    const gx = lerp(regard.x, large ? -0.9 : 0, lit);
    const gy = lerp(regard.y, large ? 0.1 : 0.9, lit);
    oeil.style.setProperty('--gx', gx.toFixed(3));
    oeil.style.setProperty('--gy', gy.toFixed(3));
    const v = smooth(p, 0.38, 0.45) * (1 - smooth(p, 0.62, 0.68));
    viseur.style.opacity = v.toFixed(3);
    viseur.style.scale = lerp(1.18, 1, smooth(p, 0.38, 0.45)).toFixed(3);
    montrer(paroles[0], smooth(p, 0.4, 0.47) * (1 - smooth(p, 0.62, 0.67)), 40 * (1 - smooth(p, 0.4, 0.47)) - 40 * smooth(p, 0.62, 0.67));
    montrer(paroles[1], smooth(p, 0.7, 0.78), 40 * (1 - smooth(p, 0.7, 0.78)));
    piste.dataset.surface = p > 0.33 ? 'dark' : 'light';
  };

  if (finePointer()) {
    piste.addEventListener(
      'pointermove',
      (e) => {
        const r = astre.getBoundingClientRect();
        const dx = e.clientX - r.left - r.width / 2;
        const dy = e.clientY - r.top - r.height / 2;
        const l = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, l / (r.width * 0.8));
        regard.x = (dx / l) * k;
        regard.y = (dy / l) * k;
        if (p > 0.26) placer();
      },
      { passive: true },
    );
  }
  return (v: number) => {
    p = v;
    placer();
  };
};

/** Trois points, trois objectifs, trois pistes, puis un seul disque. */
const trois = (piste: HTMLElement) => {
  const objectifs = tous(piste, '[data-t-objectif]');
  const pistes = tous(piste, '[data-t-piste]');
  const titres = tous(piste, '[data-t-titre]');
  const fusion = un(piste, '[data-t-fusion]');
  const mots = tous(piste, '[data-t-mot]');
  return (p: number) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const large = w >= 900;
    const d = objectifs[0].offsetWidth;
    const cx = w / 2;
    const entre = large ? Math.min(w * 0.31, d * 1.05) : 0;
    const haut = titres[0].offsetTop + titres[0].offsetHeight + 14;
    const cy = Math.min(Math.max(h * 0.6, haut + 10 + d / 2), h - 12 - d / 2);
    const joint = smooth(p, 0.68, 0.82);
    const place = (i: number) =>
      large ? { x: cx + (i - 1) * entre, y: cy } : { x: cx + (i === 1 ? 1 : -1) * Math.min(w * 0.17, (w - d) / 2 - 8), y: haut + d / 2 + i * Math.min(d * 0.9, (h - 14 - haut - d) / 2) };
    const marge = parseFloat(getComputedStyle(titres[0]).paddingLeft) + titres[0].getBoundingClientRect().left;
    objectifs.forEach((o, i) => {
      const grandit = smooth(p, 0.06 + i * 0.025, 0.2 + i * 0.025);
      const tourne = smooth(p, 0.4 + i * 0.03, 0.46 + i * 0.03);
      const fin = place(i);
      const s = lerp(0.055, 1, grandit);
      const x = lerp(marge + d * 0.0275 + i * d * 0.075, fin.x, grandit);
      const y = lerp(h * (large ? 0.52 : 0.4), fin.y, grandit);
      o.style.transform = `translate3d(${(x - d / 2).toFixed(1)}px, ${(y - d / 2).toFixed(1)}px, 0) scale(${(s * (1 - tourne)).toFixed(4)}, ${s.toFixed(4)})`;
      o.style.visibility = tourne >= 1 ? 'hidden' : 'visible';
      (o.firstElementChild as HTMLElement).style.opacity = smooth(grandit, 0.7, 1).toFixed(3);
    });
    pistes.forEach((o, i) => {
      const tourne = smooth(p, 0.46 + i * 0.03, 0.52 + i * 0.03);
      const fin = place(i);
      const x = lerp(fin.x, cx, joint);
      const y = lerp(fin.y, h / 2, joint);
      o.style.transform = `translate3d(${(x - d / 2).toFixed(1)}px, ${(y - d / 2).toFixed(1)}px, 0) scale(${tourne.toFixed(4)}, 1)`;
      o.style.visibility = tourne <= 0 ? 'hidden' : 'visible';
      (o.firstElementChild as HTMLElement).style.opacity = (1 - smooth(p, 0.7, 0.78)).toFixed(3);
    });
    montrer(titres[0], 1 - smooth(p, 0.38, 0.43), -30 * smooth(p, 0.38, 0.43));
    montrer(titres[1], smooth(p, 0.46, 0.52) * (1 - smooth(p, 0.7, 0.76)), 30 * (1 - smooth(p, 0.46, 0.52)) - 30 * smooth(p, 0.7, 0.76));
    const r = smooth(p, 0.8, 0.9);
    fusion.style.clipPath = `circle(${(p < 0.8 ? 0 : lerp(d / 2, Math.hypot(w, h) / 2 + 4, r * r)).toFixed(1)}px at 50% 50%)`;
    fusion.style.visibility = p < 0.8 ? 'hidden' : 'visible';
    mots.forEach((m, i) => montrer(m, smooth(p, 0.86 + i * 0.03, 0.92 + i * 0.03), 40 * (1 - smooth(p, 0.86 + i * 0.03, 0.92 + i * 0.03))));
    piste.dataset.surface = p > 0.87 ? 'dark' : 'light';
  };
};

/** Le champ de vision s'ouvre depuis le visage et éclaire la citation. */
const regard = (piste: HTMLElement) => {
  const champ = un(piste, '[data-r-champ]');
  const portrait = un(piste, '[data-r-portrait]');
  const cadre = un(piste, '[data-r-cadre]');
  return (p: number) => {
    const c = cadre.getBoundingClientRect();
    const r = portrait.getBoundingClientRect();
    const large = window.innerWidth >= 900;
    const k = smooth(p, 0.12, 0.78);
    // L'œil du portrait
    const x = r.left - c.left + r.width * 0.66;
    const y = r.top - c.top + r.height * 0.46;
    const angle = lerp(0.03, large ? 1.52 : 1.56, k);
    const L = Math.hypot(c.width, c.height) * 40;
    const loin = ([a, b]: number[]) => (large ? [a + L, b] : [a, b + L]);
    const pt = (a: number) => (large ? [x + Math.cos(a) * L, y + Math.sin(a) * L] : [x - Math.sin(a) * L, y + Math.cos(a) * L]);
    const coins = [[x, y], pt(-angle), loin(pt(-angle)), loin(pt(angle)), pt(angle)];
    champ.style.clipPath = `polygon(${coins.map((q) => q.map((v) => `${v.toFixed(1)}px`).join(' ')).join(', ')})`;
    champ.style.opacity = String(clamp(p * 12));
  };
};

export const initRecit = (): void => {
  scene('[data-soleil]', soleil);
  scene('[data-trois]', trois);
  scene('[data-regard]', regard);
};
