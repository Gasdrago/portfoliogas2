import { reducedMotion } from '../motion';
import { clamp, smooth } from '../recit/outils';
import { montrer } from '../recit/scene';
import { cadrer, enchainement, police, verre, type Face, type Vue } from './faces';

type Reponse = 'oui' | 'non';
const FACES: Face[] = ['ecoute', 'direction', 'appel', 'detour', 'arrivee', 'recharge'];

export const initTrajet = (): void => {
  const piste = document.querySelector<HTMLElement>('[data-trajet]');
  if (!piste) return;
  const canvas = piste.querySelector<HTMLCanvasElement>('[data-tj-losange]')!;
  const etapes = Array.from(piste.querySelectorAll<HTMLElement>('[data-etape]'));
  const fils = Array.from(piste.querySelectorAll<HTMLElement>('[data-tj-fil] b'));
  const reponses: Record<string, Reponse | undefined> = {};

  const par = (cle: string) => etapes.find((e) => e.dataset.cle === cle)!;
  const arrivee = par('arrivee');
  const [texteArrivee, heureArrivee, heureRecharge] = [arrivee.querySelector('[data-tj-texte]')!, arrivee.querySelector('[data-tj-heure]')!, par('recharge').querySelector('[data-tj-heure]')!];
  const defaut = texteArrivee.textContent!;
  const heure = () => (reponses.detour === 'oui' ? '18:45' : '18:42');

  etapes.forEach((etape) => {
    const cle = etape.dataset.cle!;
    const touches = Array.from(etape.querySelectorAll<HTMLButtonElement>('[data-reponse]'));
    touches.forEach((b) =>
      b.addEventListener('click', () => {
        const r = b.dataset.reponse as Reponse;
        reponses[cle] = r;
        touches.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        etape.querySelector('[data-tj-texte]')!.textContent = b.dataset.dit! + (cle === 'detour' ? ` Arrivée ${heure()}.` : '');
        heureArrivee.textContent = heure();
        heureRecharge.textContent = reponses.detour === 'oui' ? '18:49' : '18:46';
        texteArrivee.textContent = reponses.appel === 'oui' ? 'Il n’a pas oublié : Camille attend un rappel.' : defaut;
      }),
    );
  });

  if (reducedMotion()) return;
  piste.classList.add('est-anime');
  const face = enchainement('ecoute');
  const cadre = piste.firstElementChild as HTMLElement;
  const N = etapes.length;
  let id = 0;
  let avant = 0;
  let t = 0;
  let lisse = 0;
  const lire = () => clamp(-piste.getBoundingClientRect().top / Math.max(1, piste.offsetHeight - cadre.offsetHeight)) * N;

  const image = (now: number) => {
    const dt = Math.min(0.05, (now - avant) / 1000);
    avant = now;
    t += dt;
    lisse += (lire() - lisse) * (1 - Math.exp(-dt * 14));
    const i = Math.min(N - 1, Math.floor(lisse));
    const p = lisse - i;
    etapes.forEach((el, k) => {
      const entre = k ? smooth(lisse, k, k + 0.16) : 1;
      const sort = k < N - 1 ? smooth(lisse, k + 0.84, k + 1) : 0;
      montrer(el, entre * (1 - sort), (1 - entre) * 34 - sort * 34);
      fils[k].style.transform = `scaleX(${clamp(lisse - k).toFixed(3)})`;
    });

    const cle = etapes[i].dataset.cle ?? '';
    const reponse = reponses[cle];
    if (reponse) face.vers(reponse);
    else {
      const vue: Vue = {};
      if (FACES[i] === 'direction') {
        vue.mot = `${Math.max(1, 6 - Math.floor(p * 6.4)) * 50} m`;
        vue.part = clamp(p);
      } else if (FACES[i] === 'arrivee') vue.mot = heure();
      else if (cle === 'appel' || cle === 'detour') vue.part = 1 - clamp(p);
      face.vers(FACES[i], vue);
    }
    const c = cadrer(canvas);
    if (c) {
      verre(c.g);
      face.peindre(c.g, dt, t);
    }
    id = requestAnimationFrame(image);
  };
  void police();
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
