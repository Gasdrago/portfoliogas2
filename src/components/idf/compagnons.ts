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
  /** Traduction sur la manette, reprise du dossier. */
  signaux: string;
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
    signaux: 'Lumières immersives, vibrations scénarisées, voix expressives et bruitages.',
    description: 'L’animateur, un singe au grand sourire, les bras ouverts.',
    crayon: '#ffc928',
    rendu: animateur,
    trait: animateurTrait,
  },
  {
    id: 'mentor',
    nom: 'Le mentor',
    role: 'Explique en détail et donne le contexte historique et scientifique.',
    signaux: 'Lumières directionnelles sur les points clés, vibrations légères qui guident sans donner la réponse.',
    description: 'Le mentor, une tortue à lunettes appuyée sur une grande clé.',
    crayon: '#ff9340',
    rendu: mentor,
    trait: mentorTrait,
  },
  {
    id: 'complice',
    nom: 'Le complice',
    role: 'Encourage, motive, lance des défis et donne des récompenses.',
    signaux: 'Lumières expressives, vibrations engageantes, réactions audio pleines d’humour.',
    description: 'Le complice, un caméléon en chemise à fleurs, les bras écartés.',
    crayon: '#ff9fe0',
    rendu: complice,
    trait: compliceTrait,
  },
  {
    id: 'calme',
    nom: 'Le calme',
    role: 'Rassure, aide à gérer le stress et propose une approche douce.',
    signaux: 'Lumière douce et progressive, vibrations légères, ambiance sonore apaisante.',
    description: 'Le calme, un panda aux yeux fermés, les paumes tournées vers le ciel.',
    crayon: '#8f78f5',
    rendu: calme,
    trait: calmeTrait,
  },
];
