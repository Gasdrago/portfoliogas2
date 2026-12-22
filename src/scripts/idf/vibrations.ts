import { reducedMotion } from '../motion';
import { rythmes } from './rythmes';

export const initVibrations = (): void => {
  document.querySelectorAll<HTMLElement>('[data-rythme]').forEach((zone) => {
    const rythme = rythmes[zone.dataset.rythme ?? ''];
    const canvas = zone.querySelector('canvas');
    const bouton = zone.querySelector<HTMLButtonElement>('[data-ressentir]');
    if (!rythme || !canvas) return;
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
    };

    if (reducedMotion()) {
      tracer(3);
    } else {
      let id = 0;
      const boucle = (t: number) => {
        // Dans la planche épinglée, une seule fiche est visible à la fois.
        if (!zone.closest('[hidden], [inert]')) tracer(t / 1000);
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
