/**
 * Pli déplie une demande en démarche : il relie les besoins contenus dans une même
 * phrase, anticipe ce qui n'a pas été demandé, et répartit qui fait quoi.
 * Démonstration scénarisée : des expressions régulières jouent le rôle du modèle,
 * et aucune donnée n'est envoyée.
 */
export type Qui = 0 | 1 | 2;

export const QUI = [
  { nom: 'Pli s’en charge', court: 'Pli agit', couleur: '#ff4a1c' },
  { nom: 'Vous validez', court: 'À valider', couleur: '#1238a6' },
  { nom: 'Un postier passe', court: 'Postier', couleur: '#10131c' },
] as const;

/** Tracés sur une grille de 24, partagés par la page et par la 3D. */
export const ICONES = {
  colis: 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z M3 7.5 12 12l9-4.5 M12 12v9',
  route: 'M5 21V3 M5 5v4a5 5 0 0 0 5 5h10 M16 10l4 4-4 4',
  plume: 'M3 21h18 M4 16C8 9 11 3 13 4s-6 12-3 12 4-5 6-5 0 5 5 4',
  personne: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-5 3.5-7 8-7s8 2 8 7',
  loupe: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15z M16 16l5 5',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c4 4 4 14 0 18 M12 3c-4 4-4 14 0 18',
  date: 'M4 6h16v14H4z M4 11h16 M8 3v5 M16 3v5',
  dossier: 'M3 6h7l2 3h9v11H3z',
  bulle: 'M4 4h16v12H11l-5 4v-4H4z',
} as const;

export interface Action {
  qui: Qui;
  icone: keyof typeof ICONES;
  titre: string;
  texte: string;
  /** Vrai quand l'usager ne l'avait pas demandé. */
  prevu?: boolean;
}

export interface Plan {
  demande: string;
  photo: boolean;
  /** Fragments de la phrase dont Pli s'est servi, dans l'ordre : [début, fin]. */
  lu: [number, number][];
  actions: Action[];
}

export const PHOTO = 'Photo d’un avis de passage';
export const EXEMPLE = 'Je déménage samedi, j’attends un colis et ma grand-mère ne peut pas se déplacer.';

const THEMES = {
  numero: /\b(?=(?:[a-z]*[ ]?\d){8})\d?[a-z]{0,2}[ ]?\d[\d ]{7,}\d\b/,
  humain: /parler( a)?|quelqu'un|un humain|conseiller/,
  banque: /banque|bancaire|\bcompte\b|credit|epargne|\bpret (immo\w*|conso\w*|etudiant)/,
  abime: /abime\w*|casse\w*|endommage\w*|ouvert a l'arrivee/,
  perdu: /perdue?s?\b|jamais (arrivee?|recue?)|(pas|rien) (ete )?recue?|disparu\w*/,
  demenage: /demenag\w*|nouvelle adresse|change\w* d'adresse/,
  absent: /vacances|absente?|je pars|en voyage|pas la\b|pas chez moi/,
  aide: /(ma |mon |mes )?(grand-|belle-|beau-)?(mere|pere)\b( ne (peut|sort)[^,.;]*)?|mamie|papi\b|mes parents|voisine?\b|ne peu[tx] (pas|plus)[^,.;]*|handicap\w*|a l'hopital/,
  etranger: /etranger|japon|canada|etats-unis|angleterre|suisse|maroc|algerie|tunisie|senegal|bresil|chine|vietnam|international\w*/,
  recommande: /recommandee?s?/,
  timbre: /timbres?( simples?)?|affranch\w*/,
  envoi: /cadeaux?|envoyer|expedier|poster\b/,
  bureau: /horaires?|bureau( de poste)?|ouvert\b/,
  colis: /colis|paquets?|livraison/,
  date: /avant (noel|le \d+( \w+)?|(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche))|\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain|noel)\b|le \d+ \w+/,
};
type Theme = keyof typeof THEMES;

/** Même longueur que l'original, pour surligner au bon endroit. */
const aplatir = (t: string) => Array.from(t, (c) => (c === '’' ? "'" : (c.normalize('NFD')[0] ?? c).toLowerCase())).join('');

const FEMININ = /mere|mamie|voisine/;

export const deplier = (saisie: string): Plan => {
  const demande = saisie.normalize('NFC').trim();
  if (demande === PHOTO)
    return {
      demande,
      photo: true,
      lu: [],
      actions: [
        { qui: 0, icone: 'loupe', titre: 'Avis déchiffré', texte: 'Numéro, date et bureau lus sur la photo, même écrits à la main.' },
        { qui: 1, icone: 'date', titre: 'Nouveau passage proposé', texte: 'Deux créneaux au choix. Un mot suffit pour répondre.' },
        { qui: 2, icone: 'personne', titre: 'Gardé pour la tournée', texte: 'Le postier repasse avec le colis si vous ne pouvez pas sortir.', prevu: true },
      ],
    };

  const plat = aplatir(demande);
  const lu: [number, number][] = [];
  const vu = {} as Record<Theme, string | undefined>;
  for (const [nom, r] of Object.entries(THEMES) as [Theme, RegExp][]) {
    let m = r.exec(plat);
    // « Envoyer à ma mère » désigne un destinataire, pas quelqu'un à aider.
    if (m && nom === 'aide' && !/ ne |handicap|hopital/.test(m[0]) && /(^|\s)(a|pour) $/.test(plat.slice(0, m.index))) m = null;
    vu[nom] = m ? demande.slice(m.index, m.index + m[0].length) : undefined;
    if (m && !lu.some(([a, b]) => m.index < b && m.index + m[0].length > a)) lu.push([m.index, m.index + m[0].length]);
  }
  lu.sort((a, b) => a[0] - b[0]);

  const a: Action[] = [];
  const quand = vu.date?.toLowerCase().replace('noel', 'Noël').replace('noël', 'Noël');
  const envoie = !!(vu.envoi || vu.etranger) && !vu.abime && !vu.perdu;

  if (vu.abime) {
    a.push({ qui: 0, icone: 'dossier', titre: 'Dossier monté', texte: 'Date, envoi et photos réunis. L’histoire ne se raconte qu’une fois.' });
    a.push({ qui: 2, icone: 'personne', titre: 'Un postier tranche', texte: 'Il reçoit le dossier complet. L’IA ne refuse jamais une réclamation.' });
  } else if (vu.perdu) {
    a.push({ qui: 0, icone: 'loupe', titre: 'Trajet reconstitué', texte: 'Pli repère l’étape où l’envoi s’est arrêté.' });
    a.push({ qui: 2, icone: 'personne', titre: 'Un postier vérifie sur place', texte: 'Il cherche au dernier point connu, trajet sous les yeux.' });
  } else if ((vu.colis || vu.numero) && !envoie) {
    if (vu.demenage) {
      a.push({ qui: 0, icone: 'colis', titre: 'Colis suivi jusqu’au départ', texte: 'Il doit arriver avant le déménagement : on ne change rien.' });
      a.push({ qui: 0, icone: 'route', titre: 'Plan B déjà prêt', texte: 'En cas de retard, il part vers un point de retrait près du nouveau logement.', prevu: true });
    } else {
      a.push(
        vu.numero
          ? { qui: 0, icone: 'colis', titre: 'Numéro reconnu', texte: 'Le suivi s’ouvre tout de suite. Ici, une simple règle suffit, sans IA.' }
          : { qui: 0, icone: 'colis', titre: 'Colis sous surveillance', texte: 'Le numéro ou une photo de l’avis suffit. Pli suit le reste.' },
      );
      if (!vu.absent) a.push({ qui: 0, icone: 'route', titre: 'Alerte seulement si ça change', texte: 'En cas de retard, Pli prévient et propose déjà une solution.', prevu: true });
    }
  }
  if (vu.absent && (vu.colis || vu.abime || vu.perdu) && !envoie)
    a.push(
      vu.abime || vu.perdu
        ? { qui: 0, icone: 'date', titre: 'Réponse avant votre départ', texte: 'Pli signale votre absence et demande un retour avant.', prevu: true }
        : { qui: 1, icone: 'date', titre: 'Livraison à décaler', texte: 'Le colis tomberait pendant votre absence. Autre jour, ou un voisin ?', prevu: true },
    );
  if (vu.demenage) {
    a.push({ qui: 1, icone: 'plume', titre: 'Courrier à faire suivre', texte: `Formulaire rempli depuis votre phrase${quand ? `, dès ${quand.replace(/^avant /, '')}` : ''}. Reste à signer.` });
    if (!vu.colis) a.push({ qui: 0, icone: 'bulle', titre: 'Les oubliés du changement', texte: 'Pli liste qui prévenir de la nouvelle adresse et prépare le message.', prevu: true });
  }
  if (vu.recommande) a.push({ qui: 1, icone: 'plume', titre: 'Recommandé préparé', texte: 'Destinataire et preuve d’envoi remplis. Relisez, signez.' });
  if (vu.timbre) {
    a.push({ qui: 0, icone: 'loupe', titre: 'Timbres courants trouvés', texte: 'Compris : pour écrire, pas pour collectionner.' });
    a.push({ qui: 1, icone: 'colis', titre: 'Panier prêt', texte: 'Pli propose la quantité selon ce que vous postez. Vous ajustez.' });
  }
  if (envoie && !vu.recommande && !vu.timbre) {
    if (vu.etranger) a.push({ qui: 0, icone: 'globe', titre: 'Douane préparée', texte: 'Déclaration préremplie à partir de ce que contient le paquet.', prevu: true });
    if (quand) a.push({ qui: 0, icone: 'date', titre: 'Date limite calculée', texte: `Pour ${quand.startsWith('avant') ? `arriver ${quand}` : `tenir la date (${quand})`}, Pli remonte jusqu’au dernier jour de dépôt.`, prevu: true });
    a.push({ qui: 1, icone: 'plume', titre: 'Étiquette à valider', texte: 'Adresse, format et tarif remplis. Vous vérifiez, vous payez.' });
    if (!vu.aide) a.push({ qui: 2, icone: 'personne', titre: 'Paquet pris chez vous', texte: 'Le postier l’emporte pendant sa tournée.' });
  }
  if (vu.banque) a.push({ qui: 2, icone: 'personne', titre: 'Un conseiller prend le relais', texte: 'Pli prépare le sujet du rendez-vous, jamais un conseil financier.' });
  if (vu.bureau && !a.length) a.push({ qui: 0, icone: 'loupe', titre: 'Bureau ouvert trouvé', texte: 'Le plus proche, à l’heure où vous êtes libre.' });
  if (vu.aide)
    a.push({
      qui: 2,
      icone: 'personne',
      titre: FEMININ.test(plat) ? 'Un postier passe chez elle' : 'Un postier se déplace',
      texte: 'Il apporte les papiers déjà remplis et les fait signer sur place.',
    });
  if (vu.humain && !a.some((x) => x.qui === 2)) a.push({ qui: 2, icone: 'personne', titre: 'Un postier vous rappelle', texte: 'Il lit votre phrase avant d’appeler. Rien à répéter.' });
  if (!a.length) {
    a.push({ qui: 1, icone: 'bulle', titre: 'Une question, une seule', texte: 'C’est pour recevoir, envoyer ou signaler un problème ?' });
    a.push({ qui: 2, icone: 'personne', titre: 'Ou quelqu’un, tout de suite', texte: 'Dans le doute, Pli n’invente pas : il passe la main.' });
  }
  // Quatre volets au plus ; la visite d'un postier n'est jamais sacrifiée.
  while (a.length > 4) a.splice(a.findLastIndex((x) => x.qui !== 2), 1);
  return { demande, photo: false, lu, actions: a };
};

/** Demandes d'exemple du tas. Seule « des timbres simples » reprend un avis d'usager. */
export const LETTRES: { qui: Qui; texte: string[] }[] = [
  { qui: 0, texte: ['Où est mon colis ?'] },
  { qui: 0, texte: ['Le livreur est passé,', 'j’étais sous la douche'] },
  { qui: 0, texte: ['Un cadeau au Japon', 'avant Noël'] },
  { qui: 1, texte: ['Je voulais juste', 'des timbres simples !'] },
  { qui: 1, texte: ['Je déménage,', 'je fais quoi ?'] },
  { qui: 1, texte: ['Je pars trois mois,', 'et mon courrier ?'] },
  { qui: 2, texte: ['Mon colis est arrivé', 'abîmé'] },
  { qui: 2, texte: ['Mon père ne peut', 'plus se déplacer'] },
  { qui: 2, texte: ['Je veux parler', 'à quelqu’un'] },
];
