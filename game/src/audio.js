// Ember Clash — synthesized sound effects.
// One clear job: every sound the game makes, built with the Web Audio API
// at run time. No audio files, no network, nothing to load.
export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
    this.master = null;
  }

  /** Create the audio context on the first user gesture (browsers require it). */
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return;
      this.context = new Ctor();
      this.master = this.context.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.context.destination);
    } catch {
      this.context = null;
    }
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime;
    const len = Math.max(1, Math.floor(this.context.sampleRate * dur));
    const buffer = this.context.createBuffer(1, len, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.context.createBufferSource();
    src.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  jab() { this.noise(0.07, 0.5, 1800); this.tone(180, 0.07, 'square', 0.18, 90); }
  kick() { this.noise(0.12, 0.65, 900); this.tone(120, 0.12, 'square', 0.25, 55); }
  block() { this.tone(1400, 0.06, 'triangle', 0.22, 900); this.noise(0.05, 0.25, 4000); }
  whoosh() { this.noise(0.18, 0.3, 2400); }
  special() { this.tone(320, 0.25, 'sawtooth', 0.2, 980); this.noise(0.25, 0.35, 3200); }
  hit() { this.noise(0.09, 0.6, 1200); this.tone(95, 0.1, 'square', 0.3, 45); }
  ko() {
    this.tone(196, 0.7, 'sine', 0.5, 98);
    this.tone(294, 0.7, 'sine', 0.3, 147);
    this.noise(0.5, 0.4, 600);
  }
  round() { this.tone(523, 0.12, 'square', 0.2); this.tone(784, 0.2, 'square', 0.2); }
  click() { this.tone(880, 0.05, 'triangle', 0.2); }
}
