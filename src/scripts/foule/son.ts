/** Les pas : chaque talon qui touche le sol dans la simulation fait un petit bruit, placé à gauche ou à droite. */
export class Son {
  private ctx?: AudioContext;
  private sortie?: GainNode;
  private pas: AudioBuffer[] = [];
  private bois?: AudioBuffer;
  private libre = 0;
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
    s.gain.value = 0; lim.threshold.value = -18;
    s.connect(lim).connect(c.destination);
    // Un grand hall : l'écho dure un peu.
    const n = Math.floor(c.sampleRate * 1.8), b = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let m = 0; for (let i = 0; i < n; i++) { m += ((Math.random() * 2 - 1) - m) * 0.35; d[i] = m * Math.exp((-6 * i) / n); } }
    const r = c.createConvolver(), g = c.createGain();
    r.buffer = b; g.gain.value = 0.3;
    s.connect(r).connect(g).connect(lim);
    const choc = (duree: number, grave: number, clair: number) => {
      const l = Math.floor(c.sampleRate * duree), t = c.createBuffer(1, l, c.sampleRate), d = t.getChannelData(0);
      let m = 0;
      for (let i = 0; i < l; i++) { const q = i / c.sampleRate; m += ((Math.random() * 2 - 1) - m) * clair; d[i] = m * Math.exp(-q * 95) + 0.55 * Math.sin(6.2832 * grave * q) * Math.exp(-q * 60); }
      return t;
    };
    for (let k = 0; k < 8; k++) this.pas.push(choc(0.09, 95 + k * 16, 0.22 + 0.05 * k));
    this.bois = choc(0.25, 150, 0.5);
  }

  private jouer(b: AudioBuffer, force: number, cote: number, vitesse: number) {
    const c = this.ctx!, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner();
    s.buffer = b; s.playbackRate.value = vitesse; g.gain.value = force; p.pan.value = Math.max(-0.9, Math.min(0.9, cote));
    s.connect(g).connect(p).connect(this.sortie!);
    s.start();
  }

  /** Un talon se pose. On n'en joue pas plus de quarante par seconde. */
  talon(cote: number, qui: number) {
    if (!this.actif || !this.ctx || this.ctx.currentTime < this.libre) return;
    this.libre = this.ctx.currentTime + 0.025;
    this.jouer(this.pas[qui & 7], 0.1 + 0.08 * Math.random(), cote, 0.85 + 0.3 * Math.random());
  }
  poser(cote: number) { if (this.actif && this.ctx) this.jouer(this.bois!, 0.5, cote, 1); }
}
