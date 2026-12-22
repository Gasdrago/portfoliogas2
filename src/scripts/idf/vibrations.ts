import { reducedMotion } from '../motion';

/**
 * Le rythme de chaque compagnon sur la manette, traduit des adjectifs du dossier
 * (« scénarisées », « légères », « engageantes », « douce et progressive »).
 * Chaque fonction donne une intensité 0 → 1 à l'instant t, en secondes.
 */
const choc = (t: number, a: number, d: number) => (t < a ? 0 : Math.exp(-(t - a) / d));
const rythmes: Record<string, { force: (t: number) => number; motif: number[] }> = {
  animateur: {
    // Le suspense monte, puis éclate.
    force: (t) => {
      const u = t % 3.4;
      return u < 2 ? 0.55 * (u / 2) ** 2 : u < 2.2 ? 0.05 : choc(u, 2.2, 0.32);
    },
    motif: [30, 90, 45, 70, 70, 50, 110, 160, 380],
  },
  mentor: {
    // Un repère léger et régulier.
    force: (t) => 0.42 * choc(t % 1.25, 0.1, 0.1),
    motif: [35, 700, 35, 700, 35],
  },
  complice: {
    // Trois rebonds, comme un rire.
    force: (t) => {
      const u = t % 1.9;
      return Math.max(0.95 * choc(u, 0.1, 0.09), 0.75 * choc(u, 0.36, 0.09), 0.9 * choc(u, 0.62, 0.16));
    },
    motif: [90, 110, 70, 110, 160],
  },
  calme: {
    // Une respiration.
    force: (t) => 0.3 * (0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / 4.6)),
    motif: [20, 60, 25, 60, 30, 60, 25, 60, 20],
  },
};

export const initVibrations = (): void => {
  document.querySelectorAll<HTMLElement>('[data-rythme]').forEach((zone) => {
    const rythme = rythmes[zone.dataset.rythme ?? ''];
    const canvas = zone.querySelector('canvas');
    const objet = zone.querySelector<HTMLElement>('[data-objet]');
    const bouton = zone.querySelector<HTMLButtonElement>('[data-ressentir]');
    if (!rythme || !canvas || !objet) return;
    const g = canvas.getContext('2d')!;

    const tracer = (t: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      g.beginPath();
      for (let x = 0; x <= w; x += 1) {
        const u = t - (w - x) / 95;
        const y = h / 2 + Math.sin(u * 62) * rythme.force(u + 20) * h * 0.46;
        if (x) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.strokeStyle = '#26309b';
      g.lineWidth = 1.6;
      g.lineJoin = 'round';
      g.stroke();
      const f = rythme.force(t + 20);
      objet.style.setProperty('--f', f.toFixed(3));
      objet.style.setProperty('--s', Math.sin(t * 62).toFixed(3));
    };

    if (reducedMotion()) {
      tracer(3);
      objet.style.setProperty('--s', '0');
    } else {
      let id = 0;
      const boucle = (t: number) => {
        tracer(t / 1000);
        id = requestAnimationFrame(boucle);
      };
      new IntersectionObserver(([e]) => {
        cancelAnimationFrame(id);
        if (e.isIntersecting) id = requestAnimationFrame(boucle);
      }).observe(zone);
    }

    // Sur un téléphone qui sait vibrer, on peut vraiment le sentir.
    if (bouton && 'vibrate' in navigator && window.matchMedia('(pointer: coarse)').matches) {
      bouton.hidden = false;
      bouton.addEventListener('click', () => navigator.vibrate(rythme.motif));
    }
  });
};
