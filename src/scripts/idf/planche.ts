import type { Eclate } from './eclate';

/**
 * La planche de l'éclaté : le défilement ouvre la manette, puis passe la main à
 * chaque compagnon. Les légendes et les axes sont tracés ici, au-dessus et
 * au-dessous de la 3D.
 */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// En hauteurs de défilement : fermée, ouverture, puis un palier par compagnon.
const OUVRE = 0.25;
const PALIER = 1.7;
const FIN = PALIER + 4;
const TOTAL = FIN + 0.9;

export const planche = (el: HTMLElement): ((p: number) => void) => {
  const canvas = el.querySelector('canvas[data-3d]') as HTMLCanvasElement;
  const fiches = Array.from(el.querySelectorAll<HTMLElement>('[data-fiche]'));
  const onglets = Array.from(el.querySelectorAll<HTMLButtonElement>('[data-onglet]'));
  const notes = Array.from(el.querySelectorAll<HTMLElement>('[data-note]')).map((note) => ({
    el: note,
    piece: note.dataset.note!,
    pour: (note.dataset.pour ?? '').split(' '),
    trait: el.querySelector<SVGPathElement>(`[data-trait="${note.dataset.note}"]`)!,
    dx: Number(note.dataset.x),
    dy: Number(note.dataset.y),
    x: 0,
    y: 0,
    w: 0,
    h: 0,
  }));
  const axes = Array.from(el.querySelectorAll<SVGPathElement>('[data-axe]'));
  const ondes = Array.from(el.querySelectorAll<SVGGElement>('[data-onde]'));

  let vue: Eclate | null = null;
  let s = 0;
  let courante = -1;
  let v: import('three').Vector3;
  let v2: import('three').Vector3;

  const mesurer = () => {
    for (const n of notes) {
      n.w = n.el.offsetWidth;
      n.h = n.el.offsetHeight;
    }
  };

  const etat = () => {
    const i = s < PALIER || s >= FIN ? -1 : Math.min(3, Math.floor(s - PALIER));
    const id = i < 0 ? '' : fiches[i + 1].dataset.fiche!;
    const montree = s >= FIN ? fiches.length - 1 : i + 1;
    const ouvert = s < PALIER ? clamp((s - OUVRE) / (PALIER - OUVRE - 0.45)) : s > FIN ? 1 - clamp((s - FIN) / 0.5) : 1;
    vue?.regler({ ouvert, jeu: id || null, tour: s >= FIN ? -0.35 : 0.75 - 1.2 * clamp(s / (PALIER - 0.4)) });
    if (courante !== montree) {
      courante = montree;
      fiches.forEach((f, k) => {
        const actif = k === montree;
        f.classList.toggle('est-active', actif);
        f.inert = !actif;
      });
      onglets.forEach((o, k) => o.setAttribute('aria-pressed', String(k === i)));
    }
    const legende = ouvert > 0.8;
    for (const n of notes) {
      const visible = legende && (id ? n.pour.includes(id) : n.pour.includes('tous') || window.innerWidth >= 900);
      n.el.classList.toggle('est-visible', visible);
      n.trait.classList.toggle('est-visible', visible);
    }
    el.classList.toggle('est-ouverte', legende);
  };

  const tracer = () => {
    if (!vue) return;
    const c = vue.cadre();
    const posees: typeof notes = [];
    for (const n of notes) {
      // Les légendes gardent leur place autour de l'objet, sans sortir de la feuille.
      n.x = clamp(c.x + n.dx * c.u, 6, canvas.clientWidth - n.w - 6);
      n.y = clamp(c.y + n.dy * c.u, 6, canvas.clientHeight - n.h - 6);
      if (n.el.classList.contains('est-visible')) {
        for (const o of posees) if (n.x < o.x + o.w && o.x < n.x + n.w && Math.abs(n.y - o.y) < n.h) n.y = o.y + n.h;
        posees.push(n);
      }
      n.el.style.translate = `${n.x.toFixed(1)}px ${n.y.toFixed(1)}px`;
      if (!n.el.classList.contains('est-visible')) continue;
      vue.projeter(n.piece, v);
      // Le trait part du bord de l'étiquette le plus proche de la pièce.
      const bas = v.y > n.y + n.h / 2;
      let d: string;
      if (v.x > n.x - 14 && v.x < n.x + n.w + 14) {
        const x0 = clamp(v.x, n.x + 12, n.x + n.w - 12);
        const y0 = n.y + (bas ? n.h : 0);
        d = `M${x0} ${y0} Q${x0} ${(y0 + v.y) / 2} ${v.x} ${v.y}`;
      } else {
        const x0 = v.x > n.x ? n.x + n.w + 4 : n.x - 4;
        const y0 = n.y + n.h / 2;
        d = `M${x0} ${y0} Q${(x0 + v.x) / 2} ${y0} ${v.x} ${v.y}`;
      }
      n.trait.setAttribute('d', `${d} m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0`);
    }
    for (const a of axes) {
      const [de, vers] = a.dataset.axe!.split(' ');
      vue.projeter(de, v);
      vue.projeter(vers, v2);
      a.setAttribute('d', `M${v.x} ${v.y} L${v2.x} ${v2.y}`);
    }
    for (const o of ondes) {
      const force = vue.force(o.dataset.onde!);
      vue.projeter(o.dataset.onde!, v);
      o.setAttribute('transform', `translate(${v.x.toFixed(1)} ${v.y.toFixed(1)}) scale(${((Number(o.dataset.taille) * c.u * (0.8 + 0.35 * force)) / 146).toFixed(3)})`);
      o.style.opacity = String(clamp(force * 1.7));
    }
  };

  const charger = async () => {
    const [{ creerEclate }, { Vector3 }] = await Promise.all([import('./eclate'), import('three')]);
    v = new Vector3();
    v2 = new Vector3();
    vue = await creerEclate(canvas, el.dataset.modele!, tracer);
    etat();
    mesurer();
    el.classList.add('est-prete');
    new IntersectionObserver(([e]) => vue!.activer(e.isIntersecting)).observe(el);
  };
  new IntersectionObserver(
    (e, obs) => {
      if (!e.some((x) => x.isIntersecting)) return;
      obs.disconnect();
      // Sans WebGL, l'image fixe et les quatre fiches restent en place.
      charger().catch(() => {
        el.classList.add('est-fixe');
        fiches.forEach((f) => (f.inert = false));
      });
    },
    { rootMargin: '150% 0px' },
  ).observe(el);
  new ResizeObserver(mesurer).observe(canvas);
  document.fonts?.ready.then(mesurer);

  onglets.forEach((o, i) =>
    o.addEventListener('click', () => {
      const r = el.getBoundingClientRect();
      const course = r.height - window.innerHeight;
      window.scrollTo({ top: window.scrollY + r.top + ((PALIER + i + 0.5) / TOTAL) * course, behavior: 'smooth' });
    }),
  );

  // On peut tourner la manette à la main ; le défilement vertical reste libre.
  let x = 0;
  canvas.addEventListener('pointerdown', (e) => {
    x = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    vue?.tourner(-(e.clientX - x) * 0.006);
    x = e.clientX;
  });

  return (p) => {
    s = p * TOTAL;
    etat();
  };
};
