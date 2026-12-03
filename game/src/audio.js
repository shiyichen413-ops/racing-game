// Duskline Grand Prix — procedural sound.
// Everything is synthesised with WebAudio: a two-oscillator engine note that
// follows speed, short beeps for the countdown, a skid hiss when the car is
// sliding on a curve, and a little rising figure at the finish. No audio
// files are loaded, so the game stays fully offline.

export class EngineSound {
  constructor() {
    this.ctx = null;
    this.osc = null;
    this.osc2 = null;
    this.gain = null;
    this.skidGain = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.gain = this.ctx.createGain();
    this.gain.gain.value = 0.0;
    this.gain.connect(this.ctx.destination);
    this.osc = this.ctx.createOscillator();
    this.osc.type = 'sawtooth';
    this.osc2 = this.ctx.createOscillator();
    this.osc2.type = 'square';
    const og = this.ctx.createGain();
    og.gain.value = 0.5;
    this.osc.connect(og);
    this.osc2.connect(og);
    og.connect(this.gain);
    this.osc.start();
    this.osc2.start();
    // Skid: looped noise through a band-pass, silent unless sliding.
    const len = this.ctx.sampleRate * 0.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0;
    noise.connect(bp);
    bp.connect(this.skidGain);
    this.skidGain.connect(this.ctx.destination);
    noise.start();
  }

  // speedRatio 0..1 drives pitch; sliding 0..1 drives the skid hiss.
  update(speedRatio, sliding, running) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 55 + speedRatio * 165;
    this.osc.frequency.setTargetAtTime(f, t, 0.05);
    this.osc2.frequency.setTargetAtTime(f * 1.5 + 2, t, 0.05);
    this.gain.gain.setTargetAtTime(running ? 0.05 + speedRatio * 0.05 : 0.0, t, 0.09);
    this.skidGain.gain.setTargetAtTime(sliding * 0.06, t, 0.05);
  }

  beep(freq = 440, dur = 0.14, when = 0, vol = 0.12) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  countdownBeep(final) {
    this.beep(final ? 880 : 440, final ? 0.34 : 0.14);
  }

  finishJingle() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => this.beep(f, 0.22, i * 0.13, 0.11));
  }
}
