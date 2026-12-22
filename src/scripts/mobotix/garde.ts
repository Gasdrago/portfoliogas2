import { creerEau } from './eau';
import { reducedMotion } from '../motion';

const secondes = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

/** « Vous êtes de garde » : une recherche chronométrée, puis la même avec Sun Scan. */
export const initGarde = (): void => {
  const racine = document.querySelector<HTMLElement>('[data-garde]');
  if (!racine) return;
  const trouver = <T extends HTMLElement>(s: string) => racine.querySelector<T>(s)!;
  const chrono = trouver('[data-garde-chrono]');
  const temps = trouver('[data-garde-temps]');
  const suite = trouver('[data-garde-suite]');
  const ou = trouver('[data-garde-ou]');
  const decision = trouver('[data-garde-decision]');
  const dit = trouver('[data-garde-dit]');
  const mers = Array.from(racine.querySelectorAll<HTMLElement>('[data-garde-mer]'));
  const nageurs = Array.from(racine.querySelectorAll<HTMLButtonElement>('.nageur'));
  let depart = 0;
  let boucle = 0;
  const attentes: number[] = [];
  const plusTard = (ms: number, f: () => void) => attentes.push(window.setTimeout(f, ms));

  const mer = () => mers.find((m) => m.offsetWidth > 0)!;
  const aide = () => mer().querySelector<HTMLButtonElement>('[data-nageur="aide"]')!;
  /** Un nageur assez loin des bords et des commandes pour être vu et touché. */
  const visible = (n: HTMLElement) => {
    const r = n.getBoundingClientRect();
    const c = racine.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const m = r.width * 0.46;
    return x > c.left + m && x < c.right - m && y > c.top + 80 && y < c.bottom - 170;
  };

  const etat = (nom: string) => {
    racine.dataset.etat = nom;
    nageurs.forEach((n) => (n.disabled = nom !== 'veille' || !visible(n)));
  };

  // À chaque garde, la personne en difficulté change de place avec un autre nageur.
  const deplacer = () => {
    const a = aide();
    const autres = nageurs.filter((n) => n !== a && n.parentElement === a.parentElement && visible(n));
    const b = autres[Math.floor(Math.random() * autres.length)];
    if (!b) return;
    for (const v of ['--x', '--y', '--l', '--o']) {
      const t = a.style.getPropertyValue(v);
      a.style.setProperty(v, b.style.getPropertyValue(v));
      b.style.setProperty(v, t);
    }
  };

  const compter = () => {
    chrono.textContent = secondes(performance.now() - depart);
    boucle = requestAnimationFrame(compter);
  };

  const arreter = () => {
    cancelAnimationFrame(boucle);
    attentes.splice(0).forEach(clearTimeout);
  };

  const conclure = (trouvee: boolean) => {
    const t = performance.now() - depart;
    arreter();
    nageurs.forEach((n) => n.classList.remove('est-bien'));
    temps.textContent = trouvee ? `Trouvée en ${secondes(t)}.` : 'Elle était là.';
    suite.textContent = trouvee
      ? 'Et vous saviez que quelqu’un avait besoin d’aide. Reprenez la même scène, avec Sun\u00a0Scan au poste.'
      : 'Une personne en difficulté ne se remarque pas toujours. Reprenez la même scène, avec Sun\u00a0Scan au poste.';
    etat('trouve');
    trouver('[data-garde-resultat]').focus({ preventScroll: true });
  };

  const actions: Record<string, () => void> = {
    avant: () => {
      arreter();
      racine.classList.remove('est-decide');
      etat('avant');
      trouver('[data-garde-aller="veille"]').focus({ preventScroll: true });
    },
    veille: () => {
      arreter();
      window.scrollTo({ top: racine.getBoundingClientRect().top + window.scrollY, behavior: reducedMotion() ? 'auto' : 'smooth' });
      deplacer();
      etat('veille');
      depart = performance.now();
      compter();
      dit.textContent = 'La garde commence. Touchez la personne en difficulté.';
    },
    passe: () => conclure(false),
    scan: () => {
      racine.classList.remove('est-decide');
      etat('scan');
      const r = aide().getBoundingClientRect();
      const x = (r.left + r.width / 2) / window.innerWidth;
      ou.textContent = `Zone de baignade, ${x < 0.4 ? 'à gauche' : x > 0.6 ? 'à droite' : 'en face'} du poste`;
      plusTard(reducedMotion() ? 0 : 1500, () => {
        etat('alerte');
        trouver('[data-garde-alerte]').focus({ preventScroll: true });
        dit.textContent = `Alerte : noyade. ${ou.textContent}.`;
      });
    },
    localise: () => decider('Vous savez où nager. La caméra a montré, vous avez décidé.'),
    appelle: () => decider('Les secours sont prévenus. La caméra a montré, vous avez décidé.'),
  };
  const decider = (texte: string) => {
    decision.textContent = texte;
    racine.classList.add('est-decide');
    trouver('[data-garde-fin]').focus({ preventScroll: true });
    dit.textContent = texte;
  };

  // Les zones de deux nageurs peuvent se chevaucher : on retient le plus proche du pointeur.
  const plusProche = (touche: HTMLButtonElement, e: MouseEvent) => {
    if (!e.detail) return touche; // au clavier, le bouton fait foi
    const distance = (n: HTMLElement) => {
      const r = n.getBoundingClientRect();
      return Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height * 0.56)) / r.width;
    };
    return nageurs.filter((n) => !n.disabled && n.offsetWidth).reduce((a, n) => (distance(n) < distance(a) ? n : a), touche);
  };

  racine.addEventListener('click', (e) => {
    let b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.dataset.gardeAller) return actions[b.dataset.gardeAller]?.();
    if (racine.dataset.etat !== 'veille') return;
    b = plusProche(b, e);
    if (b.dataset.nageur === 'aide') return conclure(true);
    b.classList.add('est-bien');
    dit.textContent = 'Tout va bien pour cette personne.';
    window.setTimeout(() => b.classList.remove('est-bien'), 1300);
  });

  mers.forEach((m) => creerEau(m));
};
