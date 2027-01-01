/** De petits moteurs, des chocs de plastique, un interrupteur. Tout est synthétisé. */
import type { Troupe } from './robots';

const VOIX = 5;

interface Voix { a: OscillatorNode; b: OscillatorNode; f: BiquadFilterNode; g: GainNode; p: StereoPannerNode }

export class Son {
  private ctx?: AudioContext;
  private sortie?: GainNode;
  private voix: Voix[] = [];
  private souffle?: AudioBuffer;
  private dernier = 0;
  actif = false;

  allumer() {
    this.actif = true;
    if (!this.ctx) this.monter();
    void this.ctx!.resume();
    this.sortie!.gain.setTargetAtTime(1, this.ctx!.currentTime, 0.15);
  }

  couper() {
    this.actif = false;
    if (this.ctx) this.sortie!.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
  }

  /** Onglet caché : plus d'image, donc plus de son. */
  dormir(oui: boolean) { if (this.ctx) void (oui ? this.ctx.suspend() : this.ctx.resume()); }

  private monter() {
    const c = (this.ctx = new AudioContext()), s = (this.sortie = c.createGain());
    s.gain.value = 0;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -14;
    s.connect(lim).connect(c.destination);
    const n = c.sampleRate * 0.5, b = (this.souffle = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < VOIX; i++) {
      const a = c.createOscillator(), o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
      a.type = 'sawtooth'; o.type = 'triangle'; f.type = 'bandpass'; f.Q.value = 1.1; g.gain.value = 0;
      a.connect(f); o.connect(f); f.connect(g).connect(p).connect(s);
      a.start(); o.start();
      this.voix.push({ a, b: o, f, g, p });
    }
  }

  /** Les moteurs qu'on entend : le robot tenu d'abord, puis les plus proches du centre. */
  suivre(t: Troupe, tenu: number, cote: (x: number, y: number) => number) {
    if (!this.ctx || !this.actif) return;
    const c = this.ctx.currentTime;
    const rangs = t.robots.map((r, i) => ({ r, i, d: i === tenu ? -1 : Math.hypot(r.x, r.y) })).sort((a, b) => a.d - b.d).slice(0, VOIX);
    // Une voix par robot, rangée par numéro : elle ne saute pas de l'un à l'autre à chaque image.
    rangs.sort((a, b) => a.i - b.i).forEach(({ r, i }, k) => {
      const v = this.voix[k], vit = (Math.abs(r.roues[0]) + Math.abs(r.roues[1])) / 2, e = Math.abs(r.roues[0] - r.roues[1]);
      const h = (92 + (r.graine % 30)) * (0.55 + vit * 0.62);
      v.a.frequency.setTargetAtTime(h, c, 0.07); v.b.frequency.setTargetAtTime(h * 3.02 + e * 20, c, 0.07);
      v.f.frequency.setTargetAtTime(h * 4, c, 0.07);
      const fort = i === tenu ? 0.075 : tenu >= 0 ? 0.008 : 0.022;
      v.g.gain.setTargetAtTime(fort * Math.min(1, vit * 1.1), c, 0.09);
      v.p.pan.setTargetAtTime(i === tenu ? 0 : cote(r.x, r.y) * 0.7, c, 0.1);
    });
  }

  private coup(f: number, duree: number, fort: number, pan = 0, souffle = 0.5) {
    if (!this.ctx || !this.actif) return;
    const c = this.ctx, t = c.currentTime, g = c.createGain(), p = c.createStereoPanner(), o = c.createOscillator();
    p.pan.value = pan * 0.7;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.72, t + duree);
    g.gain.setValueAtTime(fort, t); g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    o.connect(g).connect(p).connect(this.sortie!);
    o.start(t); o.stop(t + duree);
    const s = c.createBufferSource(), sf = c.createBiquadFilter(), sg = c.createGain();
    s.buffer = this.souffle!; sf.type = 'bandpass'; sf.frequency.value = f * 3.2; sf.Q.value = 0.9;
    sg.gain.setValueAtTime(fort * souffle * 2, t); sg.gain.exponentialRampToValueAtTime(0.0001, t + duree * 0.5);
    s.connect(sf).connect(sg).connect(p);
    s.start(t, Math.random() * 0.3, duree);
  }

  choc(force: number, pan: number) {
    const t = performance.now();
    if (t - this.dernier < 70 || force < 0.6) return;
    this.dernier = t;
    this.coup(250 + Math.random() * 130, 0.09, Math.min(0.1, 0.03 * force), pan, 0.7);
  }

  fiche(leger = false, pan = 0) { this.coup(leger ? 1250 : 880, 0.05, leger ? 0.05 : 0.11, pan, 0.9); if (!leger) setTimeout(() => this.coup(620, 0.07, 0.13, pan, 0.9), 470); }
  prise() { this.coup(340, 0.14, 0.08, 0, 0.35); }
  interrupteur(oui: boolean) { this.coup(oui ? 1500 : 1100, 0.035, 0.16, 0, 1.2); setTimeout(() => this.coup(oui ? 2100 : 800, 0.03, 0.1, 0, 1.2), 45); }
  declic() { this.coup(1700, 0.03, 0.14, 0, 1.4); setTimeout(() => this.coup(900, 0.05, 0.1, 0, 1.4), 90); }

  detruire() { void this.ctx?.close(); this.ctx = undefined; }
}
