class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  play(type) {
    if (type === 'step') {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(56, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(140, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
      return;
    }

    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'build') {
      this.tone(ctx, 'triangle', 220, 350, 0.12, 0.13, now);
    } else if (type === 'harvest') {
      this.tone(ctx, 'sine', 380, 540, 0.09, 0.11, now);
    } else if (type === 'click') {
      this.tone(ctx, 'sine', 520, 460, 0.05, 0.06, now);
    } else if (type === 'horn') {
      this.tone(ctx, 'sawtooth', 105, 92, 0.75, 0.11, now);
      this.tone(ctx, 'triangle', 158, 140, 0.75, 0.09, now);
    } else if (type === 'pet') {
      this.tone(ctx, 'sine', 160, 210, 0.25, 0.11, now);
      this.tone(ctx, 'sine', 210, 260, 0.3, 0.09, now + 0.18);
    } else if (type === 'research') {
      this.tone(ctx, 'triangle', 392, 523, 0.18, 0.1, now);
      this.tone(ctx, 'triangle', 523, 659, 0.25, 0.1, now + 0.15);
    } else if (type === 'upgrade') {
      this.tone(ctx, 'triangle', 330, 330, 0.13, 0.09, now);
      this.tone(ctx, 'triangle', 440, 440, 0.15, 0.09, now + 0.09);
      this.tone(ctx, 'sine', 554, 587, 0.24, 0.1, now + 0.19);
    } else if (type === 'alert') {
      this.tone(ctx, 'sine', 620, 490, 0.16, 0.07, now);
      this.tone(ctx, 'triangle', 520, 480, 0.12, 0.05, now + 0.12);
    }
  }

  tone(ctx, wave, f0, f1, dur, vol, start) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(f0, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(36, f1), start + dur);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }
}

export const sfx = new SoundEngine();
