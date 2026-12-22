/**
 * Un seul nuage de perles, deux lectures : de face (x, y) un visage de profil,
 * de côté (z, y) les signes « </> ». Chaque perle appartient aux deux dessins.
 */
const GAUCHE = [44.3, 40, 36.9, 34.3, 32.2, 30.2, 28.5, 27, 25.5, 24.2, 23, 21.9, 20.8, 19.8, 18.9, 18, 17.2, 16.4, 15.6, 14.9, 14.3, 13.7, 13.1, 12.5, 12, 11.5, 11, 10.6, 10.3, 9.9, 9.6, 9.2, 9, 8.7, 8.4, 8.2, 8, 7.8, 7.6, 7.5, 7.4, 7.2, 7.2, 7.1, 7, 7, 7, 7, 7, 7, 7.1, 7.2, 7.2, 7.4, 7.5, 7.6, 7.8, 8, 8.2, 8.4, 8.7, 8.9, 9.2, 9.5, 9.8, 10.2, 10.5, 10.9, 11.3, 11.8, 12.2, 12.7, 13.2, 13.8, 14.4, 15, 15.6, 16.3, 17, 17.7, 18.5, 19.3, 20.1, 21, 21.9, 22.8, 23.6, 24.4, 25.2, 25.9, 26.6, 27.2, 27.8, 28.4, 28.9, 29.4, 29.8, 30.2, 30.6, 30.9, 31.2, 31.4, 31.6, 31.8, 31.9, 32, 32, 32, 32, 32, 31.9, 31.8, 31.6, 31.5, 31.3];
const DROITE = [61.3, 65.5, 68.4, 70.6, 72.6, 74.2, 75.7, 76.9, 78.1, 79.1, 80.1, 80.9, 81.7, 82.4, 83.1, 83.7, 84.2, 84.7, 85.1, 85.6, 85.9, 86.2, 86.5, 86.8, 87, 87.2, 87.3, 87.5, 87.5, 87.6, 87.6, 87.5, 87.5, 87.4, 87.3, 87.2, 87.2, 87.1, 87.1, 87.2, 87.4, 87.8, 88.2, 88.7, 89.3, 89.9, 90.5, 91.1, 91.8, 92.4, 93.1, 93.8, 94.5, 95.2, 95.9, 96.5, 97.2, 97.8, 98, 97.8, 96.9, 94.8, 91.7, 91.3, 91.2, 91.4, 92.1, 93, 93.5, 93.4, 92.8, 91.4, 90.6, 91.8, 92.2, 92.2, 91.9, 91.2, 90.3, 89.9, 89.7, 89.9, 90.3, 90.8, 91, 91.1, 91, 90.8, 90.4, 89.9, 89.1, 88, 86.4, 83.7, 75.2, 69, 66.6, 65.7, 65.3, 65, 64.8, 64.7, 64.6, 64.6, 64.6, 64.6, 64.8, 64.9, 65.1, 65.4, 65.7, 66, 66.3, 66.7, 67.1];
const HAUT = 6;

/** Hasard répétable : le même dessin à chaque visite. */
const tirage = (graine: number) => () => ((graine = (graine * 16807) % 2147483647) / 2147483647);

const bord = (t: number[], y: number) => {
  const i = Math.min(t.length - 2, Math.max(0, Math.floor(y - HAUT)));
  return t[i] + (t[i + 1] - t[i]) * (y - HAUT - i);
};

/** Garde un écart entre les perles d'un dessin, pour un grain régulier et sans pâtés. */
const ecarter = (ecart: number) => {
  const cases = new Map<number, [number, number][]>();
  const cle = (i: number, j: number) => i * 1000 + j;
  const c = (v: number) => Math.floor(v / ecart) + 400;
  return {
    libre: (x: number, y: number, tolerance: number) => {
      const d2 = (ecart * tolerance) ** 2;
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++)
          for (const [a, b] of cases.get(cle(c(x) + i, c(y) + j)) ?? []) if ((a - x) ** 2 + (b - y) ** 2 < d2) return false;
      return true;
    },
    poser: (x: number, y: number) => {
      const k = cle(c(x), c(y));
      cases.set(k, [...(cases.get(k) ?? []), [x, y]]);
    },
  };
};

/** x, y, z, rayon pour chaque perle ; les `accent` dernières sont orange. */
export const semer = (encre: number, accent: number) => {
  const h = tirage(11);
  const total = encre + accent;
  const p = new Float32Array(total * 4);
  const face = ecarter(1.35);
  const cote = ecarter(1);
  let refus = 0;
  for (let i = 0; i < total; ) {
    const orange = i >= encre;
    const y = HAUT + 0.4 + h() * 113.2;
    const g = bord(GAUCHE, y);
    const d = bord(DROITE, y);
    // Moins de perles là où le visage est étroit, sinon le cou devient une tache.
    if (!orange && h() > Math.pow((d - g) / 84, 0.7)) continue;
    // De face : l'orange trace le profil, l'encre remplit la tête et marque la nuque.
    const x = orange ? d - Math.abs(h() + h() - 1) * 4.6 : h() < 0.14 ? g + h() * 3 : g + h() * (d - g - 4);
    // De côté : l'orange trace la barre, l'encre les deux chevrons.
    const e = Math.abs(y - 63) / 57;
    const z = orange ? (63 - y) * 0.3 + (h() - 0.5) * 12.5 : (h() < 0.5 ? -1 : 1) * (57 - e * 31 + (h() - 0.5) * 15);
    // L'exigence baisse quand la place manque : la boucle finit toujours.
    const tolerance = Math.max(0, (orange ? 0.7 : 1) - refus / 160);
    if (!face.libre(x, y, tolerance) || !cote.libre(z, y, tolerance)) {
      refus++;
      continue;
    }
    refus = 0;
    face.poser(x, y);
    cote.poser(z, y);
    p.set([x - 51, 63 - y, z, 0.5 + h() * 0.24], i * 4);
    i++;
  }
  return p;
};
