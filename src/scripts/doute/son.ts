/** Dix notes, une par chiffre. Sûr de lui, le réseau tient une note ; quand il hésite, elles se frottent. */
const NOTES = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];

export class Son {
  private ctx?: AudioContext;
  private sortie?: GainNode;
  private voix: GainNode[] = [];
  private gratte?: { g: GainNode; f: BiquadFilterNode };
  actif = false;

  allumer() { this.actif = true; if (!this.ctx) this.monter(); void this.ctx!.resume(); this.sortie!.gain.setTargetAtTime(1, this.ctx!.currentTime, 0.1); }
  couper() { this.actif = false; if (this.ctx) this.sortie!.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08); }
  dormir(oui: boolean) { if (this.ctx) void (oui ? this.ctx.suspend() : this.ctx.resume()); }

  private monter() {
    const c = (this.ctx = new AudioContext()), s = (this.sortie = c.createGain()), lim = c.createDynamicsCompressor();
    s.gain.value = 0; lim.threshold.value = -18; s.connect(lim).connect(c.destination);
    NOTES.forEach((n) => {
      const g = c.createGain(), f = 146.83 * 2 ** (n / 12);
      g.gain.value = 0;
      for (const [k, v, t] of [[1, 0.5, 'triangle'], [2.003, 0.12, 'sine'], [0.5, 0.3, 'sine']] as [number, number, OscillatorType][]) { const o = c.createOscillator(), m = c.createGain(); o.type = t; o.frequency.value = f * k; m.gain.value = v; o.connect(m).connect(g); o.start(); }
      g.connect(s);
      this.voix.push(g);
    });
    // Le feutre sur le papier.
    const n = c.sampleRate, b = c.createBuffer(1, n, n), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const r = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    r.buffer = b; r.loop = true; f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.7; g.gain.value = 0;
    r.connect(f).connect(g).connect(s); r.start();
    this.gratte = { g, f };
  }

  /** q : ce que croit le réseau ; vie : combien ça bouge ; vitesse du stylo en cases par seconde. */
  suivre(q: Float32Array, vie: number, vitesse: number) {
    if (!this.actif || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.voix.forEach((g, i) => g.gain.setTargetAtTime(Math.sqrt(q[i]) * 0.34 * vie * (q[i] > 0.03 ? 1 : 0), t, 0.06));
    this.gratte!.g.gain.setTargetAtTime(Math.min(0.05, vitesse * 0.0016), t, 0.03);
    this.gratte!.f.frequency.setTargetAtTime(1600 + Math.min(2200, vitesse * 40), t, 0.05);
  }
}
