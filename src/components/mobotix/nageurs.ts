/**
 * Les nageurs du défi, dessinés à plat dans un carré de 200 (2,5 m de côté).
 * L'eau passe à y = 12. Le numéro 11 est la personne en difficulté : tête basse,
 * bras qui appuient sur l'eau, sans un signe de la main.
 */
const P = ['#f2bb95', '#d98e66', '#a5643f', '#6e4029'];
const M = '#14234b';
const J = '#ffc21a';
const B = '#ffffff';
const C = '#a9d3f5';

const trait = (d: string, couleur: string, l: number) => `<path d="${d}" fill="none" stroke="${couleur}" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round"/>`;
const tete = (x: number, y: number, r: number, peau: string, bonnet: string, angle = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${angle})"><circle r="${r}" fill="${peau}"/><path d="M${-r - 0.6} 1a${r + 0.6} ${r + 0.6} 0 0 1 ${2 * r + 1.2} 0q${-r} ${-r * 0.42} ${-2 * r - 1.2} 0Z" fill="${bonnet}"/></g>`;
const ecume = (d: string) => trait(d, B, 5);
const LARGE = 'M-72 17q9-8 18 0M-42 19q10.500-9 21 0t21 0 21 0 21 0M54 17q9-8 18 0M-22 32q11-8 22 0t22 0';

const buste = (peau: string, tissu: string) => `${trait('M-29 2C-44 2-54 6-62 15', peau, 12)}${trait('M29 2C44 2 54 6 62 15', peau, 12)}<path d="M-36 15C-36-8-20-13 0-13S36-8 36 15Z" fill="${tissu}"/>`;

const debout = (peau: string, bonnet: string, tissu = peau) => ({ corps: buste(peau, tissu) + tete(0, -31, 20, peau, bonnet), eau: LARGE });
const salut = (peau: string, bonnet: string, tissu = peau) => ({
  corps: `${trait('M-29 2C-44 2-54 6-62 15', peau, 12)}${trait('M29 2C46-8 50-34 45-60', peau, 12)}<path d="M-36 15C-36-8-20-13 0-13S36-8 36 15Z" fill="${tissu}"/>${tete(0, -31, 20, peau, bonnet)}`,
  eau: LARGE,
});
const crawl = (peau: string, bonnet: string, maillot: string) => ({
  corps: `<path d="M-60 15C-44 1-8-4 34 15Z" fill="${peau}"/><path d="M-52 15q8-9 24-11v11Z" fill="${maillot}"/>${tete(41, 0, 18, peau, bonnet, 24)}${trait('M12 6C4-34 34-58 66-24', peau, 12)}`,
  eau: 'M-88 9q6-9 13-3M-90 20q11-9 22 0t22 0 22 0 22 0 22 0 22 0 22 0M66-12q8-3 11 5',
});
const bouee = (peau: string, bonnet: string, couleur: string) => ({
  corps: `<ellipse cy="5" rx="47" ry="15" fill="none" stroke="${couleur}" stroke-width="17"/><path d="M-27 15C-27-11-15-15 0-15S27-11 27 15Z" fill="${peau}"/>${tete(0, -33, 19, peau, bonnet)}${trait('M-23-3C-34-4-40-1-44 6M23-3C34-4 40-1 44 6', peau, 11)}`,
  devant: `${trait('M-47 5A47 15 0 0 0 47 5', couleur, 17)}<path d="M-47 5A47 15 0 0 0 47 5" fill="none" stroke="#fff" stroke-width="17" stroke-dasharray="17 17"/>`,
  eau: 'M-76 26q9-8 18 0M-40 35q10-7 20 0t20 0 20 0 20 0M58 26q9-8 18 0',
});
const planche = (peau: string, bonnet: string, maillot: string) => ({
  corps: `${trait('M-14 5C-20-8-30-14-42-18', peau, 11)}<path d="M-34 15C-30 1 20-1 72 9v6Z" fill="${peau}"/><path d="M6 15V1.500l28 2V15Z" fill="${maillot}"/>${tete(-46, 4, 17, peau, bonnet, -72)}${trait('M72 9V2', peau, 9)}`,
  eau: 'M-88 18q10-8 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0M-30 31q11-8 22 0t22 0',
});
const aide = (peau: string, bonnet: string) => ({
  corps: `${trait('M-16 16C-34 13-44 2-57-3', peau, 12)}${trait('M16 16C34 13 46 4 58 1', peau, 12)}${tete(0, 1, 20, peau, bonnet, -26)}`,
  eau: 'M-78 9q7-9 14 0M-70 21q10-8 20 0t20 0 20 0 20 0 20 0 20 0 20 0M66 9q6-8 13-2M-46 34q11-8 22 0M10 35q11-8 22 0',
});

const modeles: { corps: string; devant?: string; eau: string }[] = [
  debout(P[0], M, J),
  salut(P[3], B),
  debout(P[2], J),
  bouee(P[1], M, J),
  crawl(P[1], B, M),
  planche(P[0], J, M),
  salut(P[1], M, C),
  bouee(P[3], J, M),
  planche(P[2], B, J),
  debout(P[3], C, B),
  crawl(P[3], J, B),
  aide(P[1], M),
];

/** Une feuille de symboles, un par nageur. */
export const symboles = `<defs><clipPath id="hors-eau"><path d="M-100-100H100V15H-100Z"/></clipPath></defs>${modeles
  .map(
    (m, i) =>
      `<symbol id="nageur-${i}" viewBox="-100 -100 200 200"><ellipse cy="22" rx="68" ry="15" fill="#2f4bcb"/><g clip-path="url(#hors-eau)">${m.corps}</g>${m.devant ?? ''}${ecume(m.eau)}</symbol>`,
  )
  .join('')}`;

/** La mer, dans le repère de chaque format : horizon, bandes d'eau, ligne d'eau, sable. */
export const mers = {
  l: { w: 2200, h: 1240, horizon: 236, ligne: 338, bord: 960, soleil: 1660, r: 168 },
  p: { w: 1080, h: 1920, horizon: 330, ligne: 470, bord: 1500, soleil: 770, r: 150 },
};
