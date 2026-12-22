/**
 * Les trois voies, et le tri de démonstration.
 * Ce tri est scénarisé : des mots-clés jouent le rôle du modèle. Rien n'est envoyé.
 */
export type Voie = 0 | 1 | 2;

export const VOIES = [
  { nom: 'Règle simple', court: 'Règle', couleur: '#1238a6' },
  { nom: 'IA', court: 'IA', couleur: '#ff4a1c' },
  { nom: 'Postier', court: 'Postier', couleur: '#10131c' },
] as const;

export interface Reponse {
  voie: Voie;
  titre: string;
  texte: string;
  donnees: string;
  source: string;
}

const sansAccent = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, (c) => (c === '’' || c === "'" ? ' ' : ''));

const NUMERO = /\b(?=(?:[a-z]*\d){8})[a-z0-9]{11,15}\b/i;

const cas: [RegExp, Reponse][] = [
  [
    /abime|casse|endommage|perdu|vole|litige|reclam|plainte|rembours|jamais (recu|arrive)|pas recu|erreur|quelqu.?un|humain|conseiller|parler|urgence/,
    {
      voie: 2,
      titre: 'Un postier reprend.',
      texte: 'Il reçoit votre phrase telle quelle : vous n’aurez rien à répéter. Aucune décision n’est prise par la machine.',
      donnees: 'Votre phrase',
      source: 'Un conseiller',
    },
  ],
  [
    /banque|bancaire|compte|credit|pret (immo|conso|perso|etudiant)|epargne|virement|carte bancaire/,
    {
      voie: 2,
      titre: 'Un conseiller bancaire reprend.',
      texte: 'Pli oriente, il ne donne jamais de conseil financier.',
      donnees: 'Votre phrase',
      source: 'Un conseiller',
    },
  ],
  [
    /suivi|suivre (mon|ma|un|une) (colis|lettre|envoi)|ou est|ou en est|(colis|lettre).*(arrive|livre)|arrive.*(colis|lettre)|livraison/,
    {
      voie: 0,
      titre: 'Suivre un envoi.',
      texte: 'Il ne manque que le numéro de suivi, sur l’avis de passage ou le reçu. Collez-le ici, c’est la seule donnée utile.',
      donnees: 'Aucune pour l’instant',
      source: 'Suivi des envois',
    },
  ],
  [
    /demenag|changement d adresse|nouvelle adresse|faire suivre/,
    {
      voie: 1,
      titre: 'Faire suivre votre courrier.',
      texte: 'Compris : vous changez d’adresse. J’ouvre la page « Déménagement » si vous confirmez.',
      donnees: 'Votre phrase',
      source: 'Page « Déménagement »',
    },
  ],
  [
    /horaire|ouvert|ferme|bureau|adresse|proche|pres de/,
    {
      voie: 0,
      titre: 'Trouver un bureau de poste.',
      texte: 'La carte s’ouvre avec les horaires et l’itinéraire. Votre position n’est demandée que si vous la proposez.',
      donnees: 'Aucune pour l’instant',
      source: 'Annuaire des bureaux',
    },
  ],
  [
    /timbre|affranch/,
    {
      voie: 1,
      titre: 'Des timbres, sans la collection.',
      texte: 'Compris : des timbres courants, pas les beaux timbres. J’ouvre la page « Imprimer des timbres » si vous confirmez.',
      donnees: 'Votre phrase',
      source: 'Page « Imprimer des timbres »',
    },
  ],
  [
    /recommand/,
    {
      voie: 1,
      titre: 'Envoyer un recommandé.',
      texte: 'Compris : il vous faut une preuve d’envoi. J’ouvre la page « Envoi recommandé » si vous confirmez.',
      donnees: 'Votre phrase',
      source: 'Page « Envoi recommandé »',
    },
  ],
  [
    /etranger|international|douane/,
    {
      voie: 1,
      titre: 'Envoyer à l’étranger.',
      texte: 'Compris : l’envoi quitte la France. J’ouvre la page « Envoi international » si vous confirmez.',
      donnees: 'Votre phrase',
      source: 'Page « Envoi international »',
    },
  ],
  [
    /envoyer|envoi|expedier|poster|colis|cadeau|lettre|courrier/,
    {
      voie: 1,
      titre: 'Préparer un envoi.',
      texte: 'Compris : vous voulez envoyer quelque chose. J’ouvre la page « Envoi standard » si vous confirmez.',
      donnees: 'Votre phrase',
      source: 'Page « Envoi standard »',
    },
  ],
];

export const trier = (demande: string): Reponse => {
  // « 6A 1234 5678 901 » et « 6A12345678901 » sont le même numéro.
  const n = demande.replace(/(?<=\d[a-z]?)\s+(?=\d)/gi, '').match(NUMERO);
  const t = sansAccent(demande);
  // La plainte passe avant le numéro : un colis abîmé reste l'affaire d'un humain.
  if (cas[0][0].test(t)) return cas[0][1];
  if (n)
    return {
      voie: 0,
      titre: 'Suivre un envoi.',
      texte: `Numéro ${n[0].toUpperCase()} reconnu à son format. La page de suivi s’ouvre directement, sans passer par l’IA.`,
      donnees: 'Le numéro de suivi',
      source: 'Suivi des envois',
    };
  return (
    cas.find(([r]) => r.test(t))?.[1] ?? {
      voie: 2,
      titre: 'Dans le doute, un postier.',
      texte: 'Pli n’est pas sûr d’avoir compris. Plutôt que d’inventer une réponse, il passe la main.',
      donnees: 'Votre phrase',
      source: 'Un conseiller',
    }
  );
};

/** Demandes d'exemple imprimées sur les enveloppes. Seule « des timbres simples » reprend un avis d'usager. */
export const LETTRES: { voie: Voie; texte: string[] }[] = [
  { voie: 0, texte: ['Suivre mon colis', '6A 1234 5678 901'] },
  { voie: 0, texte: ['Les horaires', 'de mon bureau ?'] },
  { voie: 0, texte: ['Où est mon colis ?'] },
  { voie: 1, texte: ['Je voulais juste', 'des timbres simples !'] },
  { voie: 1, texte: ['Je déménage,', 'je fais quoi ?'] },
  { voie: 1, texte: ['Un cadeau à envoyer', 'à l’étranger'] },
  { voie: 2, texte: ['Mon colis est arrivé', 'abîmé'] },
  { voie: 2, texte: ['Ma lettre n’est', 'jamais arrivée'] },
  { voie: 2, texte: ['Je veux parler', 'à quelqu’un'] },
];
