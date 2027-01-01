/**
 * Démarche : choisir un projet remplace les quatre images et leurs phrases.
 * L'image précédente reste dessous pendant que la nouvelle s'ouvre.
 */
export function initDemarche(): void {
  const racine = document.querySelector<HTMLElement>('[data-demarche]');
  if (!racine) return;
  const boutons = [...racine.querySelectorAll<HTMLButtonElement>('[data-choix]')];
  const de = (id: string) => [...racine.querySelectorAll<HTMLElement>(`[data-de="${id}"]`)];
  const charger = (id: string) =>
    Promise.all(
      de(id).map((el) => {
        if (!(el instanceof HTMLImageElement)) return undefined;
        el.loading = 'eager';
        return el.decode().catch(() => undefined);
      }),
    );
  let voulu = boutons.find((b) => b.ariaPressed === 'true')?.dataset.choix ?? '';
  let montre = voulu;

  const montrer = async (id: string) => {
    voulu = id;
    for (const b of boutons) b.ariaPressed = String(b.dataset.choix === id);
    await charger(id);
    // Un autre choix a pu être fait pendant le chargement.
    if (voulu !== id || montre === id) return;
    racine.querySelectorAll('.avant').forEach((el) => el.classList.remove('avant'));
    for (const el of de(montre)) el.classList.replace('est-la', 'avant') && el.classList.remove('arrive');
    for (const el of de(id)) el.classList.add('est-la', 'arrive');
    montre = id;
  };

  for (const b of boutons) {
    const id = b.dataset.choix!;
    b.addEventListener('click', () => void montrer(id));
    b.addEventListener('pointerenter', () => void charger(id), { once: true });
    b.addEventListener('focus', () => void charger(id), { once: true });
  }

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  racine.classList.add('est-animee');
  const vue = new IntersectionObserver(
    (entrees) => {
      if (!entrees.some((e) => e.isIntersecting)) return;
      racine.classList.add('est-vue');
      vue.disconnect();
    },
    { rootMargin: '0px 0px -25% 0px' },
  );
  vue.observe(racine.querySelector('.temps')!);
}
