/**
 * Procedural Web Audio holiday soundscape:
 * - Warm celesta / snow-globe music-box arpeggio (traditional winter progression)
 * - Soft LFO-swept winter breeze pad
 * - Crystalline wish chime burst
 * - Algorithmic stereo hall reverb (zero external asset dependencies)
 */

interface MelodyNote {
  freq: number;
  durationSec: number;
  gain: number;
}

// Gentle original snow-globe carol progression in F major / C major warmth
const SNOWGLOBE_MELODY: MelodyNote[] = [
  { freq: 523.25, durationSec: 0.9, gain: 0.14 }, // C5
  { freq: 587.33, durationSec: 0.45, gain: 0.11 }, // D5
  { freq: 523.25, durationSec: 0.75, gain: 0.13 }, // C5
  { freq: 440.0, durationSec: 1.35, gain: 0.15 }, // A4
  { freq: 523.25, durationSec: 0.9, gain: 0.13 }, // C5
  { freq: 587.33, durationSec: 0.45, gain: 0.11 }, // D5
  { freq: 523.25, durationSec: 0.75, gain: 0.13 }, // C5
  { freq: 440.0, durationSec: 1.35, gain: 0.15 }, // A4
  { freq: 783.99, durationSec: 0.95, gain: 0.14 }, // G5
  { freq: 783.99, durationSec: 0.55, gain: 0.11 }, // G5
  { freq: 659.25, durationSec: 1.45, gain: 0.15 }, // E5
  { freq: 698.46, durationSec: 0.95, gain: 0.14 }, // F5
  { freq: 698.46, durationSec: 0.55, gain: 0.11 }, // F5
  { freq: 523.25, durationSec: 1.5, gain: 0.15 }, // C5
  { freq: 587.33, durationSec: 0.85, gain: 0.13 }, // D5
  { freq: 659.25, durationSec: 0.45, gain: 0.12 }, // E5
  { freq: 698.46, durationSec: 0.8, gain: 0.14 }, // F5
  { freq: 587.33, durationSec: 0.75, gain: 0.12 }, // D5
  { freq: 523.25, durationSec: 1.65, gain: 0.15 }, // C5
];

const HARMONY_BASS: number[] = [
  174.61, // F3
  174.61,
  174.61,
  174.61,
  174.61,
  174.61,
  174.61,
  174.61,
  196.0, // G3
  196.0,
  130.81, // C3
  174.61, // F3
  174.61,
  130.81, // C3
  146.83, // D3
  164.81, // E3
  174.61, // F3
  196.0, // G3
  130.81, // C3
];

export class FestiveAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private stepTimer: number | null = null;
  private noteIndex = 0;
  private enabled = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.ratio.value = 4;
      compressor.connect(master);
      master.connect(ctx.destination);

      const dry = ctx.createGain();
      dry.gain.value = 0.68;
      dry.connect(compressor);

      const wet = ctx.createGain();
      wet.gain.value = 0.48;
      const reverb = ctx.createConvolver();
      reverb.buffer = this.createImpulseResponse(ctx, 2.4, 2.8);
      wet.connect(reverb);
      reverb.connect(compressor);

      this.ctx = ctx;
      this.masterGain = master;
      this.dryGain = dry;
      this.wetGain = wet;
      this.reverbNode = reverb;

      this.setupWindBed(ctx, dry, wet);
    }
    return this.ctx;
  }

  private createImpulseResponse(
    ctx: AudioContext,
    durationSec: number,
    decay: number
  ): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i += 1) {
        const t = i / length;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buffer;
  }

  private setupWindBed(ctx: AudioContext, dry: GainNode, wet: GainNode): void {
    const length = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 1.8;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 340;
    filter.Q.value = 1.4;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.045;

    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.09;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 140;
    lfo.connect(lfoDepth);
    lfoDepth.connect(filter.frequency);

    src.connect(filter);
    filter.connect(windGain);
    windGain.connect(dry);
    windGain.connect(wet);

    src.start();
    lfo.start();
    this.windSource = src;
    this.lfoOsc = lfo;
  }

  private playCelestaNote(freq: number, gainAmount: number, duration: number): void {
    if (!this.ctx || !this.dryGain || !this.wetGain) return;
    const now = this.ctx.currentTime;

    const voiceGain = this.ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(gainAmount, now + 0.014);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(1.2, duration * 1.55));

    const fundamental = this.ctx.createOscillator();
    fundamental.type = "triangle";
    fundamental.frequency.setValueAtTime(freq, now);

    const overtone = this.ctx.createOscillator();
    overtone.type = "sine";
    overtone.frequency.setValueAtTime(freq * 2, now);
    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.24, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);

    const bellStrike = this.ctx.createOscillator();
    bellStrike.type = "sine";
    bellStrike.frequency.setValueAtTime(freq * 4, now);
    const strikeGain = this.ctx.createGain();
    strikeGain.gain.setValueAtTime(0.06, now);
    strikeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    fundamental.connect(voiceGain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(voiceGain);
    bellStrike.connect(strikeGain);
    strikeGain.connect(voiceGain);

    voiceGain.connect(this.dryGain);
    voiceGain.connect(this.wetGain);

    const stopTime = now + Math.max(1.3, duration * 1.6);
    fundamental.start(now);
    overtone.start(now);
    bellStrike.start(now);
    fundamental.stop(stopTime);
    overtone.stop(stopTime);
    bellStrike.stop(now + 0.12);
  }

  private playWarmPad(freq: number, duration: number): void {
    if (!this.ctx || !this.wetGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    const padGain = this.ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.linearRampToValueAtTime(0.045, now + 0.12);
    padGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(1.4, duration * 1.3));

    osc.connect(padGain);
    padGain.connect(this.wetGain);
    osc.start(now);
    osc.stop(now + Math.max(1.5, duration * 1.4));
  }

  private scheduleNextNote = (): void => {
    if (!this.enabled) return;
    const note = SNOWGLOBE_MELODY[this.noteIndex % SNOWGLOBE_MELODY.length];
    const bassFreq = HARMONY_BASS[this.noteIndex % HARMONY_BASS.length];
    this.playCelestaNote(note.freq, note.gain, note.durationSec);
    if (this.noteIndex % 2 === 0) {
      this.playWarmPad(bassFreq, note.durationSec * 1.8);
    }
    this.noteIndex = (this.noteIndex + 1) % SNOWGLOBE_MELODY.length;
    this.stepTimer = window.setTimeout(this.scheduleNextNote, note.durationSec * 1000);
  };

  public async setEnabled(enable: boolean): Promise<boolean> {
    this.enabled = enable;
    if (enable) {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return false;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.75, ctx.currentTime, 0.25);
      if (this.stepTimer === null) {
        this.scheduleNextNote();
      }
      return true;
    }

    if (this.stepTimer !== null) {
      window.clearTimeout(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.14);
    }
    return false;
  }

  public playWishChime(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const sparkleNotes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    sparkleNotes.forEach((freq, idx) => {
      window.setTimeout(() => {
        if (this.enabled) {
          this.playCelestaNote(freq, 0.11, 0.85);
        }
      }, idx * 72);
    });
  }

  public dispose(): void {
    this.enabled = false;
    if (this.stepTimer !== null) {
      window.clearTimeout(this.stepTimer);
      this.stepTimer = null;
    }
    try {
      this.windSource?.stop();
      this.lfoOsc?.stop();
      this.reverbNode?.disconnect();
    } catch {
      // Ignore already-stopped audio nodes during unmount
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
