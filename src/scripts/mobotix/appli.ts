import { scene } from '../recit/scene';

/** L'application Sun Scan : elle avance avec la page, et se manipule comme un vrai téléphone. */
export const initAppli = (): void => {
  const racine = document.querySelector<HTMLElement>('[data-appli]');
  if (!racine) return;
  const un = <T extends HTMLElement>(s: string) => racine.querySelector<T>(s)!;
  const tous = (s: string) => Array.from(racine.querySelectorAll<HTMLElement>(s));
  const app = un('[data-appli-app]');
  const menu = un('[data-appli-menu]');
  const dit = un('[data-appli-dit]');
  const localiser = un('[data-appli-geste="localiser"]');
  const appeler = un('[data-appli-geste="appeler"]');
  const etapes = tous('[data-appli-etape]').map((e) => e.dataset.appliEtape!);
  const presser = (b: HTMLElement, oui: boolean) => b.setAttribute('aria-pressed', String(oui));

  const localise = (oui: boolean) => {
    app.classList.toggle('est-localise', oui);
    presser(localiser, oui);
    localiser.querySelector('span')!.textContent = oui ? 'Voir l’image' : 'Localiser';
  };

  const vue = (nom: string) => {
    app.classList.toggle('est-espace', nom === 'espace');
    tous('[data-appli-vue]').forEach((b) => presser(b, b.dataset.appliVue === nom));
  };

  const evenement = (n: number) => {
    tous('[data-appli-evenement]').forEach((b, i) => presser(b, i === n));
    tous('[data-appli-repere]').forEach((c, i) => c.classList.toggle('est-la', i === n));
  };

  const lieu = (nom: 'plage' | 'neige') => {
    racine.dataset.lieu = nom;
    un('[data-appli-lieu]').setAttribute('aria-checked', String(nom === 'neige'));
  };

  const montrer = (id: string) => {
    // Noyade et baignade n'ont de sens qu'à la plage.
    if (id === 'alerte') lieu('plage');
    app.dataset.ecran = id;
    tous('[data-appli-ecran]').forEach((e) => (e.hidden = e.dataset.appliEcran !== id));
    menu.inert = id === 'demarrage' || id === 'alerte';
    menu.querySelectorAll<HTMLElement>('button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.appliVers === id)));
    localise(false);
    vue('ages');
    evenement(id === 'accueil' ? 0 : -1);
    dit.textContent = '';
    appeler.querySelector('span')!.textContent = 'Appeler';

    const etape = racine.dataset.lieu === 'neige' ? 'montagne' : id;
    racine.dataset.fond = etape;
    tous('[data-appli-etape]').forEach((e) => e.toggleAttribute('aria-current', e.dataset.appliEtape === etape));
    tous('[data-appli-aller]').forEach((b) => presser(b, b.dataset.appliAller === etape));
  };

  const etape = (id: string) => {
    lieu(id === 'montagne' ? 'neige' : 'plage');
    montrer(id === 'montagne' ? 'accueil' : id);
  };

  let courante = 0;
  /** Un onglet choisi : les étapes traversées pour l'atteindre ne s'affichent pas. */
  let saut = 0;
  scene('[data-appli]', () => (p) => {
    const n = Math.min(etapes.length - 1, Math.floor(p * etapes.length));
    if (n === courante || performance.now() < saut) return;
    courante = n;
    etape(etapes[n]);
  });

  racine.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    const d = b.dataset;
    if (d.appliVers) montrer(d.appliVers);
    else if (d.appliAller) {
      const n = etapes.indexOf(d.appliAller);
      if (!racine.classList.contains('est-anime')) return etape(d.appliAller);
      // La page va à l'étape : le défilement et l'écran restent d'accord.
      const course = racine.offsetHeight - (racine.firstElementChild as HTMLElement).offsetHeight;
      courante = n;
      saut = performance.now() + 600;
      etape(d.appliAller);
      window.scrollTo({ top: racine.getBoundingClientRect().top + window.scrollY + (course * (n + 0.5)) / etapes.length, behavior: 'instant' });
    } else if ('appliLieu' in d) {
      lieu(racine.dataset.lieu === 'neige' ? 'plage' : 'neige');
      montrer('demarrage');
    } else if (d.appliVue) vue(d.appliVue);
    else if (d.appliEvenement) evenement(b.getAttribute('aria-pressed') === 'true' ? -1 : Number(d.appliEvenement));
    else if (d.appliGeste === 'localiser') localise(!app.classList.contains('est-localise'));
    else if (d.appliGeste === 'appeler') dit.textContent = appeler.querySelector('span')!.textContent = 'Appel des secours…';
  });
};
