// Procedural Web Audio engine: melancholic solo felt-piano BGM + tactile tabletop SE

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private seGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private paused = false;
  private bgmRunning = false;
  private bgmTimer: number | null = null;
  private stepIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.24;
      this.bgmGain.connect(this.masterGain);

      this.seGain = this.ctx.createGain();
      this.seGain.gain.value = 0.65;
      this.seGain.connect(this.masterGain);

      this.reverbNode = this.createReverb(this.ctx, 2.6, 2.2);
      const reverbWet = this.ctx.createGain();
      reverbWet.gain.value = 0.42;
      this.reverbNode.connect(reverbWet);
      reverbWet.connect(this.bgmGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createReverb(
    ctx: AudioContext,
    duration: number,
    decay: number,
  ): ConvolverNode {
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.72 + white * 0.28; // warm dark room damping
        data[i] = lp * env;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 0.35;
    }
    return buf;
  }

  public unlockAndStartBgm(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.bgmRunning) {
      this.bgmRunning = true;
      this.scheduleNextPianoNote();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.85,
        this.ctx.currentTime,
        0.06,
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(
        paused ? 0.06 : 0.24,
        this.ctx.currentTime,
        0.15,
      );
    }
  }

  // Quiet, melancholic nocturnal solo felt-piano sequence (MIDI note numbers)
  private readonly nocturneEvents: Array<{
    notes: number[];
    durSec: number;
    vel: number;
  }> = [
    // Bar 1: Am9
    { notes: [45, 52], durSec: 0.9, vel: 0.45 },
    { notes: [60], durSec: 0.65, vel: 0.36 },
    { notes: [64], durSec: 0.85, vel: 0.42 },
    { notes: [59], durSec: 1.35, vel: 0.38 },
    // Bar 2: Fmaj7
    { notes: [41, 48], durSec: 0.95, vel: 0.44 },
    { notes: [57], durSec: 0.65, vel: 0.34 },
    { notes: [64], durSec: 0.9, vel: 0.42 },
    { notes: [60], durSec: 1.3, vel: 0.35 },
    // Bar 3: Dm9
    { notes: [38, 50], durSec: 0.9, vel: 0.45 },
    { notes: [57], durSec: 0.6, vel: 0.35 },
    { notes: [60, 64], durSec: 0.85, vel: 0.4 },
    { notes: [65], durSec: 0.75, vel: 0.42 },
    { notes: [64], durSec: 1.15, vel: 0.33 },
    // Bar 4: E7sus4 -> E7
    { notes: [40, 47], durSec: 0.95, vel: 0.43 },
    { notes: [57], durSec: 0.85, vel: 0.36 },
    { notes: [56], durSec: 1.45, vel: 0.34 },
    // Bar 5: Am(add9) sparse high reply
    { notes: [45, 52], durSec: 0.85, vel: 0.42 },
    { notes: [72], durSec: 0.75, vel: 0.38 },
    { notes: [71], durSec: 0.8, vel: 0.36 },
    { notes: [69], durSec: 1.4, vel: 0.35 },
    // Bar 6: Cmaj7/G -> E7/G#
    { notes: [43, 55], durSec: 0.95, vel: 0.4 },
    { notes: [64], durSec: 0.9, vel: 0.35 },
    { notes: [44, 56], durSec: 0.9, vel: 0.38 },
    { notes: [62], durSec: 1.45, vel: 0.32 },
  ];

  private scheduleNextPianoNote = (): void => {
    if (!this.bgmRunning) return;
    const ev = this.nocturneEvents[this.stepIndex % this.nocturneEvents.length];
    this.stepIndex++;

    if (!this.paused && !this.muted && this.ctx && this.bgmGain) {
      const now = this.ctx.currentTime;
      ev.notes.forEach((midi, idx) => {
        const jitter = idx * 0.028 + (Math.random() * 0.02 - 0.01);
        this.playFeltPianoNote(
          midi,
          now + Math.max(0, jitter),
          ev.durSec + 1.2,
          ev.vel * (0.9 + Math.random() * 0.16),
          this.bgmGain!,
        );
      });
    }

    const rubatoMs = ev.durSec * 1000 * (0.96 + Math.random() * 0.08);
    this.bgmTimer = window.setTimeout(this.scheduleNextPianoNote, rubatoMs);
  };

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private playFeltPianoNote(
    midi: number,
    startTime: number,
    duration: number,
    velocity: number,
    dest: AudioNode,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const freq = this.midiToFreq(midi);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.18, startTime);
    osc2Gain.gain.exponentialRampToValueAtTime(0.02, startTime + 0.4);

    // Warm felt hammer lowpass filter
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2600, freq * 4.5), startTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(260, freq * 1.4),
      startTime + 0.9,
    );

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(velocity, startTime + 0.018);
    env.gain.exponentialRampToValueAtTime(velocity * 0.42, startTime + 0.38);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(env);
    env.connect(dest);
    if (this.reverbNode && dest === this.bgmGain) {
      env.connect(this.reverbNode);
    }

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
  }

  public playCardSlide(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 + Math.random() * 350, now);
    bp.Q.value = 1.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.seGain);
    src.start(now, Math.random() * 0.4, 0.14);
  }

  public playCardFlip(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2200, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    src.connect(hp);
    hp.connect(g);
    g.connect(this.seGain);
    src.start(now, 0.1, 0.1);
  }

  public playChipClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || this.muted) return;
    const now = ctx.currentTime;
    const pitchJitter = 0.94 + Math.random() * 0.12;
    const partials = [2150, 3580, 5240];

    partials.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * pitchJitter, now);

      const g = ctx.createGain();
      const peak = 0.12 / (i + 1);
      g.gain.setValueAtTime(peak, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

      osc.connect(g);
      g.connect(this.seGain!);
      osc.start(now);
      osc.stop(now + 0.05);
    });
  }

  public playFlashlightClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || this.muted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(g);
    g.connect(this.seGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playStickerApply(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || this.muted) return;
    const now = ctx.currentTime;
    this.playCardFlip();
    this.playFeltPianoNote(69, now + 0.03, 0.9, 0.22, this.seGain);
  }

  public playTicketPlace(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || this.muted) return;
    this.playCardSlide();
  }

  public playWhiteCardFlash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || this.muted) return;
    const now = ctx.currentTime;
    [72, 79, 84].forEach((m, idx) => {
      this.playFeltPianoNote(m, now + idx * 0.07, 1.5, 0.18, this.seGain!);
    });
  }

  public playAbyssReset(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || this.muted) return;
    const now = ctx.currentTime;
    [33, 45, 57, 64].forEach((m, idx) => {
      this.playFeltPianoNote(m, now + idx * 0.08, 2.2, 0.28, this.seGain!);
    });
  }

  public playWin(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || this.muted) return;
    const now = ctx.currentTime;
    [57, 60, 64, 67, 71].forEach((m, idx) => {
      this.playFeltPianoNote(m, now + idx * 0.075, 1.6, 0.22, this.seGain!);
    });
  }

  public playLose(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || this.muted) return;
    const now = ctx.currentTime;
    [38, 45, 50, 53].forEach((m, idx) => {
      this.playFeltPianoNote(m, now + idx * 0.04, 1.9, 0.24, this.seGain!);
    });
  }

  public playAchievement(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || this.muted) return;
    const now = ctx.currentTime;
    this.playFeltPianoNote(76, now, 1.0, 0.18, this.seGain);
    this.playFeltPianoNote(83, now + 0.11, 1.4, 0.2, this.seGain);
  }

  public playShuffle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || !this.noiseBuffer || this.muted) return;
    const now = ctx.currentTime;
    // Rapid riffle flutter of 8 crisp card snaps
    for (let i = 0; i < 8; i++) {
      const t = now + 0.08 + i * 0.042;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600 + (i % 3) * 320, t);
      bp.Q.value = 1.8;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.038);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.seGain);
      src.start(t, (i * 0.07) % 0.6, 0.05);
    }
    // Soft square-up tap at the end
    window.setTimeout(() => this.playCardSlide(), 460);
  }

  public playSoulExchange(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.seGain || this.muted) return;
    const now = ctx.currentTime;
    [45, 52, 60, 67].forEach((m, idx) => {
      this.playFeltPianoNote(m, now + idx * 0.08, 1.7, 0.23, this.seGain!);
    });
    window.setTimeout(() => this.playChipClick(), 180);
    window.setTimeout(() => this.playChipClick(), 260);
    window.setTimeout(() => this.playChipClick(), 340);
  }

  public dispose(): void {
    this.bgmRunning = false;
    if (this.bgmTimer !== null) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const soundEngine = new SoundEngine();
