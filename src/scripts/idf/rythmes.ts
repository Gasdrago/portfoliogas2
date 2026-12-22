/**
 * Le rythme de chaque compagnon sur la manette, traduit des adjectifs du dossier
 * (« scénarisées », « légères », « engageantes », « douce et progressive »).
 * Chaque fonction donne une intensité 0 → 1 à l'instant t, en secondes.
 */
const choc = (t: number, a: number, d: number) => (t < a ? 0 : Math.exp(-(t - a) / d));
export const rythmes: Record<string, { force: (t: number) => number; motif: number[] }> = {
  animateur: {
    // Le suspense monte, puis éclate.
    force: (t) => {
      const u = t % 3.4;
      return u < 2 ? 0.55 * (u / 2) ** 2 : u < 2.2 ? 0.05 : choc(u, 2.2, 0.32);
    },
    motif: [30, 90, 45, 70, 70, 50, 110, 160, 380],
  },
  mentor: {
    // Un repère léger et régulier.
    force: (t) => 0.42 * choc(t % 1.25, 0.1, 0.1),
    motif: [35, 700, 35, 700, 35],
  },
  complice: {
    // Trois rebonds, comme un rire.
    force: (t) => {
      const u = t % 1.9;
      return Math.max(0.95 * choc(u, 0.1, 0.09), 0.75 * choc(u, 0.36, 0.09), 0.9 * choc(u, 0.62, 0.16));
    },
    motif: [90, 110, 70, 110, 160],
  },
  calme: {
    // Une respiration.
    force: (t) => 0.3 * (0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / 4.6)),
    motif: [20, 60, 25, 60, 30, 60, 25, 60, 20],
  },
};
