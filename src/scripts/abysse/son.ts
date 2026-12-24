/** Tout le son est fabriqué ici, sans fichier : l'eau, une nappe qui descend avec la profondeur, les bulles, la révélation. */

/** Un mode grave et ouvert ; chaque merveille a sa note, de plus en plus basse. */
const NOTES = [146.83, 130.81, 123.47, 110, 98, 110, 87.31, 82.41, 73.42, 65.41, 61.74, 55, 49];
const ACCORD = [1, 1.5, 2, 2.25, 3];

export class Son {
  private c?: AudioContext;
  private sortie!: GainNode;
  private salle!: ConvolverNode;
  private eau!: { f: BiquadFilterNode; g: GainNode };
  private nage!: { f: BiquadFilterNode; g: GainNode };
  private nappe: { o: OscillatorNode; g: GainNode; k: number }[] = [];
  private filtre!: BiquadFilterNode;
  private bulle = 3;
  private chant = 26;
  private note = 0;
  private air!: { f: BiquadFilterNode; g: GainNode };
  private dehors = 0;
  private oiseau = 1;
  private goutte = 2;
  actif = false;

  /** À appeler depuis un geste de la personne. */
  allumer() {
    if (!this.c) this.monter();
    this.actif = true;
    void this.c!.resume();
    this.sortie.gain.cancelScheduledValues(this.c!.currentTime);
    this.sortie.gain.setTargetAtTime(0.8, this.c!.currentTime, 0.7);
  }

  couper() {
    this.actif = false;
    if (!this.c) return;
    this.sortie.gain.cancelScheduledValues(this.c.currentTime);
    this.sortie.gain.setTargetAtTime(0, this.c.currentTime, 0.18);
    setTimeout(() => { if (!this.actif) void this.c?.suspend(); }, 1200);
  }

  private bruit(s: number): AudioBuffer {
    const c = this.c!, b = c.createBuffer(1, c.sampleRate * s, c.sampleRate), d = b.getChannelData(0);
    let v = 0;
    for (let i = 0; i < d.length; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3.4; }
    // Raccord sans clic.
    const n = c.sampleRate * 0.5;
    for (let i = 0; i < n; i++) { const k = i / n; d[i] = d[i] * k + d[d.length - n + i] * (1 - k); }
    return b;
  }

  private monter() {
    const c = (this.c = new AudioContext());
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    this.sortie = c.createGain();
    this.sortie.gain.value = 0;
    this.sortie.connect(comp).connect(c.destination);
    // Réverbération : un long nuage, plus sourd à mesure qu'il s'éteint.
    const L = c.sampleRate * 5, ir = c.createBuffer(2, L, c.sampleRate);
    for (let k = 0; k < 2; k++) {
      const d = ir.getChannelData(k);
      let v = 0;
      for (let i = 0; i < L; i++) { const t = i / L; const a = 0.5 * (1 - t) ** 1.6 + 0.02; v += a * (Math.random() * 2 - 1 - v); d[i] = v * (1 - t) ** 2.6; }
    }
    this.salle = c.createConvolver();
    this.salle.buffer = ir;
    const rs = c.createGain();
    rs.gain.value = 2.1;
    this.salle.connect(rs).connect(this.sortie);

    const source = (freq: number, type: BiquadFilterType, q: number, gain: number) => {
      const s = c.createBufferSource();
      s.buffer = this.bruit(7);
      s.loop = true;
      const f = c.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain();
      g.gain.value = gain;
      const h = c.createBiquadFilter();
      h.type = 'highpass'; h.frequency.value = 70; h.Q.value = 0.3;
      s.connect(h).connect(f).connect(g).connect(this.sortie);
      s.start(0, Math.random() * 5);
      return { f, g };
    };
    this.eau = source(320, 'lowpass', 0.4, 0.17);
    this.nage = source(520, 'bandpass', 0.7, 0);
    this.air = source(1500, 'bandpass', 0.35, 0);

    this.filtre = c.createBiquadFilter();
    this.filtre.type = 'lowpass';
    this.filtre.frequency.value = 520;
    const gn = c.createGain();
    gn.gain.value = 0.5;
    this.filtre.connect(gn);
    gn.connect(this.sortie);
    gn.connect(this.salle);
    ACCORD.forEach((k, i) => [-1, 1].forEach((s) => {
      const o = c.createOscillator();
      o.type = i < 2 ? 'triangle' : 'sine';
      o.frequency.value = NOTES[0] * k;
      o.detune.value = s * (4 + i * 1.5);
      const g = c.createGain();
      g.gain.value = 0.05 / (1 + i * 0.7);
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 0.04 + Math.random() * 0.07;
      lg.gain.value = g.gain.value * 0.8;
      lfo.connect(lg).connect(g.gain);
      const pan = c.createStereoPanner();
      pan.pan.value = s * 0.5;
      o.connect(g).connect(pan).connect(this.filtre);
      o.start();
      lfo.start();
      this.nappe.push({ o, g, k });
    }));
  }

  private sinus(f0: number, f1: number, dur: number, vol: number, pan: number, quand: number, sec = 0.25) {
    const c = this.c!, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
    o.frequency.setValueAtTime(f0, quand);
    o.frequency.exponentialRampToValueAtTime(f1, quand + dur);
    g.gain.setValueAtTime(0, quand);
    g.gain.linearRampToValueAtTime(vol, quand + Math.min(0.012, dur * 0.2));
    // Une cloche s'éteint lentement ; une bulle claque.
    g.gain.setTargetAtTime(0, quand + 0.02, dur * 0.24);
    p.pan.value = pan;
    o.connect(g).connect(p);
    p.connect(this.salle);
    const s = c.createGain();
    s.gain.value = sec;
    p.connect(s).connect(this.sortie);
    o.start(quand);
    o.stop(quand + dur * 1.5 + 0.05);
  }

  bulles(n = 7, vol = 0.05) {
    if (!this.actif || !this.c) return;
    const t = this.c.currentTime, pan = Math.random() * 1.4 - 0.7;
    let q = t;
    for (let i = 0; i < n; i++) {
      const f = 260 + Math.random() ** 2 * 1300;
      this.sinus(f, f * (1.5 + Math.random()), 0.05 + Math.random() * 0.11, vol * (0.4 + Math.random()), pan + Math.random() * 0.3 - 0.15, q);
      q += 0.02 + Math.random() ** 2 * 0.22;
    }
  }

  /** L'affiche se recompose : un gong lointain, sur la note du lieu. */
  reveler(rang: number) {
    if (!this.actif || !this.c) return;
    const t = this.c.currentTime, f = NOTES[rang % NOTES.length] * 2;
    [[1, 0.16, 9], [1.5, 0.1, 8], [2, 0.11, 7], [2.76, 0.04, 4], [3, 0.075, 6], [4.02, 0.045, 4], [5.4, 0.016, 2.2]].forEach(([k, v, d], i) => this.sinus(f * k, f * k * 0.9995, d, v, (i % 3 - 1) * 0.3, t + i * 0.035, 0.35));
    this.bulles(11, 0.06);
  }

  /** Un appel d'oiseau : quelques notes sifflées, propres à chacun. */
  private siffler() {
    const t = this.c!.currentTime + 0.05, pan = Math.random() * 1.6 - 0.8, g = Math.random(), v = 0.010 + 0.016 * Math.random();
    let q = t;
    if (g < 0.4) for (let i = 0, n = 2 + Math.floor(Math.random() * 3), f = 2100 + Math.random() * 1500; i < n; i++) { this.sinus(f, f * (i % 2 ? 0.78 : 1.24), 0.11, v, pan, q, 0.5); q += 0.13 + Math.random() * 0.05; }
    else if (g < 0.7) for (let i = 0, f = 3400 + Math.random() * 1300; i < 9; i++) { this.sinus(f * (1 - i * 0.012), f * 0.93, 0.035, v * 0.7, pan, q, 0.5); q += 0.055; }
    else { const f = 1500 + Math.random() * 700; this.sinus(f, f * 1.42, 0.3, v, pan, q, 0.45); this.sinus(f * 1.5, f * 1.12, 0.42, v * 0.9, pan, q + 0.36, 0.45); }
  }

  /** Une goutte tombe de la voûte. */
  private perler() {
    const f = 700 + Math.random() * 900;
    this.sinus(f, f * 1.9, 0.07, 0.02 + 0.02 * Math.random(), Math.random() * 1.6 - 0.8, this.c!.currentTime + 0.02, 0.1);
  }

  /** Une baleine, très loin. */
  private baleine() {
    const c = this.c!, t = c.currentTime + 0.1, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth';
    f.type = 'bandpass'; f.frequency.value = 340; f.Q.value = 1.6;
    const b = 95 + Math.random() * 55;
    o.frequency.setValueAtTime(b, t);
    o.frequency.linearRampToValueAtTime(b * 1.9, t + 1.3);
    o.frequency.linearRampToValueAtTime(b * 1.55, t + 2.1);
    o.frequency.exponentialRampToValueAtTime(b * 0.72, t + 4.2);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.7);
    g.gain.linearRampToValueAtTime(0.03, t + 2.4);
    g.gain.linearRampToValueAtTime(0, t + 4.3);
    o.connect(f).connect(g).connect(this.salle);
    o.start(t);
    o.stop(t + 4.5);
  }

  /** À chaque image. `y` : profondeur (négative). */
  suivre(dt: number, y: number, allure: number, rang: number, aligne: number) {
    if (!this.actif || !this.c) return;
    const t = this.c.currentTime, fond = Math.min(1, Math.max(0, -y / 46));
    this.eau.f.frequency.setTargetAtTime(620 - 430 * fond, t, 0.8);
    // La tête hors de l'eau : le grondement s'éteint, la grotte s'ouvre.
    const dehors = y > 0 ? 1 : 0;
    if (dehors !== this.dehors) {
      this.dehors = dehors;
      this.eau.g.gain.setTargetAtTime(dehors ? 0.035 : 0.17, t, dehors ? 0.12 : 0.05);
      this.air.g.gain.setTargetAtTime(dehors ? 0.05 : 0, t, 0.25);
      this.bulles(dehors ? 5 : 14, 0.06);
    }
    if (dehors) {
      if ((this.oiseau -= dt) < 0) { this.oiseau = 0.5 + Math.random() * 2.2; this.siffler(); }
      if ((this.goutte -= dt) < 0) { this.goutte = 0.8 + Math.random() * 3; this.perler(); }
      this.bulle = Math.max(this.bulle, 1);
      this.chant = Math.max(this.chant, 4);
    }
    this.filtre.frequency.setTargetAtTime(760 - 420 * fond + 900 * aligne, t, 0.9);
    this.nage.g.gain.setTargetAtTime(Math.min(0.3, allure * 0.016), t, 0.25);
    this.nage.f.frequency.setTargetAtTime(300 + allure * 34, t, 0.3);
    if (rang !== this.note) {
      this.note = rang;
      this.nappe.forEach((n) => n.o.frequency.setTargetAtTime(NOTES[rang % NOTES.length] * n.k, t, 2.4));
    }
    if ((this.bulle -= dt * (1 + allure * 0.12)) < 0) { this.bulle = 3 + Math.random() * 9; this.bulles(3 + Math.floor(Math.random() * 8), 0.07); }
    if ((this.chant -= dt) < 0) { this.chant = 38 + Math.random() * 50; this.baleine(); }
  }

  detruire() { void this.c?.close(); }
}
