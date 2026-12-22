import type { ImageMetadata } from 'astro';
import animateur from '@/assets/idf/animateur.webp';
import animateurTrait from '@/assets/idf/animateur-trait.svg';
import mentor from '@/assets/idf/mentor.webp';
import mentorTrait from '@/assets/idf/mentor-trait.svg';
import complice from '@/assets/idf/complice.webp';
import compliceTrait from '@/assets/idf/complice-trait.svg';
import calme from '@/assets/idf/calme.webp';
import calmeTrait from '@/assets/idf/calme-trait.svg';

export interface Compagnon {
  id: 'animateur' | 'mentor' | 'complice' | 'calme';
  nom: string;
  role: string;
  /** Traduction sur la manette : l'adjectif vient du dossier, la pièce de l'éclaté. */
  signaux: [quoi: string, comment: string, piece: string][];
  description: string;
  crayon: string;
  rendu: ImageMetadata;
  trait: ImageMetadata;
}

export const compagnons: Compagnon[] = [
  {
    id: 'animateur',
    nom: 'L’animateur',
    role: 'Fait de l’apprentissage un jeu, avec de l’humour et des défis interactifs.',
    signaux: [
      ['Lumière immersive', 'La fente et tous les liserés s’embrasent ensemble.', 'Fente, témoin, liserés'],
      ['Vibration scénarisée', 'Elle monte avec le suspense, puis éclate.', 'Moteur à masselotte'],
      ['Son', 'Voix expressives et bruitages.', 'Haut-parleur'],
    ],
    description: 'L’animateur, un singe au grand sourire, les bras ouverts.',
    crayon: '#ffc928',
    rendu: animateur,
    trait: animateurTrait,
  },
  {
    id: 'mentor',
    nom: 'Le mentor',
    role: 'Explique en détail et donne le contexte historique et scientifique.',
    signaux: [
      ['Lumière directionnelle', 'Un liseré après l’autre, elle attire l’œil sur le point clé.', 'Liserés des touches'],
      ['Vibration légère', 'Un repère sous le doigt, qui guide sans donner la réponse.', 'Un vibreur par touche'],
    ],
    description: 'Le mentor, une tortue à lunettes appuyée sur une grande clé.',
    crayon: '#ff9340',
    rendu: mentor,
    trait: mentorTrait,
  },
  {
    id: 'complice',
    nom: 'Le complice',
    role: 'Encourage, motive, lance des défis et donne des récompenses.',
    signaux: [
      ['Lumière expressive', 'Le témoin change de couleur à chaque réaction.', 'Témoin, liseré de paume'],
      ['Vibration engageante', 'Trois rebonds sous les doigts, comme un rire.', 'Un vibreur par touche'],
      ['Son', 'Des réactions pleines d’humour et de surprises.', 'Haut-parleur'],
    ],
    description: 'Le complice, un caméléon en chemise à fleurs, les bras écartés.',
    crayon: '#ff9fe0',
    rendu: complice,
    trait: compliceTrait,
  },
  {
    id: 'calme',
    nom: 'Le calme',
    role: 'Rassure, aide à gérer le stress et propose une approche douce.',
    signaux: [
      ['Lumière douce', 'La fente s’allume et s’éteint au rythme d’une respiration.', 'Fente lumineuse'],
      ['Vibration subtile', 'Un souffle léger au creux de la paume.', 'Coussinet et vibreur de paume'],
      ['Son', 'Une ambiance apaisante, pour se concentrer.', 'Haut-parleur'],
    ],
    description: 'Le calme, un panda aux yeux fermés, les paumes tournées vers le ciel.',
    crayon: '#8f78f5',
    rendu: calme,
    trait: calmeTrait,
  },
];
