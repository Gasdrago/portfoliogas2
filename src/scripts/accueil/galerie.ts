/**
 * Galerie de l'accueil : chaque projet occupe l'écran, le suivant glisse dessus.
 * --e : entrée du panneau (0 en bas de l'écran, 1 en place) ; --s : recouvrement par le suivant.
 * `est-la` : le panneau est assez visible pour jouer son animation.
 */
export function initGalerie(): void {
  const racine = document.querySelector<HTMLElement>('[data-galerie]');
  if (!racine || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const pans = [...racine.querySelectorAll<HTMLElement>('[data-pan]')];
  const borne = (x: number) => Math.min(Math.max(x, 0), 1);
  let demande = 0;

  const peindre = () => {
    demande = 0;
    // Les panneaux collent en haut : seule la liste donne la vraie position.
    const haut = racine.getBoundingClientRect().top;
    const h = pans[0].offsetHeight;
    const vue = innerHeight;
    pans.forEach((pan, i) => {
      const y = haut + i * h;
      const e = borne((vue - y) / vue);
      const s = i < pans.length - 1 ? borne((vue - y - h) / vue) : 0;
      // Hors champ ou recouvert : rien à peindre.
      const cache = s >= 1;
      pan.classList.toggle('est-couvert', cache);
      if (cache || e <= 0) return;
      pan.style.setProperty('--e', e.toFixed(4));
      pan.style.setProperty('--s', s.toFixed(4));
      if (e > 0.4) pan.classList.add('est-la');
    });
  };
  const demander = () => (demande ||= requestAnimationFrame(peindre));
  racine.classList.add('est-animee');
  addEventListener('scroll', demander, { passive: true });
  addEventListener('resize', demander, { passive: true });
  peindre();
}
