import { catalogue, cultures, recommander, type Activite, type Priorite, type Proposition } from './catalogue';
import { creerChamp } from './champ';
import { oeil, scene } from './scenes';
import { avancement, clamp, type Rect } from '../recit/outils';
import { reducedMotion } from '../motion';

const NIVEAUX = ['faible', 'moyen', 'élevé'];

const arrondir = (x: number): number => {
  const v = 10 ** (x * 3);
  if (v < 20) return Math.round(v);
  if (v < 100) return Math.round(v / 5) * 5;
  return Math.round(v / 50) * 50;
};

export const initParcours = (): void => {
  const racine = document.querySelector<HTMLElement>('[data-parcours]');
  if (!racine) return;
  const un = <T extends HTMLElement>(s: string) => racine.querySelector<T>(s)!;
  const tous = <T extends HTMLElement>(s: string) => Array.from(racine.querySelectorAll<T>(s));

  const piste = un('[data-par-piste]');
  const plateau = un('[data-par-scene]');
  const texte = un('[data-par-texte]');
  const ecran = un('[data-par-ecran]');
  const vues = tous('[data-par-vue]');
  const legendes = tous('[data-par-legende]');
  const surface = un<HTMLInputElement>('[data-par-surface]');
  const choix = un('[data-par-choix]');
  const recherche = un('[data-par-recherche]');
  const boutonChercher = un('[data-par-chercher]');
  const barre = un('[data-par-barre]');
  const radios = (nom: string) => tous<HTMLInputElement>(`input[name="${nom}"]`);

  const boite = (el: HTMLElement): Rect => {
    const o = plateau.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
  };
  let zonesEnCache: ReturnType<typeof mesurer> | null = null;
  const mesurer = () => {
    const t = boite(texte);
    const e = boite(ecran);
    const w = plateau.clientWidth;
    const h = plateau.clientHeight;
    const couche = window.innerWidth < 900;
    const libre = couche
      ? { x: 0, y: t.y + t.h, w, h: Math.max(40, e.y - t.y - t.h) }
      : { x: e.x + e.w, y: 0, w: Math.max(80, w - e.x - e.w), h };
    const zoneTexte = couche ? { x: 0, y: -40, w, h: t.y + t.h + 24 } : { ...t, x: t.x - 10, w: t.w - 10 };
    return { texte: zoneTexte, ecran: e, libre, couche };
  };
  const zones = () => (zonesEnCache ??= mesurer());
  const oublier = () => (zonesEnCache = null);
  window.addEventListener('resize', oublier);
  void document.fonts.ready.then(oublier);
  new ResizeObserver(oublier).observe(plateau);

  const champ = creerChamp(plateau, un<HTMLCanvasElement>('[data-par-champ]'), zones);

  // ---- Réponses ----------------------------------------------------------
  let activite: Activite = 'Maraîchage';
  let ha = 12;
  let priorite: Priorite = 'penibilite';
  let liste: Proposition[] = [];
  let choisie: Proposition;
  let avec = false;
  let etape = -1;
  let basculeTouchee = false;

  const montrerChamp = () =>
    champ.regler({ plante: cultures[activite].plante, ha, tech: etape >= 3 ? choisie : null, avec: etape === 3 || (etape >= 4 && avec) });

  const remplirFiche = () => {
    un('[data-par-nom]').textContent = choisie.nom;
    un('[data-par-titre]').textContent = choisie.nom;
    un('[data-par-jauge]').dataset.parJauge = String(choisie.cout);
    un('[data-par-niveau]').textContent = NIVEAUX[choisie.cout - 1];
    un('[data-par-raisons]').replaceChildren(
      ...choisie.raisons.map((r) => {
        const li = document.createElement('li');
        li.className = r.ok ? 'ok' : '';
        li.textContent = r.texte;
        return li;
      }),
    );
    un('[data-par-reste]').textContent = choisie.reste;
    un('[data-par-image]').dataset.techImage = choisie.id;
    tous<HTMLImageElement>('[data-par-photo], [data-par-vedette], [data-par-rappel]').forEach((i) => (i.src = scene(choisie.id)));
    remplirOeil();
    remplirEffet();
  };

  // ---- Vue par la caméra : ce qu'elle détecte, projeté sur le rendu -------
  const vueCamera = un('[data-par-oeil]');
  const tracer = (nom: string, attributs: Record<string, string | number>) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', nom);
    Object.entries(attributs).forEach(([k, v]) => e.setAttribute(k, String(v)));
    return e;
  };
  const remplirOeil = () => {
    const o = oeil(choisie.id);
    vueCamera.hidden = !o;
    if (!o) return;
    vueCamera.querySelector('img')!.src = o.src;
    const y = (v: number) => v * 0.75;
    const jaune = '#ffc629';
    const formes: SVGElement[] = [];
    for (const t of o.reperes.traces) {
      const points = t.map(([a, b]) => `${a},${y(b)}`).join(' ');
      formes.push(
        tracer('polyline', { points, fill: 'none', stroke: '#0f2b2c', 'stroke-width': 1.7, 'stroke-linecap': 'round' }),
        tracer('polyline', { points, fill: 'none', stroke: jaune, 'stroke-width': 0.9, 'stroke-linecap': 'round', class: 'oeil__trace' }),
      );
    }
    for (const p of o.reperes.points) {
      if (p.genre === 'plant') formes.push(tracer('circle', { cx: p.x, cy: y(p.y), r: p.r * 0.86, fill: 'none', stroke: '#f5f9ec', 'stroke-width': 0.45 }));
      else {
        const r = p.r * 1.3;
        const d = `M${p.x - r} ${y(p.y) - r}L${p.x + r} ${y(p.y) + r}M${p.x + r} ${y(p.y) - r}L${p.x - r} ${y(p.y) + r}`;
        formes.push(tracer('path', { d, stroke: jaune, 'stroke-width': 1.1, 'stroke-linecap': 'round' }));
      }
    }
    vueCamera.querySelector('svg')!.replaceChildren(...formes);
  };

  const remplirEffet = () => {
    vueCamera.classList.toggle('est-ouvert', avec);
    un('[data-par-effet]').textContent = avec ? choisie.avec : choisie.sans;
    radios('par-avec').forEach((r) => (r.checked = (r.value === 'avec') === avec));
  };

  const carte = (t: Proposition) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tech';
    b.dataset.tech = t.id;
    b.setAttribute('aria-pressed', String(t.id === choisie.id));
    const image = document.createElement('img');
    image.src = scene(t.id);
    image.alt = '';
    const nom = document.createElement('span');
    nom.textContent = t.nom;
    b.append(image, nom);
    return b;
  };

  const choisir = (id: string) => {
    choisie = liste.find((t) => t.id === id) ?? liste[0];
    avec = false;
    basculeTouchee = false;
    tous('[data-tech]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tech === choisie.id)));
    remplirFiche();
    oublierDecision();
    montrerChamp();
  };

  const recalculer = (voulu?: string) => {
    liste = recommander(activite, ha, priorite);
    choisie = liste.find((t) => t.id === voulu) ?? liste[0];
    un<HTMLImageElement>('[data-par-fond]').src = scene(cultures[activite].plante);
    un('[data-par-recap]').textContent = `Pour ${ha.toLocaleString('fr-FR')} ha ${cultures[activite].de}`;
    choix.replaceChildren(...liste.map(carte));
    choisir(choisie.id);
  };

  radios('par-activite').forEach((r) =>
    r.addEventListener('change', () => {
      activite = r.value as Activite;
      recalculer();
    }),
  );
  radios('par-priorite').forEach((r) =>
    r.addEventListener('change', () => {
      priorite = r.value as Priorite;
      recalculer();
    }),
  );
  surface.addEventListener('input', () => {
    ha = Math.max(1, arrondir(Number(surface.value) / 100));
    un('[data-par-ha]').textContent = ha.toLocaleString('fr-FR');
    surface.setAttribute('aria-valuetext', `${ha} hectare${ha > 1 ? 's' : ''}`);
    // Le rail s'arrête au centre du curseur ; l'image recule quand la ferme grandit.
    const part = Number(surface.value) / 100;
    surface.style.setProperty('--p', `calc(${part * 100}% + ${20 - part * 40} * var(--u))`);
    surface.closest<HTMLElement>('.decor')!.style.setProperty('--recul', String(2.1 - part * 1.1));
    const terrains = ha / 0.7;
    const rond = terrains < 20 ? Math.round(terrains) : terrains < 200 ? Math.round(terrains / 5) * 5 : Math.round(terrains / 100) * 100;
    un('[data-par-repere]').textContent = `Environ ${rond.toLocaleString('fr-FR')} terrain${rond > 1 ? 's' : ''} de foot`;
    recalculer();
  });
  choix.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tech]');
    if (b?.dataset.tech) choisir(b.dataset.tech);
  });
  radios('par-avec').forEach((r) =>
    r.addEventListener('change', () => {
      basculeTouchee = true;
      avec = r.value === 'avec';
      remplirEffet();
      montrerChamp();
    }),
  );

  // ---- Décision ----------------------------------------------------------
  const bilans: Record<string, string> = {
    essayer: 'Une visite chez un agriculteur équipé est proposée. Rien n’est acheté.',
    parler: 'Un conseiller rappelle, la fiche sous les yeux. Rien n’est acheté.',
    attendre: 'C’est noté. La fiche reste là. Refuser est aussi une décision éclairée.',
  };
  const bilan = un('[data-par-bilan]');
  const bilanDepart = bilan.textContent ?? '';
  const oublierDecision = () => {
    tous('[data-par-decision]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    bilan.textContent = bilanDepart;
  };
  tous('[data-par-decision]').forEach((b) =>
    b.addEventListener('click', () => {
      const d = b.dataset.parDecision!;
      tous('[data-par-decision]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      bilan.textContent = bilans[d];
      // « Pas maintenant » : la machine quitte le champ.
      champ.regler({ tech: d === 'attendre' ? null : choisie, avec: true });
    }),
  );

  // ---- Défilement --------------------------------------------------------
  const N = vues.length;
  const placer = (i: number) => {
    if (i === etape) return;
    etape = i;
    vues.forEach((v, k) => {
      v.classList.toggle('est-la', k === i);
      v.classList.toggle('est-passee', k < i);
      v.inert = k !== i;
    });
    legendes.forEach((l, k) => l.classList.toggle('est-la', k === i));
    tous('.par__etapes [data-par-aller]').forEach((b, k) => {
      if (k === i) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    barre.inert = i === 0;
    barre.querySelectorAll('li').forEach((l, k) => l.classList.toggle('fait', k < i));
    if (i !== 0) fermer(false);
    if (i === 5) avec = true;
    montrerChamp();
  };

  const lire = () => {
    const p = avancement(piste) * N;
    const i = clamp(Math.floor(p), 0, N - 1);
    placer(i);
    // Sans intervention, la comparaison bascule d'elle-même à mi-écran.
    if (i === 4 && !basculeTouchee) {
      const v = p - 4 > 0.5;
      if (v !== avec) {
        avec = v;
        remplirEffet();
        montrerChamp();
      }
    }
  };

  const aller = (i: number) => {
    const r = piste.getBoundingClientRect();
    const course = r.height - window.innerHeight;
    window.scrollTo({
      top: window.scrollY + r.top + ((i + (i === 4 ? 0.2 : 0.4)) / N) * course,
      behavior: reducedMotion() ? 'auto' : 'smooth',
    });
  };
  racine.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-par-aller]');
    if (b) aller(Number(b.dataset.parAller));
  });
  un('[data-par-retour]').addEventListener('click', () => aller(Math.max(0, etape - 1)));
  document.querySelectorAll<HTMLElement>('[data-vers-ecran]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      aller(Number(a.dataset.versEcran));
    }),
  );

  let attente = false;
  window.addEventListener(
    'scroll',
    () => {
      if (attente) return;
      attente = true;
      requestAnimationFrame(() => {
        attente = false;
        lire();
      });
    },
    { passive: true },
  );

  // ---- Recherche ---------------------------------------------------------
  const requete = un<HTMLInputElement>('[data-par-requete]');
  const vide = un('[data-par-vide]');
  const simplifier = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  const filtrer = () => {
    const q = simplifier(requete.value.trim());
    let n = 0;
    tous('[data-mots]').forEach((li) => {
      const ok = simplifier(li.dataset.mots ?? '').includes(q);
      li.hidden = !ok;
      if (ok) n++;
    });
    vide.hidden = n > 0;
  };
  function fermer(rendreFocus = true) {
    if (recherche.hidden) return;
    recherche.hidden = true;
    boutonChercher.setAttribute('aria-expanded', 'false');
    vues[0].inert = etape !== 0;
    if (rendreFocus) boutonChercher.focus({ preventScroll: true });
  }
  boutonChercher.addEventListener('click', () => {
    recherche.hidden = false;
    boutonChercher.setAttribute('aria-expanded', 'true');
    vues[0].inert = true;
    requete.value = '';
    filtrer();
    requete.focus({ preventScroll: true });
  });
  requete.addEventListener('input', filtrer);
  un('[data-par-fermer]').addEventListener('click', () => fermer());
  recherche.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') fermer();
  });
  tous('[data-par-trouver]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.dataset.parTrouver!;
      // On garde l'activité en cours si elle propose déjà cet équipement.
      if (!catalogue[activite].some((t) => t.id === id)) activite = b.dataset.activite as Activite;
      radios('par-activite').forEach((r) => (r.checked = r.value === activite));
      recalculer(id);
      fermer(false);
      aller(4);
    }),
  );

  recalculer();
  lire();
};
