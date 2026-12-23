import { reducedMotion } from '../motion';
import { ajuster, clamp, lerp, smooth } from '../recit/outils';
import { montrer } from '../recit/scene';
import { cadrer, enchainement, police, verre, type Face, type Vue } from './faces';

type Touche = 'plus' | 'moins' | 'gauche' | 'droite' | 'parole' | 'oui' | 'non';
/** Parole reste disponible quel que soit le sujet. */
interface Sujet {
  utiles: Touche[];
  /** Appuis joués par le défilement, tant qu'on ne touche à rien : moment dans l'étape, touche. */
  essai: [number, Touche][];
}
const SUJETS: Sujet[] = [
  { utiles: [], essai: [] },
  { utiles: ['plus', 'moins', 'gauche', 'droite'], essai: [[0.38, 'plus'], [0.5, 'plus'], [0.64, 'droite']] },
  { utiles: ['gauche', 'droite', 'oui', 'non'], essai: [[0.4, 'droite'], [0.62, 'gauche']] },
  { utiles: ['oui', 'non'], essai: [] },
  { utiles: ['plus', 'moins', 'oui', 'non'], essai: [[0.38, 'plus'], [0.48, 'plus'], [0.66, 'oui']] },
];
const N = SUJETS.length;
const DUREE = 0.34;
/** Les trois groupes de touches, en part de la largeur du volant depuis son centre. */
const GROUPES: { touches: Touche[]; x: number }[] = [
  { touches: ['plus', 'moins', 'gauche', 'droite'], x: -0.112 / 0.42 },
  { touches: ['parole'], x: 0 },
  { touches: ['oui', 'non'], x: 0.112 / 0.42 },
];

export const initLien = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-lien]');
  if (!piste) return;
  const fils = piste.querySelector<HTMLCanvasElement>('[data-li-fils]')!;
  const canvas = piste.querySelector<HTMLCanvasElement>('[data-li-losange]')!;
  const volant = piste.querySelector<HTMLElement>('[data-li-volant]')!;
  const dit = piste.querySelector<HTMLElement>('[data-li-dit]')!;
  const etapes = Array.from(piste.querySelectorAll<HTMLElement>('[data-etape]'));
  const boutons = new Map(Array.from(piste.querySelectorAll<HTMLButtonElement>('[data-touche]')).map((b) => [b.dataset.touche as Touche, b]));
  const cadre = piste.firstElementChild as HTMLElement;
  const fixe = reducedMotion();

  const face = enchainement('veille');
  let sujet = fixe ? 1 : 0;
  let [volume, route, cible] = [8, 0, 80];
  let reponse: 'oui' | 'non' | null = null;
  let ecoute = 0;
  /** Après une réponse au doigt, la question revient pour pouvoir rejouer. */
  let retour = 0;
  let joues = 0;
  let touche = false;
  let t = 0;
  /** Une impulsion file sur un des trois liens ; `sens` 1 : du volant au losange. */
  let ondes: { groupe: number; sens: 1 | -1; age: number; fin?: () => void }[] = [];
  const relacher = new Map<Touche, number>();

  const montrerSujet = () => {
    const vue = ((): [Face, Vue, string] => {
      if (ecoute > 0) return ['ecoute', {}, 'Il écoute'];
      if (reponse) return [reponse, {}, reponse === 'oui' ? 'Validé' : 'Refusé'];
      if (sujet === 0) return ['veille', {}, ''];
      if (sujet === 1) return ['musique', { mot: `${volume}`, niveau: volume / 20, part: volume / 20 }, `Volume ${volume}`];
      if (sujet === 2) return ['detour', { mot: route ? '+7 min' : '+3 min', miroir: !!route }, route ? 'Route de droite, 7 minutes de plus' : 'Route de gauche, 3 minutes de plus'];
      if (sujet === 3) return ['appel', {}, 'Camille appelle'];
      return ['recharge', { mot: `${cible} %`, niveau: cible / 100 }, `Charge à atteindre : ${cible} %`];
    })();
    face.vers(vue[0], vue[1]);
    if (touche && dit.textContent !== vue[2]) dit.textContent = vue[2];
  };
  const sert = (n: Touche) => n === 'parole' || SUJETS[sujet].utiles.includes(n);
  const eclairer = () =>
    boutons.forEach((b, n) => {
      b.classList.toggle('est-utile', sert(n));
      b.setAttribute('aria-disabled', `${!sert(n)}`);
    });

  const agir = (n: Touche) => {
    ecoute = n === 'parole' ? 2.6 : 0;
    if (n === 'oui' || n === 'non') {
      reponse = n;
      retour = touche ? 2.2 : 0;
    } else if (n !== 'parole') {
      reponse = null;
      const pas = n === 'plus' || n === 'droite' ? 1 : -1;
      if (sujet === 1 && (n === 'plus' || n === 'moins')) volume = clamp(volume + pas * 2, 0, 20);
      else if (sujet === 1) face.retracer();
      else if (sujet === 2) {
        const avant = route;
        route = pas > 0 ? 1 : 0;
        if (avant !== route) face.retracer();
      } else if (sujet === 4) cible = clamp(cible + pas * 5, 50, 100);
    }
    montrerSujet();
  };
  const appuyer = (n: Touche) => {
    if (!sert(n)) return;
    boutons.get(n)!.classList.add('est-appuyee');
    relacher.set(n, 0.22);
    const ici = sujet;
    const groupe = GROUPES.findIndex((g) => g.touches.includes(n));
    if (fixe) agir(n);
    else ondes.push({ groupe, sens: 1, age: 0, fin: () => ici === sujet && agir(n) });
  };
  boutons.forEach((b, n) =>
    b.addEventListener('click', () => {
      touche = true;
      navigator.vibrate?.(12);
      appuyer(n);
    }),
  );

  const passer = (k: number) => {
    sujet = k;
    [volume, route, cible, reponse, ecoute, joues, touche] = [8, 0, 80, null, 0, 0, false];
    retour = 0;
    ondes = [];
    montrerSujet();
    boutons.forEach((b, n) => b.classList.toggle('est-utile', n === 'parole'));
    // Le losange change de sujet, puis prévient les touches concernées.
    const groupes = GROUPES.map((g, i) => (g.touches.some((n) => SUJETS[k].utiles.includes(n)) ? i : -1)).filter((i) => i >= 0);
    groupes.forEach((groupe) => ondes.push({ groupe, sens: -1, age: -0.15, fin: eclairer }));
  };

  /** Deux traits parallèles, du groupe de touches au bord du losange, qui passent derrière le volant. */
  const relier = () => {
    const { w, h, g, dpr } = ajuster(fils);
    if (!w) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const o = cadre.getBoundingClientRect();
    const v = volant.getBoundingClientRect();
    const l = canvas.getBoundingClientRect();
    const [cx, bas] = [l.left - o.left + l.width / 2, l.bottom - o.top];
    const e = Math.max(4, l.width * 0.026);
    GROUPES.forEach(({ x, touches }, i) => {
      const x0 = v.left - o.left + v.width * (0.5 + x);
      const y0 = v.top - o.top + v.height * (i === 1 ? 0.42 : 0.37);
      const cote = Math.sign(x);
      // Arrivée au tiers bas de l'arête ; l'arête du losange est à 52/41 de pente.
      const f = 0.42;
      const y2 = bas - (l.height / 2) * f;
      const x2 = cx + cote * (l.width / 2) * f * 1.02;
      const utile = SUJETS[sujet].utiles.some((n) => touches.includes(n)) || (i === 1 && (!sujet || ecoute > 0));
      const onde = ondes.find((q) => q.groupe === i && q.age >= 0);
      for (const d of [-e / 2, e / 2]) {
        const pts: [number, number][] = cote
          ? (() => {
              const xa = x0 + d;
              const pente = Math.abs(xa - x2);
              const yd = y2 + cote * d * 0.41;
              const coude = Math.min(yd + pente * 0.62, y0);
              return [[xa, y0], [xa, coude], [x2, yd]] as [number, number][];
            })()
          : [[cx + d, y0], [cx + d, bas - Math.abs(d) * 1.27 + 1]];
        const L = [0];
        for (let k = 1; k < pts.length; k++) L.push(L[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
        const total = L[L.length - 1];
        const tracer = (de: number, a: number, alpha: number) => {
          g.strokeStyle = `rgb(255 255 255 / ${alpha})`;
          g.setLineDash([0, de * total, (a - de) * total, total]);
          g.beginPath();
          pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
          g.stroke();
        };
        g.lineWidth = 1.5;
        tracer(0, 1, utile ? 0.3 : 0.1);
        if (onde) {
          const q = clamp(onde.age / DUREE);
          const tete = onde.sens > 0 ? q * 1.4 : 1 - q * 1.4;
          const [a, b] = [clamp(Math.min(tete, tete - onde.sens * 0.4)), clamp(Math.max(tete, tete - onde.sens * 0.4))];
          g.lineWidth = 2.25;
          if (b > a) tracer(a, b, 1);
        }
      }
    });
    g.setLineDash([]);
  };

  const peindreLosange = (dt: number) => {
    const c = cadrer(canvas);
    if (!c) return;
    verre(c.g);
    face.peindre(c.g, dt, t);
  };

  void police().then(() => fixe && figer());
  const figer = () => {
    peindreLosange(2);
  };
  eclairer();
  montrerSujet();
  if (fixe) {
    boutons.forEach((b) => b.addEventListener('click', figer));
    new ResizeObserver(figer).observe(canvas);
    return;
  }

  piste.classList.add('est-anime');
  let id = 0;
  let avant = 0;
  let lisse = 0;
  const lire = () => clamp(-piste.getBoundingClientRect().top / Math.max(1, piste.offsetHeight - cadre.offsetHeight)) * N;
  const image = (now: number) => {
    const dt = Math.min(0.05, (now - avant) / 1000);
    avant = now;
    t += dt;
    lisse = lerp(lisse, lire(), 1 - Math.exp(-dt * 14));
    const k = Math.min(N - 1, Math.floor(lisse));
    const p = lisse - k;
    if (k !== sujet) passer(k);
    etapes.forEach((el, i) => {
      const entre = i ? smooth(lisse, i, i + 0.16) : 1;
      const sort = i < N - 1 ? smooth(lisse, i + 0.84, i + 1) : 0;
      montrer(el, entre * (1 - sort), (1 - entre) * 30 - sort * 30);
    });
    const essai = SUJETS[k].essai;
    if (!touche && joues < essai.length && p > essai[joues][0]) appuyer(essai[joues++][1]);
    for (const q of ondes) {
      q.age += dt;
      if (q.age >= DUREE * 0.7 && q.fin) {
        const fin = q.fin;
        q.fin = undefined;
        fin();
      }
    }
    ondes = ondes.filter((q) => q.age < DUREE);
    relacher.forEach((r, n) => {
      if (r - dt > 0) relacher.set(n, r - dt);
      else {
        relacher.delete(n);
        boutons.get(n)!.classList.remove('est-appuyee');
      }
    });
    if (ecoute > 0 && (ecoute -= dt) <= 0) montrerSujet();
    if (retour > 0 && (retour -= dt) <= 0) {
      reponse = null;
      montrerSujet();
    }
    relier();
    peindreLosange(dt);
    id = requestAnimationFrame(image);
  };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !id) {
      avant = performance.now();
      lisse = lire();
      id = requestAnimationFrame(image);
    } else if (!e.isIntersecting && id) {
      cancelAnimationFrame(id);
      id = 0;
    }
  }).observe(piste);
};
