/** L'application Sun Scan : quatre écrans, deux lieux, deux gestes d'alerte. */
export const initAppli = (): void => {
  const racine = document.querySelector<HTMLElement>('[data-appli]');
  if (!racine) return;
  const app = racine.querySelector<HTMLElement>('[data-appli-app]')!;
  const menu = racine.querySelector<HTMLElement>('[data-appli-menu]')!;
  const dit = racine.querySelector<HTMLElement>('[data-appli-dit]')!;
  const ecrans = Array.from(racine.querySelectorAll<HTMLElement>('[data-appli-ecran]'));
  const onglets = Array.from(racine.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const localiser = racine.querySelector<HTMLButtonElement>('[data-appli-geste="localiser"]')!;

  const localise = (oui: boolean) => {
    app.classList.toggle('est-localise', oui);
    localiser.setAttribute('aria-pressed', String(oui));
    localiser.querySelector('span')!.textContent = oui ? 'Voir l’image' : 'Localiser';
  };

  const montrer = (id: string) => {
    app.dataset.ecran = id;
    ecrans.forEach((e) => (e.hidden = e.dataset.appliEcran !== id));
    onglets.forEach((o) => {
      const actif = o.dataset.appliVers === id;
      o.setAttribute('aria-selected', String(actif));
      o.tabIndex = actif ? 0 : -1;
    });
    menu.inert = id === 'demarrage' || id === 'alerte';
    menu.querySelectorAll<HTMLElement>('button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.appliVers === id)));
    localise(false);
    dit.textContent = '';
    // Noyade et baignade n'ont de sens qu'à la plage.
    if (id === 'alerte') lieu('plage');
  };

  const lieu = (nom: string) => {
    racine.dataset.lieu = nom;
    racine.querySelectorAll('[data-appli-lieu]').forEach((b) => b.setAttribute(b.hasAttribute('aria-checked') ? 'aria-checked' : 'aria-pressed', String(nom === 'neige')));
  };

  racine.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.appliVers) montrer(b.dataset.appliVers);
    else if ('appliLieu' in b.dataset) {
      const neige = racine.dataset.lieu !== 'neige';
      lieu(neige ? 'neige' : 'plage');
      if (neige || app.dataset.ecran !== 'demarrage') montrer('demarrage');
    } else if (b.dataset.appliGeste === 'localiser') localise(!app.classList.contains('est-localise'));
    else if (b.dataset.appliGeste === 'appeler') dit.textContent = 'Appel des secours…';
  });

  racine.querySelector('[role="tablist"]')!.addEventListener('keydown', (e) => {
    const pas = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[(e as KeyboardEvent).key];
    if (!pas) return;
    e.preventDefault();
    const o = onglets[(onglets.indexOf(document.activeElement as HTMLButtonElement) + pas + onglets.length) % onglets.length];
    o.focus();
    montrer(o.dataset.appliVers!);
  });
};
