import type { Machine, Plante } from './dessin';

/**
 * Catalogue de démonstration : technologies génériques, ordres de grandeur
 * fictifs. Ce n'est pas une donnée du projet d'origine.
 */
export type Activite = 'Céréales' | 'Maraîchage' | 'Élevage' | 'Viticulture';
export type Priorite = 'temps' | 'penibilite' | 'cout';
/** Façon dont la technologie se montre dans le champ. */
export type Effet = 'passage' | 'eau' | 'alerte' | 'traite';

export interface Tech {
  id: Machine;
  nom: string;
  cout: 1 | 2 | 3;
  minHa: number;
  pour: Priorite[];
  quoi: string;
  effet: Effet;
  sans: string;
  avec: string;
  /** Ce que la technologie ne prend pas : la réponse au « non » du terrain. */
  reste: string;
}

export const cultures: Record<Activite, { plante: Plante; de: string }> = {
  Céréales: { plante: 'ble', de: 'de céréales' },
  Maraîchage: { plante: 'salade', de: 'de maraîchage' },
  Élevage: { plante: 'herbe', de: 'd’élevage' },
  Viticulture: { plante: 'vigne', de: 'de vigne' },
};

export const priorites: Record<Priorite, string> = {
  temps: 'gagner du temps',
  penibilite: 'réduire la pénibilité',
  cout: 'limiter l’investissement',
};

const station: Tech = {
  id: 'station',
  nom: 'Station météo connectée',
  cout: 1,
  minHa: 1,
  pour: ['cout'],
  quoi: 'Des prévisions à l’échelle de l’exploitation.',
  effet: 'alerte',
  sans: 'La météo du canton, la même pour toutes les parcelles.',
  avec: 'Les coins du champ à surveiller aujourd’hui sont signalés.',
  reste: 'Lire le ciel, et décider de sortir ou non.',
};

const capteur: Tech = {
  id: 'capteur',
  nom: 'Capteurs de sol',
  cout: 1,
  minHa: 3,
  pour: ['cout', 'temps'],
  quoi: 'Savoir où et quand intervenir, parcelle par parcelle.',
  effet: 'alerte',
  sans: 'Tout le champ se ressemble. Il faut aller voir partout.',
  avec: 'Le champ indique lui-même les endroits où aller.',
  reste: 'Y aller, et toucher la terre pour trancher.',
};

export const catalogue: Record<Activite, Tech[]> = {
  Céréales: [
    {
      id: 'tracteur',
      nom: 'Guidage optique du tracteur',
      cout: 2,
      minHa: 40,
      pour: ['temps', 'penibilite'],
      quoi: 'Une caméra lit le rang et garde le tracteur dessus.',
      effet: 'passage',
      sans: 'La trajectoire dérive : des plants sont couchés, d’autres traités deux fois.',
      avec: 'La caméra suit le rang. Le tracteur reste dans son passage.',
      reste: 'Le volant, le pas de travail et le dernier mot.',
    },
    { ...capteur, minHa: 5 },
    station,
  ],
  Maraîchage: [
    {
      id: 'desherbeur',
      nom: 'Robot de désherbage',
      cout: 3,
      minHa: 8,
      pour: ['penibilite', 'temps'],
      quoi: 'Il désherbe entre les rangs à votre place.',
      effet: 'passage',
      sans: 'Un outil tiré au tracteur dérive et couche des salades.',
      avec: 'Le robot enjambe le rang et ne touche pas aux salades.',
      reste: 'Planter, goûter, récolter.',
    },
    {
      id: 'irrigation',
      nom: 'Irrigation pilotée',
      cout: 2,
      minHa: 3,
      pour: ['temps', 'cout'],
      quoi: 'L’arrosage se règle selon l’humidité du sol.',
      effet: 'eau',
      sans: 'Tout le champ reçoit la même eau, même les plants qui n’ont pas soif.',
      avec: 'Seuls les plants qui ont soif sont arrosés.',
      reste: 'Le seuil, et la vanne qu’on ferme à la main.',
    },
    station,
  ],
  Élevage: [
    {
      id: 'traite',
      nom: 'Robot de traite',
      cout: 3,
      minHa: 30,
      pour: ['temps', 'penibilite'],
      quoi: 'La traite se fait sans astreinte matin et soir.',
      effet: 'traite',
      sans: 'Tout le troupeau attend son tour, à heure fixe.',
      avec: 'Chaque vache vient quand elle le souhaite. Les autres pâturent.',
      reste: 'La visite au troupeau, à votre heure.',
    },
    {
      id: 'collier',
      nom: 'Colliers de suivi du troupeau',
      cout: 2,
      minHa: 10,
      pour: ['temps'],
      quoi: 'Une alerte quand un animal change de comportement.',
      effet: 'alerte',
      sans: 'Une vache va mal. Laquelle ? Il faut toutes les observer.',
      avec: 'Celle qui a changé de comportement est signalée.',
      reste: 'L’approcher, l’examiner, la soigner.',
    },
    station,
  ],
  Viticulture: [
    {
      id: 'enjambeur',
      nom: 'Robot enjambeur',
      cout: 3,
      minHa: 15,
      pour: ['penibilite', 'temps'],
      quoi: 'Il travaille le sol entre les rangs de vigne.',
      effet: 'passage',
      sans: 'Au tracteur, entre deux rangs serrés, le moindre écart touche les ceps.',
      avec: 'Le robot passe au-dessus du rang et garde ses distances.',
      reste: 'La taille, les vendanges, le vin.',
    },
    capteur,
    station,
  ],
};

export interface Proposition extends Tech {
  raisons: { ok: boolean; texte: string }[];
}

export const recommander = (activite: Activite, ha: number, priorite: Priorite): Proposition[] =>
  catalogue[activite]
    .map((t) => {
      const taille = ha >= t.minHa;
      const but = t.pour.includes(priorite);
      const score = (but ? 2 : 0) + (taille ? 2 : -2) - (priorite === 'cout' ? t.cout - 1 : 0);
      return {
        ...t,
        score,
        raisons: [
          { ok: but, texte: but ? `Aide à ${priorites[priorite]}` : `Ne vise pas d’abord à ${priorites[priorite]}` },
          { ok: taille, texte: taille ? `Adapté à ${ha} ha` : `Se justifie plutôt dès ${t.minHa} ha` },
        ],
      };
    })
    .sort((a, b) => b.score - a.score);
