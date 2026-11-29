// Tumbleworks — audio.js: every sound is synthesized with WebAudio, so the
// game ships no audio files and plays with no network request.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastThud = 0;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freq, duration, type, gainValue, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      gain.gain.setValueAtTime(gainValue || 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Audio is decoration; a failure never stops the game.
    }
  }

  thud(power) {
    const now = performance.now();
    if (now - this.lastThud < 70) return;
    this.lastThud = now;
    this.tone(90 + power * 60, 0.12, 'triangle', 0.05 + power * 0.12, 45);
  }

  pop() {
    this.tone(520, 0.09, 'sine', 0.07, 880);
  }

  boom() {
    this.tone(70, 0.5, 'sawtooth', 0.16, 30);
    this.tone(45, 0.7, 'sine', 0.18, 24);
  }

  chime() {
    this.tone(660, 0.15, 'sine', 0.09);
    setTimeout(() => this.tone(880, 0.2, 'sine', 0.09), 90);
    setTimeout(() => this.tone(1320, 0.3, 'sine', 0.08), 180);
  }

  click() {
    this.tone(1200, 0.04, 'square', 0.03);
  }
}
