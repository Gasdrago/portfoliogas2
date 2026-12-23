import type { ImageMetadata } from 'astro';
import mobotixCouverture from '@/assets/mobotix/vues/couverture.jpg';
import mobotixVignette from '@/assets/mobotix/vues/vignette.jpg';
import laposteMascot from '@/assets/crops/laposte-postit.jpg';
import inraeAlts from '@/assets/projects/inrae/planches/alts.json';
import renaultAlts from '@/assets/projects/renault/planches/alts.json';
import mobotixAlts from '@/assets/projects/mobotix/planches/alts.json';
import inraeCouverture from '@/assets/projects/inrae/visuels/couverture.jpg';
import inraeVignette from '@/assets/projects/inrae/visuels/vignette.jpg';
import evobimAlts from '@/assets/projects/earth-to-earth/planches/alts.json';
import evobimCouverture from '@/assets/evobim/couverture.jpg';
import evobimVignette from '@/assets/evobim/vignette.jpg';
import idfCover from '@/assets/idf/couverture.jpg';
import idfManette from '@/assets/projects/idf/visuels/manette.jpg';
import renaultCover from '@/assets/renault/couverture.jpg';
import renaultVignette from '@/assets/renault/vignette.jpg';
import laposteCentre from '@/assets/projects/la-poste/visuels/centre-de-tri.webp';

/**
 * Projets — contenu extrait des planches de présentation originales
 * (src/assets/projects/*) et du CV. Aucun résultat ni chiffre n'est inventé :
 * les champs optionnels (`team`, `role`, `outcome`…) restent vides tant que
 * l'information n'est pas fournie, et les composants ne les affichent pas.
 */

/**
 * Deux lectures du portfolio. « Ingénierie » n'est pas une lecture tant qu'aucun
 * projet ne montre du code ou une simulation réalisés par Gaspard.
 */
export type Selection = 'Conseil & innovation' | 'Produit & prototype';

export const selections: { name: Selection; verbs: string; id: string }[] = [
  { name: 'Conseil & innovation', verbs: 'Cadrer, enquêter, recommander', id: 'conseil' },
  { name: 'Produit & prototype', verbs: 'Concevoir, modéliser, démontrer', id: 'produit' },
];

export type ProjectTheme = 'renault' | 'mobotix' | 'inrae' | 'laposte' | 'earth' | 'idf';

export interface Project {
  slug: string;
  index: string;
  client: string;
  title: string;
  /** Problématique de départ, telle que formulée dans le dossier. */
  question: string;
  /** Année, si elle figure dans le CV ou le dossier. */
  year?: string;
  discipline: string;
  /** Phrase courte pour les aperçus. */
  summary: string;
  /** Missions, reprises du CV (vide si le projet n'y figure pas). */
  tasks: string[];
  /** Cadre du projet, affiché dans l'en-tête de l'étude de cas. */
  context?: string;
  theme: ProjectTheme;
  cover: ImageMetadata;
  coverAlt: string;
  /** Visuel secondaire pour le héros / les aperçus. */
  thumb: ImageMetadata;
  thumbAlt: string;
  deck: ImageMetadata[];
  /** Présentation en PDF (dans public/) et description de chaque planche. */
  presentation?: { pdf: string; alts: string[] };
  /** À compléter : composition de l'équipe, rôle précis, durée, résultats. */
  team?: string;
  role?: string;
  duration?: string;
  outcome?: string;
  /** Prototype en ligne, présenté après le contenu de l'étude de cas. */
  prototype?: { href: string; label: string };
  /** Affiche le bouton du prototype en haut de la fiche plutôt qu'après le contenu. */
  prototypeTop?: boolean;
  /** Légende de l'image d'ouverture : ce qu'il faut y remarquer. */
  coverCaption?: string;
  /** Lecture du portfolio à laquelle le projet est rattaché. */
  selection: Selection;
  /** Fait vérifiable issu du dossier, affiché sur les aperçus. */
  proof: string;
  /** Livrables du projet, tels qu'ils apparaissent dans le dossier. */
  deliverables: string[];
}

type Glob = Record<string, { default: ImageMetadata }>;

const sortDeck = (glob: Glob) =>
  Object.keys(glob)
    .sort()
    .map((key) => glob[key].default);

const renaultDeck = sortDeck(
  import.meta.glob<{ default: ImageMetadata }>('../assets/projects/renault/planches/*.jpg', { eager: true }),
);
const mobotixDeck = sortDeck(
  import.meta.glob<{ default: ImageMetadata }>('../assets/projects/mobotix/planches/*.jpg', { eager: true }),
);
const inraeDeck = sortDeck(
  import.meta.glob<{ default: ImageMetadata }>('../assets/projects/inrae/planches/*.jpg', { eager: true }),
);
const laposteDeck = sortDeck(
  import.meta.glob<{ default: ImageMetadata }>('../assets/projects/la-poste/*.png', { eager: true }),
);
const idfDeck = sortDeck(
  import.meta.glob<{ default: ImageMetadata }>('../assets/projects/idf/planches/*.jpg', { eager: true }),
);
const earthDeck = sortDeck(
  import.meta.glob<{ default: ImageMetadata }>('../assets/projects/earth-to-earth/planches/*.jpg', { eager: true }),
);

/** Accès 1-indexé à une planche, pour rester aligné sur la numérotation des dossiers. */
export const slide = (deck: ImageMetadata[], n: number): ImageMetadata => {
  const image = deck[n - 1];
  if (!image) throw new Error(`Planche ${n} introuvable`);
  return image;
};

export const decks = {
  renault: renaultDeck,
  mobotix: mobotixDeck,
  inrae: inraeDeck,
  laposte: laposteDeck,
  earth: earthDeck,
  idf: idfDeck,
};

export const projects: Project[] = [
  {
    slug: 'renault-center-view',
    index: '01',
    client: 'Renault',
    title: 'Main levée',
    question: 'Comment créer le Fosbury de l’interaction de la mobilité ?',
    year: '2024',
    discipline: 'Design d’innovation',
    summary:
      'Un copilote qui propose, un volant qui décide : un losange relevable donne un corps lisible à l’IA, l’écran explique, deux touches valident ou refusent.',
    tasks: [
      'Définir l’interaction et analyser le tableau de bord automobile',
      'Identifier les problèmes utilisateurs et formuler une problématique',
      'Élaborer un nouveau tableau de bord plus intuitif, simple et sécurisé',
      'Concevoir un nouveau volant et des boutons adaptés',
    ],
    selection: 'Produit & prototype',
    proof: '87 % des usages tiennent en trois applications',
    deliverables: [
      'Analyse de l’habitacle',
      'Enquête d’usage',
      'Maquette 3D (Blender)',
      'Interface du losange',
      'Récit interactif',
    ],
    theme: 'renault',
    cover: renaultCover,
    coverAlt:
      'Le tableau de bord de Main levée, en noir et blanc : un volant aux touches de validation et de refus, un écran central, et un losange noir debout sur la planche de bord.',
    thumb: renaultVignette,
    thumbAlt:
      'Le losange de Main levée debout sur la planche de bord, en noir et blanc : un signe blanc fait de deux voies, dont une s’écarte.',
    deck: renaultDeck,
    presentation: { pdf: 'presentations/renault-main-levee.pdf', alts: renaultAlts },
  },
  {
    slug: 'la-poste',
    index: '02',
    year: '2025',
    client: 'La Poste',
    title: 'Pli',
    question: 'Quel avenir pour l’IA à La Poste ?',
    discipline: 'UX design & IA',
    summary:
      'Une phrase suffit : l’IA de Pli la déplie en démarche complète, anticipe la suite et peut envoyer un postier.',
    tasks: [],
    context: 'Projet d’entreprise — CY École de Design',
    team: 'Gaspard Bayle, Kevidu D. Kussiyage, Alexandre Vo Thanh',
    selection: 'Conseil & innovation',
    proof: '15 entretiens, de 16 à 64 ans',
    deliverables: [
      '15 entretiens',
      'Analyse de l’arborescence du site',
      'Principes d’une IA éthique',
      'Mascotte et scénario d’usage',
      'Prototype web de 2025',
      'Démonstration interactive et plan d’intégration de l’IA (reprise 2026)',
    ],
    theme: 'laposte',
    cover: laposteCentre,
    coverAlt:
      'Pli, un centre de tri en 3D : une demande se déplie en plusieurs actions, réparties entre Pli, l’usager et un postier.',
    thumb: laposteMascot,
    thumbAlt: 'La mascotte du projet : un oiseau bleu à crête jaune, dérivé du logo de La Poste.',
    deck: laposteDeck,
    prototype: { href: 'https://postal-simplicity.lovable.app', label: 'Post-it, la version de 2025' },
  },
  {
    slug: 'earth-to-earth',
    index: '03',
    year: '2025',
    client: 'Earth to Earth',
    title: 'EvoBIM',
    question:
      'Quelle organisation industrielle innovante pour optimiser la conception et la réalisation de bâtiments de logements abordables ?',
    discipline: 'Design systémique & innovation',
    summary:
      'Un bâtiment qui change d’usage au lieu d’être démoli : une structure qui reste, des modules que l’on remplace, une plateforme pour les six familles d’acteurs.',
    tasks: [],
    context: 'Projet — CY École de Design',
    team: 'Gaspard Bayle, Matthys Tachon-Panafieu, Améline Guérineau',
    selection: 'Conseil & innovation',
    proof: '6 familles d’acteurs cartographiées, 4 entretiens',
    deliverables: [
      'Carte des acteurs',
      'Entretiens métiers',
      'Benchmark international',
      'Modèle de filière intégrée',
      'Business model',
      'Maquette d’interface',
      'Maquette 3D interactive',
    ],
    theme: 'earth',
    cover: evobimCouverture,
    coverAlt: 'Un bâtiment dessiné en coupe, au trait noir : quinze pièces habitées, un escalier dehors et un grand soleil noir derrière le toit.',
    thumb: evobimVignette,
    thumbAlt: 'L’angle du bâtiment dessiné au trait, un grand soleil noir derrière le toit et une pièce en rouge.',
    deck: earthDeck,
    prototype: {
      href: 'https://www.figma.com/make/8D06cxDeiikSyaadFha6nV/BIM-4.0-Interface-Design?fullscreen=1&t=xAgHVvosUZ9dBJwq-1&code-node-id=0-9',
      label: 'Maquette EvoBIM (Figma Make)',
    },
    presentation: { pdf: 'presentations/evobim.pdf', alts: evobimAlts },
  },
  {
    slug: 'mobotix-sun-scan',
    index: '04',
    client: 'Mobotix',
    title: 'Sun Scan',
    question: 'Comment faire de la caméra un outil pour l’utilisateur ?',
    year: '2023',
    discipline: 'Design produit',
    summary:
      'Faire passer la caméra de la surveillance à la bienveillance : un habillage en bouée de sauvetage et une application pour les maîtres-nageurs.',
    tasks: [
      'Définir les objectifs du projet et élaborer une stratégie',
      'Tester le POC (Proof of Concept)',
      'Designer une application mobile « Sun Scan »',
      'Concevoir un habillage de caméra',
    ],
    selection: 'Produit & prototype',
    proof: 'POC mené en piscine',
    deliverables: [
      'Stratégie produit',
      'POC terrain',
      'Habillage de la caméra',
      'Maquettes de l’application',
    ],
    theme: 'mobotix',
    cover: mobotixCouverture,
    coverAlt: 'Une bouée de sauvetage orange percée d’un objectif de caméra, devant un soleil jaune, plantée dans une mer bleue.',
    thumb: mobotixVignette,
    thumbAlt: 'La bouée-caméra Sun Scan devant un soleil jaune, sur un aplat de mer bleue.',
    deck: mobotixDeck,
    presentation: { pdf: 'presentations/mobotix-sun-scan.pdf', alts: mobotixAlts },
  },
  {
    slug: 'manuels-scolaires-numeriques',
    index: '05',
    year: '2025',
    client: 'Région Île-de-France',
    title: 'Comp-AI-gnons',
    question:
      'Comp-AI-gnons aide les lycéens à travailler leur manuel numérique avec un compagnon IA et une manette sensorielle, pour réviser à leur rythme et avec moins de stress.',
    discipline: 'UX & design produit',
    summary:
      'Vers un renouveau des habitudes pédagogiques : quatre compagnons IA et une manette haptique pour faire du manuel numérique un espace bienveillant.',
    tasks: [],
    context: 'Projet — CY École de Design',
    team: 'Gaspard Bayle, Kevidu D. Kussiyage, Alexandre Vo Thanh',
    role: 'Designer — impliqué à chaque étape, du terrain au test',
    selection: 'Produit & prototype',
    proof: 'POC : 55 scans dans 3 lieux',
    deliverables: [
      'Interviews et personas',
      'POC par QR code',
      'Quatre compagnons IA',
      'Manette modélisée en 3D',
      'Prototype web',
      'Test utilisateur',
    ],
    theme: 'idf',
    cover: idfCover,
    coverAlt:
      'Les quatre Comp-AI-gnons en 3D sur une page de cahier : un singe, une tortue, un caméléon et un panda, chacun devant un gribouillis de crayon de couleur.',
    thumb: idfManette,
    thumbAlt: 'La manette interactive en rendu 3D, avec ses touches, ses lumières et son joystick annotés.',
    deck: idfDeck,
    prototype: { href: 'https://empathic-learning-grove.lovable.app/', label: 'Tester le prototype' },
    prototypeTop: true,
  },
  {
    slug: 'inrae',
    index: '06',
    client: 'INRAE',
    title: 'Technologies à portée de main',
    question:
      'Comment accompagner les agriculteurs dans leur prise de décision d’adopter une technologie numérique ?',
    year: '2025',
    discipline: 'UX/UI design',
    summary:
      'Du terrain à la maquette : une plateforme qui aide les agriculteurs à comprendre, comparer et choisir une technologie agricole.',
    tasks: [
      'Analyse de terrain et entretiens',
      'Identifier les besoins des agriculteurs',
      'Repenser l’interface d’un site web',
      'Concevoir une maquette de site',
    ],
    selection: 'Conseil & innovation',
    proof: '4 entretiens de terrain',
    deliverables: [
      'Entretiens de terrain',
      'Carte mentale du problème',
      'Storyboard',
      'Système de pictogrammes',
      'Maquette interactive',
    ],
    theme: 'inrae',
    cover: inraeCouverture,
    coverAlt:
      'Interface posée sur un champ de salades vu du ciel : « Que faites-vous sur votre ferme ? », avec quatre cultures à toucher.',
    thumb: inraeVignette,
    thumbAlt:
      'Écran de proposition : un robot de désherbage recommandé pour 12 hectares, pendant que la machine suit son rang dans le champ.',
    deck: inraeDeck,
    presentation: { pdf: 'presentations/inrae-technologies-a-portee-de-main.pdf', alts: inraeAlts },
  },
];

/**
 * Autres projets mentionnés au CV ou fournis sans dossier d'images.
 * `href` optionnel : lien externe vers un prototype en ligne.
 */
export interface OtherProject {
  name: string;
  discipline: string;
  year?: string;
  note: string;
  href?: string;
}

export const otherProjects: OtherProject[] = [];

export const getProject = (slug: string): Project => {
  const project = projects.find((p) => p.slug === slug);
  if (!project) throw new Error(`Projet inconnu : ${slug}`);
  return project;
};

export const getNextProject = (slug: string): Project => {
  const i = projects.findIndex((p) => p.slug === slug);
  return projects[(i + 1) % projects.length];
};
