/**
 * Informations globales — issues du CV (public/cv/gaspard-bayle-cv.pdf).
 * Ne rien ajouter ici qui ne soit pas vérifiable.
 */
export const site = {
  name: 'Gaspard Bayle',
  shortName: 'G. Bayle',
  role: 'Designer global & ingénieur informatique',
  description:
    'Portfolio de Gaspard Bayle — double cursus Designer global et Ingénieur informatique (CY École de Design × CY Tech). Design d’innovation, UX/UI, design produit : de la recherche terrain à l’interface.',
  lang: 'fr',
  locale: 'fr_FR',
  email: 'gaspard.bayle.pro@gmail.com',
  linkedin: 'https://www.linkedin.com/in/gaspard-bayle-67171a301',
  cv: 'cv/gaspard-bayle-cv.pdf',
  education: {
    degree: 'Double diplôme : ingénieur en informatique & Master Designer global',
    schools: 'CY Tech × CY École de Design',
    period: '2021 — 2027',
  },
  companyProjects: 16,
  /** Version courte de la recherche, pour l'accueil. */
  stage: 'Stage de fin d’études, 6 mois, à partir de mai 2027',
  /** Recherche en cours, telle qu'annoncée dans le CV. */
  availability: 'Je cherche mon stage de fin d’études de 6 mois, à partir de mai 2027.',
} as const;

export const nav = [
  { label: 'Projets', href: 'projets/' },
  { label: 'À propos', href: 'a-propos/' },
  { label: 'Lab', href: 'lab/' },
] as const;
