/** Composer le bâtiment, et le regarder avec les yeux de chaque acteur. */
import { reducedMotion } from '../motion';
import { smooth } from '../recit/outils';
import { JOUR, NUIT, alentours, batiment, estPortrait, os, type Accents, type Case } from './dessin';
import { changerPlan, lirePlan, suivre } from './etat';
import { H, HAUTE, L, LARGE, NOMS, VIES, compter, gardes, type Usage } from './plan';
import { ciel, terre, toile, type Cadre } from './scenes';

/** Un bouton par travée, posé sur le dessin. */
const travees = (zone: HTMLElement, choisir: (i: number) => void) => {
  const boutons = Array.from({ length: 15 }, (_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ev-travee';
    b.addEventListener('click', () => choisir(i));
    zone.append(b);
    return b;
  });
  return (c: Cadre, nommer: (i: number, lieu: string) => string) =>
    boutons.forEach((b, i) => {
      const { k, x, y } = c.vue;
      const col = i % c.trame.nx;
      const niv = Math.floor(i / c.trame.nx);
      b.style.cssText = `left:${x + col * L * k}px;top:${y - (niv + 1) * H * k}px;width:${L * k}px;height:${H * k}px`;
      b.setAttribute('aria-label', nommer(i, `${niv ? `niveau ${niv}` : 'rez-de-chaussée'}, travée ${col + 1}`));
    });
};

export const initComposer = (): void => {
  const zone = document.querySelector<HTMLElement>('[data-ev-composer]');
  if (!zone) return;
  const palette = Array.from(zone.querySelectorAll<HTMLButtonElement>('[data-usage]'));
  const compte = zone.querySelector<HTMLElement>('[data-ev-compte]')!;
  const invite = zone.querySelector<HTMLElement>('[data-ev-invite]')!;
  let usage: Usage = 'logement';
  /** Instant du dernier changement de chaque travée. */
  const pose = new Array<number>(15).fill(-1e9);
  let id = 0;
  let c0: Cadre | null = null;
  const redessiner = toile(zone.querySelector('canvas')!, (c) => {
    c0 = c;
    const t = performance.now();
    ciel(c, JOUR.papier);
    const cases: Case[] = lirePlan().map((u, i) => ({
      usage: u,
      monte: reducedMotion() ? 1 : smooth(t - pose[i], 0, 380),
      neuf: 1 - smooth(t - pose[i], 1500, 2200),
    }));
    batiment(c.g, c.vue, c.dpr, c.trame, cases, JOUR);
    alentours(c.g, c.vue, c.dpr, c.trame, JOUR);
    terre(c);
    placer(c, (i, lieu) => `${lieu} : ${NOMS[lirePlan()[i]][0]}`);
  });
  const image = () => {
    redessiner();
    id = performance.now() - Math.max(...pose) < 2300 ? requestAnimationFrame(image) : 0;
  };
  const dire = () => (compte.textContent = `${compter(lirePlan())}.`);
  const placer = travees(zone.querySelector('[data-ev-travees]')!, (i) => {
    const p = [...lirePlan()];
    if (p[i] === usage) return;
    p[i] = usage;
    pose[i] = performance.now();
    changerPlan(p);
    dire();
    invite.hidden = true;
    if (!id) id = requestAnimationFrame(image);
  });
  palette.forEach((b) =>
    b.addEventListener('click', () => {
      usage = b.dataset.usage as Usage;
      palette.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }),
  );
  dire();
  if (c0) redessiner();
};

type Regard = (c: Case[], acc: Accents, t: number) => void;
const PALE = 0.72;
export const REGARDS: Record<string, Regard> = {
  usagers: (c) => {
    // Un logement et la pièce voisine que l'on peut lui ajouter.
    const i = Math.max(0, c.findIndex((x, n) => x.usage === 'logement' && n > 4));
    c.forEach((x, n) => (n === i ? (x.neuf = 1) : (x.pale = PALE)));
  },
  pouvoirs: (c) => c.forEach((x) => (x.usage === 'public' || x.usage === 'atelier' ? (x.neuf = 1) : (x.pale = PALE))),
  investisseurs: (c, a) => {
    c.forEach((x) => (x.pale = PALE));
    a.poteaux = a.escalier = 1;
  },
  concepteurs: (c, a) => {
    c.forEach((x) => (x.pale = PALE));
    a.hauteur = 1;
  },
  constructeurs: (c, _, t) =>
    c.forEach((x, n) => {
      x.monte = smooth(t, n * 130, n * 130 + 420);
      x.neuf = 1 - smooth(t, n * 130 + 420, n * 130 + 1000);
    }),
  fournisseurs: (c) => {
    const u = c[c.length - 1].usage;
    c.forEach((x) => (x.usage === u ? (x.neuf = 1) : (x.pale = PALE)));
  },
};

export const initPlateforme = (): void => {
  const zone = document.querySelector<HTMLElement>('[data-ev-plateforme]');
  if (!zone) return;
  const onglets = Array.from(zone.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const volets = Array.from(zone.querySelectorAll<HTMLElement>('[role="tabpanel"]'));
  const carnet = zone.querySelector<HTMLElement>('[data-ev-carnet]')!;
  const lieuCarnet = carnet.querySelector<HTMLElement>('[data-lieu]')!;
  const vies = carnet.querySelector<HTMLElement>('ol')!;
  let actif = 'usagers';
  let choisi = -1;
  let depart = -1e9;
  let id = 0;
  const plan = () => lirePlan();
  const redessiner = toile(
    zone.querySelector('canvas')!,
    (c) => {
      const trame = estPortrait() ? HAUTE : LARGE;
      const o = os(trame);
      // Ici le bâtiment remplit la fenêtre, sans sol noir ni passants.
      const k = Math.min((c.w - 48) / (o.w + (trame === HAUTE ? 60 : 290)), (c.h - 56) / (o.h + 180));
      c.vue = { k, x: (c.w - (o.w + (trame === HAUTE ? 0 : 230)) * k) / 2, y: (c.h + (o.h + 110) * k) / 2 };
      ciel(c, NUIT.papier);
      const cases: Case[] = plan().map((usage) => ({ usage }));
      const acc: Accents = {};
      if (choisi >= 0) cases.forEach((x, n) => (n === choisi ? (x.neuf = 1) : (x.pale = PALE)));
      else REGARDS[actif](cases, acc, reducedMotion() ? 1e6 : performance.now() - depart);
      batiment(c.g, c.vue, c.dpr, trame, cases, NUIT, acc);
      placer(c, (_, lieu) => `Ouvrir le carnet du module, ${lieu}`);
    },
    () => 1,
  );
  const image = () => {
    redessiner();
    id = performance.now() - depart < 3200 && actif === 'constructeurs' ? requestAnimationFrame(image) : 0;
  };
  const relancer = () => {
    cancelAnimationFrame(id);
    image();
  };
  const montrerVolet = () => {
    volets.forEach((v) => (v.hidden = choisi >= 0 || v.dataset.volet !== actif));
    carnet.hidden = choisi < 0;
  };
  const placer = travees(zone.querySelector('[data-ev-travees]')!, (i) => {
    choisi = choisi === i ? -1 : i;
    if (choisi >= 0) {
      const nx = estPortrait() ? HAUTE.nx : LARGE.nx;
      const niv = Math.floor(i / nx);
      lieuCarnet.textContent = `${niv ? `Niveau ${niv}` : 'Rez-de-chaussée'}, travée ${(i % nx) + 1}`;
      const suite: Usage[] = [...VIES.map((v) => v.plan[i])];
      if (suite.at(-1) !== plan()[i]) suite.push(plan()[i]);
      vies.replaceChildren(
        ...suite.map((u, n) => {
          const li = document.createElement('li');
          const reste = n > 0 && suite[n - 1] === u;
          li.textContent = reste ? 'reste en place' : NOMS[u][0];
          li.classList.toggle('reste', reste);
          return li;
        }),
      );
    }
    montrerVolet();
    relancer();
  });
  const ouvrir = (b: HTMLButtonElement, focus = false) => {
    actif = b.dataset.acteur!;
    choisi = -1;
    depart = performance.now();
    onglets.forEach((x) => {
      x.setAttribute('aria-selected', String(x === b));
      x.tabIndex = x === b ? 0 : -1;
    });
    if (focus) b.focus();
    montrerVolet();
    relancer();
  };
  onglets.forEach((b, i) => {
    b.addEventListener('click', () => ouvrir(b));
    b.addEventListener('keydown', (e) => {
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      ouvrir(onglets[(i + d + onglets.length) % onglets.length], true);
    });
  });
  const suiviPlan = () => {
    zone.querySelectorAll<HTMLElement>('[data-ev-stock]').forEach((el) => (el.textContent = `${compter(plan())}.`));
    zone.querySelectorAll<HTMLElement>('[data-ev-gardes]').forEach((el) => (el.textContent = String(gardes(VIES[3].plan, plan()))));
    redessiner();
  };
  suivre(suiviPlan);
  suiviPlan();
};
