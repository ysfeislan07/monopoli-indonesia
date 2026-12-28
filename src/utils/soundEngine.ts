const MUTE_STORAGE_KEY = 'monopoli-indonesia-sfx-muted';
const VOLUME_STORAGE_KEY = 'monopoli-indonesia-sfx-volume';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;
  private volume: number;
  private masterGain: GainNode | null = null;
  private bgmEnabled = false;
  private bgmVolume = 35;
  private bgmGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    let savedMuted = false;
    let savedVolume = 80;
    try {
      savedMuted = window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
      const rawVol = window.localStorage.getItem(VOLUME_STORAGE_KEY);
      if (rawVol !== null) {
        const parsed = Number(rawVol);
        if (Number.isFinite(parsed)) {
          savedVolume = Math.max(0, Math.min(100, Math.round(parsed)));
        }
      }
    } catch {
      savedMuted = false;
      savedVolume = 80;
    }
    this.muted = savedMuted;
    this.volume = savedVolume;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(next: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(next)));
    this.volume = clamped;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(clamped / 100, this.ctx.currentTime);
    }
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  }

  public toggleMuted(): boolean {
    const next = !this.muted;
    this.setMuted(next);
    if (!next) {
      this.ensureContext();
      this.playTick();
    }
    return next;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.bgmEnabled && this.bgmVolume > 0) {
      this.startBgmLoop();
    }
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (enabled && this.bgmVolume > 0) {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        this.startBgmLoop();
      }
    } else {
      this.stopBgmLoop();
    }
  }

  public setBgmVolume(next: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(next)));
    this.bgmVolume = clamped;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setValueAtTime(
        (clamped / 100) * 0.14,
        this.ctx.currentTime
      );
    }
    if (clamped <= 0) {
      this.stopBgmLoop();
    } else if (this.bgmEnabled && this.ctx) {
      this.startBgmLoop();
    }
  }

  private getBgmOutput(ctx: AudioContext): AudioNode {
    if (!this.bgmGain || this.bgmGain.context !== ctx) {
      this.bgmGain = ctx.createGain();
      this.bgmGain.gain.setValueAtTime(
        (this.bgmVolume / 100) * 0.14,
        ctx.currentTime
      );
      this.bgmGain.connect(ctx.destination);
    }
    return this.bgmGain;
  }

  private playBgmNote(): void {
    if (!this.bgmEnabled || this.bgmVolume <= 0 || !this.ctx) return;
    if (this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const out = this.getBgmOutput(ctx);
    // Gentle Nusantara pentatonic lounge arpeggio (C4, D4, E4, G4, A4, C5, E5, G4)
    const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 329.63, 392.0];
    const freq = notes[this.bgmStep % notes.length];
    this.bgmStep += 1;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.65);
  }

  private startBgmLoop(): void {
    if (typeof window === 'undefined' || this.bgmTimer !== null) return;
    this.playBgmNote();
    this.bgmTimer = window.setInterval(() => {
      this.playBgmNote();
    }, 680);
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOutput(ctx: AudioContext): AudioNode {
    if (!this.masterGain || this.masterGain.context !== ctx) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume / 100, ctx.currentTime);
      this.masterGain.connect(ctx.destination);
    }
    return this.masterGain;
  }

  private canPlay(): boolean {
    return !this.muted && this.volume > 0;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  // 1. Dice roll: staggered light wooden tumble & bounce clacks
  public playDiceRoll(): void {
    if (!this.canPlay()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const output = this.getOutput(ctx);

    const now = ctx.currentTime;
    const hitOffsets = [0, 0.08, 0.17, 0.28, 0.42];
    const freqs = [520, 640, 480, 590, 410];

    hitOffsets.forEach((offset, idx) => {
      const t = now + offset;

      // Woody click tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqs[idx], t);
      osc.frequency.exponentialRampToValueAtTime(160, t + 0.045);

      const amp = idx === hitOffsets.length - 1 ? 0.14 : 0.1;
      gain.gain.setValueAtTime(amp, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

      osc.connect(gain);
      gain.connect(output);
      osc.start(t);
      osc.stop(t + 0.06);

      // Tiny filtered noise burst for table clack
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400 + idx * 120, t);
      filter.Q.setValueAtTime(2.5, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.06, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(output);
      noise.start(t);
      noise.stop(t + 0.04);
    });
  }

  // 2. Pawn step: gentle warm wooden tap per tile hop
  public playPawnStep(): void {
    if (!this.canPlay()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const output = this.getOutput(ctx);

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.055);

    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc.connect(gain);
    gain.connect(output);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  // 3. Cash In: cheerful coin / cha-ching chime
  public playCashIn(): void {
    if (!this.canPlay()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const output = this.getOutput(ctx);

    const now = ctx.currentTime;
    const notes = [987.77, 1318.51]; // B5 -> E6

    notes.forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      osc.connect(gain);
      gain.connect(output);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // 4. Cash Out: gentle soft descending two-note tone
  public playCashOut(): void {
    if (!this.canPlay()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const output = this.getOutput(ctx);

    const now = ctx.currentTime;
    const notes = [349.23, 261.63]; // F4 -> C4

    notes.forEach((freq, i) => {
      const t = now + i * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

      osc.connect(gain);
      gain.connect(output);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  // 5. Card Flip: soft paper whoosh
  public playCardFlip(): void {
    if (!this.canPlay()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const output = this.getOutput(ctx);

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(1900, now + 0.07);
    filter.frequency.exponentialRampToValueAtTime(850, now + 0.16);
    filter.Q.setValueAtTime(1.6, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(output);
    noise.start(now);
    noise.stop(now + 0.18);
  }

  // 6. Jail: heavy iron cell door clank
  public playJail(): void {
    if (!this.canPlay()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const output = this.getOutput(ctx);

    const now = ctx.currentTime;

    // Heavy low thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(110, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    thudGain.gain.setValueAtTime(0.22, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    thud.connect(thudGain);
    thudGain.connect(output);
    thud.start(now);
    thud.stop(now + 0.26);

    // Metallic iron bar ring
    [215, 298, 412].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + 0.02);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750, now + 0.02);
      filter.Q.setValueAtTime(3, now + 0.02);

      gain.gain.setValueAtTime(0.06, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(output);
      osc.start(now + 0.02);
      osc.stop(now + 0.34);
    });
  }

  // 7. Build: short rhythmic hammer/wood construction taps
  public playBuild(): void {
    if (!this.canPlay()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const output = this.getOutput(ctx);

    const now = ctx.currentTime;
    [0, 0.11].forEach((offset, i) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i === 0 ? 260 : 340, t);
      osc.frequency.exponentialRampToValueAtTime(115, t + 0.07);

      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

      osc.connect(gain);
      gain.connect(output);
      osc.start(t);
      osc.stop(t + 0.09);
    });
  }

  // 8. Tick: delicate classic clock tick for <= 3s countdown
  public playTick(): void {
    if (!this.canPlay()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const output = this.getOutput(ctx);

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1150, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.025);

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    osc.connect(gain);
    gain.connect(output);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  // 9. Win: classic short celebratory 4-note fanfare
  public playWin(): void {
    if (!this.canPlay()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const output = this.getOutput(ctx);

    const now = ctx.currentTime;
    const melody = [
      { freq: 523.25, time: 0, dur: 0.16 }, // C5
      { freq: 659.25, time: 0.14, dur: 0.16 }, // E5
      { freq: 783.99, time: 0.28, dur: 0.16 }, // G5
      { freq: 1046.5, time: 0.44, dur: 0.55 }, // C6
    ];

    melody.forEach(({ freq, time, dur }) => {
      const t = now + time;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.15, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(gain);
      gain.connect(output);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  }

  // 10. Dramatic Final 10-Second Match Countdown (timpani thump + rising tension chime)
  public playFinalCountdown(secondsLeft: number): void {
    if (!this.canPlay()) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const output = this.getOutput(ctx);

    const now = ctx.currentTime;
    const urgency = Math.max(0, Math.min(1, (11 - secondsLeft) / 10));

    // Deep timpani / heartbeat sub-thump
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(95 + urgency * 20, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.25);

    thumpGain.gain.setValueAtTime(0.001, now);
    thumpGain.gain.linearRampToValueAtTime(0.18 + urgency * 0.08, now + 0.012);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    thump.connect(thumpGain);
    thumpGain.connect(output);
    thump.start(now);
    thump.stop(now + 0.3);

    // Rising dramatic tension chime
    const baseFreq =
      secondsLeft === 1
        ? 440.0 // A4
        : secondsLeft === 2
          ? 392.0 // G4
          : secondsLeft === 3
            ? 349.23 // F4
            : 293.66; // D4

    const partials = secondsLeft === 1 ? [baseFreq, baseFreq * 2] : [baseFreq, baseFreq * 1.5];
    partials.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const amp = idx === 0 ? 0.12 + urgency * 0.05 : 0.05 + urgency * 0.03;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(gain);
      gain.connect(output);
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }
}

export const soundEngine = new SoundEngine();

export const playDiceRoll = () => soundEngine.playDiceRoll();
export const playPawnStep = () => soundEngine.playPawnStep();
export const playCashIn = () => soundEngine.playCashIn();
export const playCashOut = () => soundEngine.playCashOut();
export const playCardFlip = () => soundEngine.playCardFlip();
export const playJail = () => soundEngine.playJail();
export const playBuild = () => soundEngine.playBuild();
export const playTick = () => soundEngine.playTick();
export const playWin = () => soundEngine.playWin();
export const playFinalCountdown = (secondsLeft: number) =>
  soundEngine.playFinalCountdown(secondsLeft);
