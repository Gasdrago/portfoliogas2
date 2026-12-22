/**
 * Une suite d'images dessinée dans un canvas : on demande une position, la plus
 * proche image prête s'affiche. Tout le film est gardé compressé ; seules les
 * images autour de la position sont décodées, à l'avance et hors du fil
 * principal. Décodées au moment du dessin, elles feraient saccader la page ;
 * toutes gardées décodées, elles prendraient près d'un gigaoctet.
 */
export interface Suite {
  /** Dessine l'image la plus proche de `i`. */
  dessiner: (i: number) => void;
  /** Lance le chargement, du plus grossier au plus fin. */
  charger: () => void;
}

/** Images gardées décodées, et décodages menés de front. */
const PRETES = 18;
const DECODEURS = 3;

/** Économiseur de données ou réseau lent : une image sur quatre suffit. */
const reseauLent = (): boolean => {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (!!c.saveData || /2g|3g/.test(c.effectiveType ?? ''));
};

/** `transparent` : images à fond transparent. */
export const creerSuite = (
  canvas: HTMLCanvasElement,
  adresse: (i: number) => string,
  N: number,
  { transparent = false }: { transparent?: boolean } = {},
): Suite => {
  const g = canvas.getContext('2d', { alpha: transparent })!;
  const recues = new Map<number, Blob>();
  const pretes = new Map<number, ImageBitmap>();
  const enCours = new Set<number>();
  let voulue = 0;
  let sens = 1;
  let derniere = -1;

  const ordre = new Set<number>();
  for (let pas = 16; pas >= (reseauLent() ? 4 : 1); pas /= 2) {
    for (let i = 0; i < N; i += pas) ordre.add(i);
    ordre.add(N - 1);
  }

  /** Les images reçues à garder prêtes : la plus proche d'abord, surtout devant. */
  const fenetre = (): number[] => {
    const ecart = (i: number) => (i - voulue) * sens;
    const cout = (i: number) => (ecart(i) < 0 ? -2 * ecart(i) : ecart(i));
    return [...recues.keys()].sort((a, b) => cout(a) - cout(b)).slice(0, PRETES);
  };

  const decoder = () => {
    const garder = fenetre();
    for (const [i, im] of pretes) {
      if (garder.includes(i)) continue;
      im.close();
      pretes.delete(i);
    }
    for (const i of garder) {
      if (enCours.size >= DECODEURS) return;
      if (pretes.has(i) || enCours.has(i)) continue;
      enCours.add(i);
      createImageBitmap(recues.get(i)!)
        .then(
          (im) => {
            pretes.set(i, im);
            peindre();
          },
          () => recues.delete(i),
        )
        .finally(() => {
          enCours.delete(i);
          decoder();
        });
    }
  };

  const peindre = () => {
    let i = -1;
    for (const k of pretes.keys()) if (i < 0 || Math.abs(k - voulue) < Math.abs(i - voulue)) i = k;
    if (i < 0 || (derniere >= 0 && Math.abs(i - voulue) >= Math.abs(derniere - voulue))) return;
    const im = pretes.get(i)!;
    // Le canvas a la taille de l'image : le cadrage et l'échelle reviennent au CSS.
    if (canvas.width !== im.width || canvas.height !== im.height) {
      canvas.width = im.width;
      canvas.height = im.height;
    }
    if (transparent) g.clearRect(0, 0, im.width, im.height);
    g.drawImage(im, 0, 0);
    if (derniere < 0) canvas.style.opacity = '1';
    derniere = i;
  };

  const file = async (reste: Iterator<number>) => {
    for (let n = reste.next(); !n.done; n = reste.next()) {
      try {
        const r = await fetch(adresse(n.value));
        if (!r.ok) continue;
        recues.set(n.value, await r.blob());
        decoder();
      } catch {
        // Image manquante : sa voisine la remplace.
      }
    }
  };

  return {
    dessiner: (i) => {
      const n = Math.round(i);
      if (n !== voulue) {
        sens = n > voulue ? 1 : -1;
        voulue = n;
        decoder();
      }
      peindre();
    },
    // Six files : assez pour remplir le réseau sans bloquer la page.
    charger: () => {
      const reste = ordre.values();
      for (let k = 0; k < 6; k++) void file(reste);
    },
  };
};
