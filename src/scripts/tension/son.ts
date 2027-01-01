/** Le verre : il chante quand on le tire, il tinte quand on le lâche. Tout est synthétisé. */
const GAMME = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27];
/** Rapports des premiers modes d'une barre de verre, avec leur durée. */
const MODES: [number, number, number][] = [[1, 1, 1.9], [2.76, 0.42, 1.1], [5.4, 0.2, 0.55], [8.93, 0.08, 0.28]];

export class Son {
  private ctx?: AudioContext;
  private sortie?: GainNode;
  private chant?: { a: OscillatorNode; b: OscillatorNode; g: GainNode; base: number };
  actif = false;

  allumer() {
    this.actif = true;
    if (!this.ctx) this.monter();
    void this.ctx!.resume();
    this.sortie!.gain.setTargetAtTime(1, this.ctx!.currentTime, 0.1);
  }

  couper() { this.actif = false; if (this.ctx) this.sortie!.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08); }
  dormir(oui: boolean) { if (this.ctx) void (oui ? this.ctx.suspend() : this.ctx.resume()); }

  private monter() {
    const c = (this.ctx = new AudioContext()), s = (this.sortie = c.createGain()), lim = c.createDynamicsCompressor();
    s.gain.value = 0; lim.threshold.value = -16;
    s.connect(lim).connect(c.destination);
    // Un écho court, comme dans une pièce vide.
    const n = Math.floor(c.sampleRate * 1.4), b = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-5.5 * i) / n); }
    const r = c.createConvolver(), g = c.createGain();
    r.buffer = b; g.gain.value = 0.16;
    s.connect(r).connect(g).connect(lim);
    const a = c.createOscillator(), o = c.createOscillator(), v = c.createGain();
    a.type = 'sine'; o.type = 'sine'; v.gain.value = 0;
    a.connect(v); o.connect(v); v.connect(s);
    a.start(); o.start();
    this.chant = { a, b: o, g: v, base: 220 };
  }

  private note(rang: number) { return 196 * 2 ** (GAMME[((rang % GAMME.length) + GAMME.length) % GAMME.length] / 12); }

  private tinter(f: number, fort: number, pan: number, duree = 1) {
    if (!this.ctx || !this.actif) return;
    const c = this.ctx, t = c.currentTime, p = c.createStereoPanner();
    p.pan.value = pan;
    p.connect(this.sortie!);
    for (const [r, a, d] of MODES) {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = f * r * 2;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fort * a, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + d * duree);
      o.connect(g).connect(p);
      o.start(t); o.stop(t + d * duree + 0.05);
    }
  }

  appui(rang: number, n: number) {
    if (this.chant) this.chant.base = this.note(rang);
    this.tinter(this.note(rang), 0.035, (rang / Math.max(1, n - 1)) * 1.2 - 0.6, 0.25);
  }

  /** Plus la lettre force, plus elle chante haut. */
  tendre(charge: number) {
    if (!this.ctx || !this.actif || !this.chant) return;
    const t = this.ctx.currentTime, f = this.chant.base * 2 * (1 + 0.5 * Math.min(1, charge));
    this.chant.a.frequency.setTargetAtTime(f, t, 0.05); this.chant.b.frequency.setTargetAtTime(f * 1.004 + 1.3, t, 0.05);
    this.chant.g.gain.setTargetAtTime(0.045 * Math.min(1, charge) ** 1.3, t, 0.06);
  }

  lacher(rang: number, n: number, charge: number) {
    if (!this.ctx || !this.chant) return;
    this.chant.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    if (charge > 0.06) this.tinter(this.note(rang), 0.05 + 0.1 * charge, (rang / Math.max(1, n - 1)) * 1.2 - 0.6);
  }
}
