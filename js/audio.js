// Procedural Web Audio Pentatonic String & Cosmic Harp Synthesizer
// Zero external audio assets — instant loading and musical harmony on every bounce.

const PENTATONIC_SCALE = [
  196.00, // G3
  220.00, // A3
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.00, // G4
  440.00, // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.00, // A5
  1046.50, // C6
  1174.66, // D6
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.delayNode = null;
    this.delayFeedback = null;
    this.muted = false;
    this.lastPluckAt = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;

      // Soft cosmic echo bus
      this.delayNode = this.ctx.createDelay(0.6);
      this.delayNode.delayTime.value = 0.24;

      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.28;

      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2400;

      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.26;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayFilter.connect(wetGain);
      wetGain.connect(this.master);

      this.master.connect(this.ctx.destination);
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.02);
    }
  }

  _panNode(panX = 0.5) {
    if (!this.ctx || typeof this.ctx.createStereoPanner !== 'function') {
      return this.master;
    }
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.75, Math.min(0.75, (panX - 0.5) * 1.4));
    panner.connect(this.master);
    if (this.delayNode) {
      panner.connect(this.delayNode);
    }
    return panner;
  }

  // Shorter string => higher index in pentatonic scale
  freqForLengthRatio(lengthRatio) {
    const clamped = Math.max(0, Math.min(1, lengthRatio));
    const idx = Math.round((1 - clamped) * (PENTATONIC_SCALE.length - 1));
    return PENTATONIC_SCALE[idx];
  }

  playStringPluck(lengthRatio, speedNorm = 0.6, panX = 0.5, combo = 0) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    if (now - this.lastPluckAt < 0.025) return;
    this.lastPluckAt = now;

    const baseFreq = this.freqForLengthRatio(lengthRatio);
    const out = this._panNode(panX);
    const amp = 0.14 + Math.min(0.18, speedNorm * 0.16);

    // Warm plucked fundamental (triangle)
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(baseFreq, now);

    // Crystalline overtone (sine one octave up)
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(baseFreq * 2, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(6000, baseFreq * 6.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(360, baseFreq * 1.4), now + 0.55);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(amp, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

    const env2 = this.ctx.createGain();
    env2.gain.setValueAtTime(0.0001, now);
    env2.gain.linearRampToValueAtTime(amp * 0.35, now + 0.005);
    env2.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc1.connect(filter);
    osc2.connect(env2);
    env2.connect(filter);
    filter.connect(env);
    env.connect(out);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.75);
    osc2.stop(now + 0.32);

    // Combo fifth shimmer
    if (combo >= 3) {
      const shimmer = this.ctx.createOscillator();
      const shimmerGain = this.ctx.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(baseFreq * 1.498, now + 0.015);
      shimmerGain.gain.setValueAtTime(0.0001, now + 0.015);
      shimmerGain.gain.linearRampToValueAtTime(amp * 0.24, now + 0.03);
      shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(out);
      shimmer.start(now + 0.015);
      shimmer.stop(now + 0.48);
    }
  }

  playStringDraw(lengthRatio, panX = 0.5) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const freq = this.freqForLengthRatio(lengthRatio);
    const out = this._panNode(panX);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.94, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.08);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playGoalHit(progressRatio, panX = 0.5, combo = 0) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const out = this._panNode(panX);
    const scaleIdx = Math.min(
      PENTATONIC_SCALE.length - 1,
      4 + Math.floor(progressRatio * 7) + Math.min(2, Math.floor(combo / 4))
    );
    const freq = PENTATONIC_SCALE[scaleIdx];

    [1, 1.5, 2].forEach((mult, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq * mult, now + idx * 0.025);

      const peak = idx === 0 ? 0.18 : idx === 1 ? 0.08 : 0.05;
      gain.gain.setValueAtTime(0.0001, now + idx * 0.025);
      gain.gain.linearRampToValueAtTime(peak, now + idx * 0.025 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.025 + 0.6);

      osc.connect(gain);
      gain.connect(out);
      osc.start(now + idx * 0.025);
      osc.stop(now + idx * 0.025 + 0.65);
    });
  }

  playMirrorBounce(panX = 0.5) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this._panNode(panX);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now);
    osc.frequency.exponentialRampToValueAtTime(1318.5, now + 0.08);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playPrismPass(panX = 0.5) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const out = this._panNode(panX);
    [659.25, 880, 1174.66].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.03);
      gain.gain.setValueAtTime(0.0001, now + i * 0.03);
      gain.gain.linearRampToValueAtTime(0.07, now + i * 0.03 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.03 + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.03);
      osc.stop(now + i * 0.03 + 0.25);
    });
  }

  playPortalWarp(panX = 0.5) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const out = this._panNode(panX);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playHazardHit(panX = 0.5) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const out = this._panNode(panX);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playLevelClear() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.00, 493.88, 587.33, 783.99]; // Cmaj9 arpeggio
    notes.forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.15, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
      osc.connect(gain);
      gain.connect(this.master);
      if (this.delayNode) gain.connect(this.delayNode);
      osc.start(t);
      osc.stop(t + 1.0);
    });
  }

  playFeverStart() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [392, 523.25, 659.25, 783.99].forEach((freq, i) => {
      const t = now + i * 0.05;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.72);
    });
  }
}
