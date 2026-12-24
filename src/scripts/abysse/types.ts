import type { Pierre } from './matieres';

/** Contrat commun des merveilles englouties. Mètres, y vers le haut, façade du monument vers +z. */

export type Vec3 = [number, number, number];

export interface Lettre {
  /** Caractère, pour s'y retrouver. */
  c: string;
  /** Tracé complet (parties cachées comprises), en pixels de l'affiche 3840 × 2160. Commandes absolues M L Q C Z. */
  d: string;
  /** Distance à l'œil, dans l'axe du regard, en mètres. Plus loin que le monument, il la cache. */
  p: number;
  /** Épaisseur, en mètres. */
  e?: number;
}

export interface Ambiance {
  /** Couleur que l'eau renvoie, à hauteur des yeux. Linéaire. */
  teinte: Vec3;
  /** La même, vers la surface : c'est ce dégradé qui dit l'heure et le temps qu'il fait. */
  haut: Vec3;
  /** Le ciel deviné à travers la surface. */
  ciel: Vec3;
  /** Ce que l'eau absorbe, par mètre. Plus petit : plus clair, plus loin. */
  sigma: Vec3;
  /** Soleil. Linéaire ; le rouge se perd le premier avec la profondeur, il faut en mettre plus. */
  soleil: Vec3;
  /** Force des rayons dans l'eau. */
  rayons: number;
}

export interface Merveille {
  id: string;
  nom: string;
  lieu: string;
  /** Fichier de l'affiche d'origine, dans src/assets/lab/typographie. */
  affiche: string;
  /** Couleur des lettres sur l'affiche. */
  couleur: string;
  /** Seconde couleur, si l'affiche en a deux : indices des lettres concernées. */
  /** Teinte des lettres alignées, si l'eau fausse trop celle de l'affiche. */
  alignee?: string;
  couleur2?: { valeur: string; lettres: number[] };
  /**
   * Le seul point d'où tout s'aligne : l'œil, dans le repère du monument, ce qu'il regarde,
   * et l'ouverture horizontale (degrés) de l'affiche 16:9 entière.
   */
  oeil: Vec3;
  regard: Vec3;
  champ: number;
  lettres: Lettre[];
  /** Rayon au sol à garder libre de rochers et de plantes, en mètres. */
  emprise: number;
  ambiance: Ambiance;
  /** Modèles qui accompagnent le monument : ce qui l'abrite, ce qui y pousse. */
  decor?: string[];
  /** Réglages des matières du modèle, par nom de matière dans le GLB. */
  matieres?: Record<string, Pierre>;
}

export interface Qualite {
  nom: 'haute' | 'moyenne' | 'basse';
  /** Densité de pixels maximale. */
  dpr: number;
  msaa: number;
  ombre: number;
  eau: number;
  /** Pas des rayons de lumière. */
  rayons: number;
  /** Part de la végétation et de la faune. */
  vie: number;
}

export const QUALITES: Record<Qualite['nom'], Qualite> = {
  haute: { nom: 'haute', dpr: 1.5, msaa: 4, ombre: 2048, eau: 512, rayons: 22, vie: 1 },
  moyenne: { nom: 'moyenne', dpr: 1.25, msaa: 4, ombre: 1536, eau: 256, rayons: 14, vie: 0.55 },
  basse: { nom: 'basse', dpr: 1.75, msaa: 2, ombre: 1024, eau: 256, rayons: 8, vie: 0.28 },
};
