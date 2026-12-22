import { reducedMotion } from '../motion';
import type { Machine } from './machine';
import { deplier, ICONES, PHOTO, QUI, type Action, type Plan } from './deplier';

/** Relie la page à la machine : le défilement la fait avancer, le formulaire y glisse une demande. */
const el = document.querySelector<HTMLElement>('[data-centre]');

const demarrer = (centre: HTMLElement) => {
  const canvas = centre.querySelector('canvas')!;
  const bulle = centre.querySelector<HTMLElement>('[data-bulle]')!;
  const etapes = Array.from(centre.querySelectorAll<HTMLElement>('[data-etape]'));
  let machine: Machine | null = null;

  /* ---- Défilement --------------------------------------------------------- */
  const position = () => {
    const y = -centre.getBoundingClientRect().top;
    // Une étape est « à l'heure » quand son bloc est centré à l'écran.
    // Une étape plus haute que l'écran (la démonstration, liste ouverte) l'est dès son début.
    const reperes = etapes.map((e) => e.offsetTop + Math.min(0, (e.offsetHeight - window.innerHeight) / 2));
    if (y <= reperes[0]) return 0;
    for (let i = 1; i < reperes.length; i++) if (y < reperes[i]) return i - 1 + (y - reperes[i - 1]) / (reperes[i] - reperes[i - 1]);
    return reperes.length - 1;
  };
  const suivre = () => machine?.regler(position());

  const charger = async () => {
    try {
      const { creerMachine } = await import('./machine');
      machine = await creerMachine(canvas, centre.dataset.base!, bulle, centre.querySelector<HTMLElement>('.feuille--demo')!);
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
  const liste = recu.querySelector('ol')!;
  const signer = recu.querySelector<HTMLButtonElement>('[data-signer]')!;
  const signe = recu.querySelector<HTMLElement>('[data-signe]')!;
  const consigne = recu.querySelector<HTMLElement>('[data-consigne]')!;
  const plusTard = recu.querySelector<HTMLButtonElement>('[data-suite]')!;
  const paroles = Array.from(centre.querySelectorAll<HTMLElement>('[data-parole]'));
  let tour = 0;
  let plan: Plan | null = null;

  /** Pli parle : dans la bulle au-dessus de l'oiseau, ou dans la carte sur la page fixe. */
  const dire = (texte: string) => {
    if (paroles[0].textContent === texte) return;
    paroles.forEach((p) => (p.textContent = texte));
    machine?.parler(texte);
    if (!reducedMotion()) bulle.firstElementChild!.animate([{ scale: 0.94, opacity: 0.3 }, { scale: 1, opacity: 1 }], { duration: 260, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  };

  const surligner = (choix: number | null) =>
    [...liste.children].forEach((li, i) => {
      li.querySelector('button')!.setAttribute('aria-expanded', String(i === choix));
      li.querySelector<HTMLElement>('.pourquoi')!.hidden = i !== choix;
    });
  const montrer = (choix: number | null) => {
    surligner(choix);
    machine?.montrer(choix === null ? null : choix + 1);
    dire(choix === null ? plan!.mot : plan!.actions[choix].pourquoi);
  };

  const ligne = ({ qui, icone, titre, texte, prevu, pourquoi }: Action, i: number) => {
    const li = document.createElement('li');
    li.dataset.qui = String(qui);
    li.innerHTML = `<button type="button" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[icone]}"/></svg><strong></strong><span class="qui"></span><span class="detail"></span></button><p class="pourquoi" hidden></p>`;
    const b = li.querySelector('button')!;
    b.querySelector('strong')!.textContent = titre;
    b.querySelector('.qui')!.textContent = QUI[qui].nom + (prevu ? ', anticipé' : '');
    b.querySelector('.detail')!.textContent = texte;
    li.querySelector('.pourquoi')!.textContent = pourquoi;
    b.addEventListener('click', () => montrer(b.getAttribute('aria-expanded') === 'true' ? null : i));
    return li;
  };

  const ouvrir = async (nouveau: Plan) => {
    const moi = ++tour;
    plan = nouveau;
    recu.classList.remove('est-la', 'est-signe');
    signe.textContent = '';
    form.setAttribute('aria-busy', 'true');
    dire(nouveau.dePli ? 'J’ai du nouveau pour vous.' : nouveau.photo ? 'Une photo ? Je regarde.' : 'Je lis…');
    if (machine) await machine.ouvrir(nouveau);
    if (moi !== tour) return;
    form.removeAttribute('aria-busy');
    bouton.textContent = 'Déplier';
    consigne.textContent = nouveau.dePli ? 'Trois jours plus tard, Pli écrit le premier.' : 'Touchez une action, Pli vous dit pourquoi.';
    liste.replaceChildren(...nouveau.actions.map(ligne));
    recu.classList.add('est-la');
    dire(nouveau.mot);
  };
  /** En colonne étroite, la scène est au-dessus du formulaire : on y remonte. */
  const voirScene = () => {
    if (machine && window.innerWidth < 900) centre.querySelector('#demo')!.scrollIntoView({ behavior: 'smooth' });
  };

  const envoyer = () => {
    const demande = champ.value.trim();
    erreur.hidden = !!demande;
    champ.toggleAttribute('aria-invalid', !demande);
    if (!demande) return champ.focus();
    bouton.textContent = 'Lecture…';
    ouvrir(deplier(demande));
  };

  signer.addEventListener('click', () => {
    machine?.signer();
    surligner(null);
    voirScene();
    const postier = plan!.actions.some((a) => a.qui === 2);
    signe.textContent = postier ? 'C’est parti. Un postier est prévenu.' : 'C’est parti.';
    recu.querySelector('[data-cachet-date]')!.textContent = new Date()
      .toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
      .replaceAll('/', '.');
    recu.classList.add('est-signe');
    plusTard.hidden = !plan!.suite;
    dire(plan!.suite ? 'Merci ! Je garde un œil dessus. Si ça bouge, je vous écris.' : 'C’est noté. Je reste dans le coin.');
    if (plan!.suite) plusTard.focus({ preventScroll: true });
  });
  plusTard.addEventListener('click', () => {
    voirScene();
    ouvrir(plan!.suite!);
  });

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

  // Pli écoute : il répète ce qu'il repère pendant qu'on écrit.
  let attente = 0;
  champ.addEventListener('focus', () => machine?.ecouter(true));
  champ.addEventListener('blur', () => machine?.ecouter(false));
  champ.addEventListener('input', () => {
    clearTimeout(attente);
    attente = window.setTimeout(() => {
      const texte = champ.value.trim();
      if (!texte || texte === PHOTO || form.hasAttribute('aria-busy')) return;
      const { demande, lu } = deplier(texte);
      const mots = lu.slice(-3).map(([a, b]) => `« ${demande.slice(a, b)} »`);
      dire(mots.length ? `Je note : ${mots.join(', ')}.` : 'Je vous écoute…');
    }, 260);
  });
};

if (el) demarrer(el);
