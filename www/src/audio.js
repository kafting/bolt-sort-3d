export class SoundEngine {
  constructor(initialMuted = false) {
    this.ctx = null;
    this.muted = Boolean(initialMuted);
    this.tempPaused = false;
  }

  unlock() {
    if (this.muted || this.tempPaused) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  setAdPaused(paused) {
    this.tempPaused = Boolean(paused);
  }

  _tone({
    freq = 440,
    endFreq = null,
    duration = 0.12,
    type = 'sine',
    gain = 0.15,
    delay = 0,
  }) {
    if (this.muted || this.tempPaused) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(28, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noiseBurst(duration = 0.3, gain = 0.2, cutoff = 1100, delay = 0) {
    if (this.muted || this.tempPaused) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + duration);

    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(amp);
    amp.connect(this.ctx.destination);
    source.start(now);
  }

  playLift() {
    this._tone({ freq: 360, endFreq: 640, duration: 0.11, type: 'triangle', gain: 0.16 });
    this._tone({ freq: 920, endFreq: 1180, duration: 0.06, type: 'sine', gain: 0.06, delay: 0.02 });
  }

  playScrewDown(combo = 1) {
    const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5];
    const idx = Math.min(Math.max(0, combo - 1), scale.length - 1);
    const freq = scale[idx];
    this._tone({ freq, endFreq: freq * 0.88, duration: 0.12, type: 'triangle', gain: 0.17 });
    this._tone({ freq: freq * 2, endFreq: freq * 1.9, duration: 0.05, type: 'sine', gain: 0.07, delay: 0.015 });
    this._noiseBurst(0.045, 0.06, 2200, 0.01);
  }

  playBoltComplete() {
    this._tone({ freq: 523.25, endFreq: 530, duration: 0.22, type: 'triangle', gain: 0.18, delay: 0 });
    this._tone({ freq: 659.25, endFreq: 668, duration: 0.24, type: 'triangle', gain: 0.18, delay: 0.06 });
    this._tone({ freq: 1046.5, endFreq: 1060, duration: 0.36, type: 'sine', gain: 0.16, delay: 0.12 });
    this._noiseBurst(0.06, 0.12, 2600, 0.04);
  }

  playReveal() {
    this._tone({ freq: 660, endFreq: 740, duration: 0.1, type: 'sine', gain: 0.12, delay: 0 });
    this._tone({ freq: 990, endFreq: 1080, duration: 0.12, type: 'triangle', gain: 0.11, delay: 0.05 });
    this._tone({ freq: 1320, endFreq: 1560, duration: 0.2, type: 'sine', gain: 0.1, delay: 0.1 });
  }

  playMagnet() {
    // Rising electromagnetic vortex hum
    this._tone({ freq: 180, endFreq: 740, duration: 0.5, type: 'sawtooth', gain: 0.14 });
    this._tone({ freq: 270, endFreq: 980, duration: 0.48, type: 'triangle', gain: 0.12, delay: 0.04 });
    // Punchy bass slam + lock burst
    this._tone({ freq: 150, endFreq: 36, duration: 0.48, type: 'sine', gain: 0.3, delay: 0.46 });
    this._noiseBurst(0.42, 0.24, 1500, 0.44);
  }

  playUndo() {
    this._tone({ freq: 520, endFreq: 340, duration: 0.14, type: 'triangle', gain: 0.13 });
  }

  playBlocked() {
    this._tone({ freq: 170, endFreq: 95, duration: 0.13, type: 'sawtooth', gain: 0.11 });
    this._tone({ freq: 120, endFreq: 78, duration: 0.15, type: 'square', gain: 0.055, delay: 0.04 });
  }

  playHint() {
    this._tone({ freq: 659.25, endFreq: 783.99, duration: 0.1, type: 'sine', gain: 0.12 });
    this._tone({ freq: 987.77, endFreq: 1174.66, duration: 0.18, type: 'triangle', gain: 0.1, delay: 0.08 });
  }

  playPurchase() {
    const notes = [587.33, 783.99, 1046.5, 1318.51];
    notes.forEach((n, i) => {
      this._tone({ freq: n, endFreq: n * 1.03, duration: 0.22, type: 'triangle', gain: 0.15, delay: i * 0.06 });
    });
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone({
        freq: n,
        endFreq: n * 1.02,
        duration: i === notes.length - 1 ? 0.42 : 0.16,
        type: 'triangle',
        gain: 0.16,
        delay: i * 0.085,
      });
    });
  }

  playFail() {
    this._tone({ freq: 300, endFreq: 150, duration: 0.24, type: 'triangle', gain: 0.16 });
    this._tone({ freq: 220, endFreq: 110, duration: 0.32, type: 'sawtooth', gain: 0.1, delay: 0.14 });
  }

  playClick() {
    this._tone({ freq: 620, endFreq: 480, duration: 0.055, type: 'sine', gain: 0.08 });
  }
}
