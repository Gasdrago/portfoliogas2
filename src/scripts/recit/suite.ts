/**
 * Une suite d'images dessinée dans un canvas : on demande une position, la plus
 * proche image prête s'affiche. Les fichiers arrivent du plus grossier au plus
 * fin ; seules les images voisines de la position restent décodées, hors du fil
 * principal, pour que le défilement ne s'arrête jamais sur un décodage.
 */
export interface Suite {
  /** Dessine l'image la plus proche de `i`. */
  dessiner: (i: number) => void;
  /** Lance le chargement ; `recue` est appelée à chaque image prête. */
  charger: (recue: (i: number) => void) => void;
}

/** Images gardées décodées devant et derrière la position, selon le sens du défilement. */
const DEVANT = 9;
const DERRIERE = 4;
/** Une image sur seize reste toujours décodée : de quoi montrer quelque chose après un grand saut. */
const REPERE = 16;

/** `transparent` : images à fond transparent. `native` : le canvas garde la taille des images. */
export const creerSuite = (
  canvas: HTMLCanvasElement,
  adresse: (i: number) => string,
  N: number,
  { transparent = false, native = false, dprMax = 1.5 }: { transparent?: boolean; native?: boolean; dprMax?: number } = {},
): Suite => {
  const g = canvas.getContext('2d', { alpha: transparent })!;
  const fichiers: (Blob | undefined)[] = new Array(N);
  const images = new Map<number, ImageBitmap>();
  const enCours = new Set<number>();
  let position = 0;
  let sens = 1;
  let derniere = -1;
  let prevenir: (i: number) => void = () => {};

  const ordre: number[] = [];
  for (let pas = REPERE; pas >= 1; pas /= 2) for (let i = 0; i < N; i += pas) if (!ordre.includes(i)) ordre.push(i);
  if (ordre.indexOf(N - 1) > 6) {
    ordre.splice(ordre.indexOf(N - 1), 1);
    ordre.splice(6, 0, N - 1);
  }

  const utile = (i: number) => {
    const d = (i - position) * sens;
    return (d >= -DERRIERE && d <= DEVANT) || i % REPERE === 0 || i === N - 1;
  };

  const decoder = () => {
    for (const [i, im] of images) {
      if (utile(i) || i === derniere) continue;
      im.close();
      images.delete(i);
    }
    // Les plus proches d'abord, trois à la fois.
    for (let d = 0; d < N && enCours.size < 3; d++) {
      for (const i of d ? [position + d * sens, position - d * sens] : [position]) {
        const f = fichiers[i];
        if (!f || images.has(i) || enCours.has(i) || !utile(i) || enCours.size >= 3) continue;
        enCours.add(i);
        createImageBitmap(f)
          .then((im) => {
            images.set(i, im);
            prevenir(i);
          })
          .catch(() => (fichiers[i] = undefined))
          .finally(() => {
            enCours.delete(i);
            decoder();
          });
      }
    }
  };

  const proche = () => {
    let mieux = -1;
    for (const i of images.keys()) if (mieux < 0 || Math.abs(i - position) < Math.abs(mieux - position)) mieux = i;
    return mieux;
  };

  const dessiner = (voulue: number) => {
    const p = Math.round(voulue);
    if (p !== position) {
      sens = p > position ? 1 : -1;
      position = p;
      decoder();
    }
    const i = proche();
    if (i < 0) return;
    const im = images.get(i)!;
    const dpr = Math.min(window.devicePixelRatio || 1, dprMax);
    const w = native ? im.width : Math.round(canvas.clientWidth * dpr);
    const h = native ? im.height : Math.round(canvas.clientHeight * dpr);
    const change = canvas.width !== w || canvas.height !== h;
    if (i === derniere && !change) return;
    if (change) {
      canvas.width = w;
      canvas.height = h;
      g.imageSmoothingQuality = 'high';
    }
    const k = Math.max(w / im.width, h / im.height);
    if (transparent) g.clearRect(0, 0, w, h);
    g.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k);
    if (derniere < 0) canvas.style.opacity = '1';
    derniere = i;
  };

  const file = async () => {
    for (let i = ordre.shift(); i !== undefined; i = ordre.shift()) {
      const n = i;
      await fetch(adresse(n))
        .then((r) => (r.ok ? r.blob() : undefined))
        .then((b) => {
          fichiers[n] = b;
          if (b && utile(n)) decoder();
        })
        .catch(() => undefined);
    }
  };

  return {
    dessiner,
    // Quatre files : assez pour remplir le réseau sans bloquer la page.
    charger: (recue) => {
      prevenir = recue;
      for (let k = 0; k < 4; k++) void file();
    },
  };
};
