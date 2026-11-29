// TUMBLEWORKS — all sound is synthesised with WebAudio, no audio files.
// Short envelopes keep every effect cheap: a thud is filtered noise, a snap
// is a square blip, a boom is noise plus a falling sine, a chime is two sines.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastThud = 0;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(muted) {
    this.muted = muted;
  }

  _noiseBuffer(seconds) {
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _burst(buffer, filterFreq, gainValue, seconds) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + seconds);
  }

  _tone(freqFrom, freqTo, type, gainValue, seconds) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t + seconds);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds);
  }

  click() {
    this.ensure();
    this._tone(660, 520, 'triangle', 0.12, 0.06);
  }

  thud(strength) {
    // Throttled: a collapsing tower can fire dozens of impacts a second.
    const now = performance.now();
    if (now - this.lastThud < 70) return;
    this.lastThud = now;
    this.ensure();
    const s = Math.min(1, Math.max(0.15, strength));
    this._burst(this._noiseBuffer(0.12), 320 + 500 * s, 0.25 * s, 0.12);
  }

  snap() {
    this.ensure();
    this._tone(190, 70, 'square', 0.16, 0.09);
    this._burst(this._noiseBuffer(0.05), 2400, 0.1, 0.05);
  }

  boom() {
    this.ensure();
    this._burst(this._noiseBuffer(0.7), 420, 0.5, 0.7);
    this._tone(110, 28, 'sine', 0.5, 0.6);
  }

  fuse() {
    this.ensure();
    this._tone(1200, 900, 'sine', 0.06, 0.12);
  }

  chime() {
    this.ensure();
    this._tone(523, 523, 'sine', 0.18, 0.35);
    setTimeout(() => this._tone(784, 784, 'sine', 0.18, 0.4), 110);
    setTimeout(() => this._tone(1047, 1047, 'sine', 0.15, 0.5), 220);
  }
}
