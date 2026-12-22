import { reducedMotion } from '../motion';
import type { Machine } from './machine';
import { trier, VOIES } from './tri';

/** Relie la page à la machine : le défilement la fait avancer, le formulaire y glisse une lettre. */
const el = document.querySelector<HTMLElement>('[data-centre]');

const demarrer = (centre: HTMLElement) => {
  const canvas = centre.querySelector('canvas')!;
  const etapes = Array.from(centre.querySelectorAll<HTMLElement>('[data-etape]'));
  let machine: Machine | null = null;

  /* ---- Défilement --------------------------------------------------------- */
  const position = () => {
    const y = -centre.getBoundingClientRect().top;
    // Une étape est « à l'heure » quand son bloc est centré à l'écran.
    const reperes = etapes.map((e) => e.offsetTop + e.offsetHeight / 2 - window.innerHeight / 2);
    if (y <= reperes[0]) return 0;
    for (let i = 1; i < reperes.length; i++) if (y < reperes[i]) return i - 1 + (y - reperes[i - 1]) / (reperes[i] - reperes[i - 1]);
    return reperes.length - 1;
  };
  const suivre = () => machine?.regler(position());

  const charger = async () => {
    try {
      const { creerMachine } = await import('./machine');
      machine = await creerMachine(canvas, centre.dataset.base!, centre.dataset.oiseau!);
    } catch {
      // Sans WebGL ou hors ligne : retour à la page fixe.
      centre.classList.remove('est-anime');
      return;
    }
    suivre();
    new IntersectionObserver(([e]) => machine!.activer(e.isIntersecting && !document.hidden)).observe(centre);
    document.addEventListener('visibilitychange', () => {
      const r = centre.getBoundingClientRect();
      machine!.activer(!document.hidden && r.bottom > 0 && r.top < window.innerHeight);
    });
    window.addEventListener('scroll', suivre, { passive: true });
    window.addEventListener('resize', suivre);
    requestAnimationFrame(() => centre.classList.add('est-pret'));
  };
  // La classe est posée dès l'ouverture du bloc, pour que la page ne saute pas.
  if (centre.classList.contains('est-anime')) charger();

  /* ---- Démonstration ------------------------------------------------------ */
  const form = centre.querySelector('form')!;
  const champ = form.querySelector('input')!;
  const bouton = form.querySelector<HTMLButtonElement>('[type=submit]')!;
  const recu = centre.querySelector<HTMLElement>('[data-recu]')!;
  const erreur = centre.querySelector<HTMLElement>('[data-erreur]')!;
  const mot = (nom: string, texte: string) => (recu.querySelector(`[data-${nom}]`)!.textContent = texte.replace(/« | (?=[»:?!])/g, (c) => c.trim() + '\u00a0'));
  let tour = 0;

  const envoyer = async () => {
    const demande = champ.value.trim();
    erreur.hidden = !!demande;
    champ.toggleAttribute('aria-invalid', !demande);
    if (!demande) return champ.focus();
    const moi = ++tour;
    const r = trier(demande);
    recu.classList.remove('est-la');
    bouton.textContent = 'Lecture…';
    form.setAttribute('aria-busy', 'true');
    if (machine) await machine.envoyer(demande, r.voie);
    if (moi !== tour) return;
    form.removeAttribute('aria-busy');
    bouton.textContent = 'Trier';
    recu.dataset.voie = String(r.voie);
    mot('voie-nom', VOIES[r.voie].nom);
    mot('titre', r.titre);
    mot('texte', r.texte);
    mot('donnees', r.donnees);
    mot('source', r.source);
    mot('cachet-voie', ['SANS IA', 'AVEC IA', 'HUMAIN'][r.voie]);
    mot('cachet-date', new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }).replaceAll('/', '.'));
    void recu.offsetWidth;
    recu.classList.add('est-la');
    recu.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    envoyer();
  });
  centre.querySelectorAll<HTMLButtonElement>('[data-exemple]').forEach((b) =>
    b.addEventListener('click', () => {
      champ.value = b.textContent!.trim();
      envoyer();
    }),
  );
};

if (el) demarrer(el);
