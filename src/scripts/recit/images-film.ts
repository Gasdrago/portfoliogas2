/**
 * Une suite d'images dessinée dans un canvas : on demande une position, la plus
 * proche image déjà reçue s'affiche. Chargée du plus grossier au plus fin.
 */
export interface Suite {
  /** Dessine l'image la plus proche de `i`. */
  dessiner: (i: number) => void;
  /** Lance le chargement ; `recue` est appelée à chaque image prête. */
  charger: (recue: (i: number) => void) => void;
}

/** `transparent` : images à fond transparent. */
export const creerSuite = (
  canvas: HTMLCanvasElement,
  adresse: (i: number) => string,
  N: number,
  { transparent = false, dprMax = 1.5 }: { transparent?: boolean; dprMax?: number } = {},
): Suite => {
  const g = canvas.getContext('2d', { alpha: transparent })!;
  const images: (HTMLImageElement | undefined)[] = new Array(N);
  let derniere = -1;

  const ordre: number[] = [];
  for (let pas = 16; pas >= 1; pas /= 2) for (let i = 0; i < N; i += pas) if (!ordre.includes(i)) ordre.push(i);
  if (ordre.indexOf(N - 1) > 6) {
    ordre.splice(ordre.indexOf(N - 1), 1);
    ordre.splice(6, 0, N - 1);
  }

  const proche = (i: number) => {
    for (let d = 0; d < N; d++) {
      if (images[i - d]) return i - d;
      if (images[i + d]) return i + d;
    }
    return -1;
  };

  const dessiner = (voulue: number) => {
    const i = proche(Math.round(voulue));
    const dpr = Math.min(window.devicePixelRatio || 1, dprMax);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    const change = canvas.width !== w || canvas.height !== h;
    if (i < 0 || (i === derniere && !change)) return;
    if (change) {
      canvas.width = w;
      canvas.height = h;
    }
    const im = images[i]!;
    const k = Math.max(w / im.naturalWidth, h / im.naturalHeight);
    const iw = im.naturalWidth * k;
    const ih = im.naturalHeight * k;
    g.imageSmoothingQuality = 'high';
    if (transparent) g.clearRect(0, 0, w, h);
    g.drawImage(im, (w - iw) / 2, (h - ih) / 2, iw, ih);
    canvas.style.opacity = '1';
    derniere = i;
  };

  const file = async (recue: (i: number) => void) => {
    for (let i = ordre.shift(); i !== undefined; i = ordre.shift()) {
      const im = new Image();
      im.src = adresse(i);
      const n = i;
      await im.decode().then(
        () => {
          images[n] = im;
          recue(n);
        },
        () => undefined,
      );
    }
  };

  return {
    dessiner,
    // Quatre files : assez pour remplir le réseau sans bloquer la page.
    charger: (recue) => {
      for (let k = 0; k < 4; k++) void file(recue);
    },
  };
};
