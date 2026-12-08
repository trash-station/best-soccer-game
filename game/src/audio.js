// Synthesised sound: no audio files, no network. Everything is WebAudio
// oscillators and filtered noise, created lazily on the first user gesture
// so headless screenshot runs stay silent.
export class Sfx {
  constructor() { this.ctx = null; this.muted = false; this.cheerGain = null; }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch (e) { this.ctx = null; }
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(vol || 0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* sound is decoration */ }
  }

  _noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = filterFreq || 1200; f.Q.value = 0.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.ctx.destination);
      src.start(t);
    } catch (e) { /* sound is decoration */ }
  }

  click() { this._tone(660, 0.06, 'square', 0.06); }
  kick(power) { this._tone(150, 0.09, 'triangle', 0.22, 60); this._noise(0.06, 0.1, 900); }
  pass() { this._tone(420, 0.07, 'triangle', 0.12, 300); }
  bounce() { this._tone(120, 0.05, 'sine', 0.08, 70); }
  whistle(times) {
    const n = times || 1;
    for (let i = 0; i < n; i++) {
      setTimeout(() => this._tone(2350, 0.28, 'square', 0.07), i * 320);
    }
  }
  cheer() { this._noise(1.6, 0.32, 1000); this._tone(523, 0.5, 'sine', 0.05, 784); }
  groan() { this._noise(0.9, 0.16, 500); }
}
