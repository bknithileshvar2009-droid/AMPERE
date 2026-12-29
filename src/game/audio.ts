import { EngineSoundMode, VehicleMode, WeatherMode } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private driveOsc1: OscillatorNode | null = null;
  private driveOsc2: OscillatorNode | null = null;
  private driveGain: GainNode | null = null;

  private flightFilter: BiquadFilterNode | null = null;
  private flightGain: GainNode | null = null;
  private flightSubOsc: OscillatorNode | null = null;
  private flightSubGain: GainNode | null = null;

  private pumpOsc: OscillatorNode | null = null;
  private pumpGain: GainNode | null = null;

  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;

  private muted = false;
  private initialized = false;
  private noiseBuffer: AudioBuffer | null = null;

  public unlock(initialMuted = false): void {
    this.muted = initialMuted;
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.42;
      master.connect(ctx.destination);
      this.masterGain = master;

      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.08 * white) / 1.08;
        lastOut = data[i];
        data[i] *= 2.4;
      }
      this.noiseBuffer = buf;

      // Drive hum
      const driveGain = ctx.createGain();
      driveGain.gain.value = 0;
      const dFilter = ctx.createBiquadFilter();
      dFilter.type = 'lowpass';
      dFilter.frequency.value = 520;
      driveGain.connect(dFilter);
      dFilter.connect(master);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = 90;
      osc1.connect(driveGain);
      osc1.start();

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 180;
      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = 0.25;
      osc2.connect(osc2Gain);
      osc2Gain.connect(driveGain);
      osc2.start();

      this.driveOsc1 = osc1;
      this.driveOsc2 = osc2;
      this.driveGain = driveGain;

      // Hover/Flight turbine wash
      const flightNoise = ctx.createBufferSource();
      flightNoise.buffer = buf;
      flightNoise.loop = true;

      const fFilter = ctx.createBiquadFilter();
      fFilter.type = 'bandpass';
      fFilter.frequency.value = 260;
      fFilter.Q.value = 1.2;

      const fGain = ctx.createGain();
      fGain.gain.value = 0;
      flightNoise.connect(fFilter);
      fFilter.connect(fGain);
      fGain.connect(master);
      flightNoise.start();

      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.value = 64;
      const subGain = ctx.createGain();
      subGain.gain.value = 0;
      subOsc.connect(subGain);
      subGain.connect(master);
      subOsc.start();

      this.flightFilter = fFilter;
      this.flightGain = fGain;
      this.flightSubOsc = subOsc;
      this.flightSubGain = subGain;

      // Fuel pump hum
      const pOsc = ctx.createOscillator();
      pOsc.type = 'sawtooth';
      pOsc.frequency.value = 112;
      const pFilt = ctx.createBiquadFilter();
      pFilt.type = 'lowpass';
      pFilt.frequency.value = 280;
      const pGain = ctx.createGain();
      pGain.gain.value = 0;
      pOsc.connect(pFilt);
      pFilt.connect(pGain);
      pGain.connect(master);
      pOsc.start();
      this.pumpOsc = pOsc;
      this.pumpGain = pGain;

      // Rain ambience
      const rainNoise = ctx.createBufferSource();
      rainNoise.buffer = buf;
      rainNoise.loop = true;
      const rFilter = ctx.createBiquadFilter();
      rFilter.type = 'bandpass';
      rFilter.frequency.value = 1100;
      rFilter.Q.value = 0.6;
      const rGain = ctx.createGain();
      rGain.gain.value = 0;
      rainNoise.connect(rFilter);
      rFilter.connect(rGain);
      rGain.connect(master);
      rainNoise.start();

      this.rainFilter = rFilter;
      this.rainGain = rGain;
      this.initialized = true;
    } catch {
      // Blocked or unsupported
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.06);
    }
  }

  public update(
    speedRatio: number,
    mode: VehicleMode,
    throttle: number,
    weather: WeatherMode,
    active: boolean,
    isRefueling = false,
    soundProfile?: { mode: EngineSoundMode; pitchMul: number; boost?: boolean }
  ): void {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const clampedSpeed = Math.max(0, Math.min(1.55, speedRatio));
    const sMode = soundProfile?.mode ?? 'v8_twin';
    const pitchMul = soundProfile?.pitchMul ?? 1.0;
    const boostMul = soundProfile?.boost ? 1.18 : 1.0;

    if (!active) {
      this.driveGain?.gain.setTargetAtTime(0, now, 0.12);
      this.flightGain?.gain.setTargetAtTime(0, now, 0.12);
      this.flightSubGain?.gain.setTargetAtTime(0, now, 0.12);
      this.pumpGain?.gain.setTargetAtTime(0, now, 0.1);
      const passiveRain = weather === 'rain' ? 0.04 : weather === 'storm' ? 0.06 : 0;
      this.rainGain?.gain.setTargetAtTime(passiveRain, now, 0.3);
      return;
    }

    if (this.driveOsc1 && this.driveOsc2 && this.driveGain) {
      const baseFreq = (64 + clampedSpeed * 270 + throttle * 46) * pitchMul * boostMul;
      const harmonicRatio =
        sMode === 'f1_v10'
          ? 2.5
          : sMode === 'electric_arc'
          ? 3.0
          : sMode === 'v12_luxury'
          ? 1.5
          : 2.02;
      this.driveOsc1.frequency.setTargetAtTime(baseFreq, now, 0.07);
      this.driveOsc2.frequency.setTargetAtTime(baseFreq * harmonicRatio, now, 0.07);

      const soundGainScale =
        sMode === 'v12_luxury' ? 0.55 : sMode === 'electric_arc' ? 0.72 : sMode === 'f1_v10' ? 1.12 : 1.0;
      const targetDrive =
        (mode === 'drive'
          ? 0.028 + clampedSpeed * 0.088 + throttle * 0.036
          : 0.018 + clampedSpeed * 0.048) * soundGainScale;
      this.driveGain.gain.setTargetAtTime(targetDrive, now, 0.09);
    }

    if (this.flightFilter && this.flightGain && this.flightSubOsc && this.flightSubGain) {
      const airMix = mode === 'drive' ? 0 : mode === 'hover' ? 0.65 : 1.0;
      const luxuryScale = sMode === 'v12_luxury' ? 0.62 : 1.0;
      const targetTurbine = airMix * (0.085 + clampedSpeed * 0.12 + throttle * 0.06) * luxuryScale;
      const targetCutoff = (220 + clampedSpeed * 680 + throttle * 200) * (sMode === 'electric_arc' ? 1.3 : 1.0);
      this.flightFilter.frequency.setTargetAtTime(targetCutoff, now, 0.1);
      this.flightGain.gain.setTargetAtTime(targetTurbine, now, 0.12);
      this.flightSubOsc.frequency.setTargetAtTime((52 + clampedSpeed * 42) * Math.max(0.75, pitchMul * 0.8), now, 0.12);
      this.flightSubGain.gain.setTargetAtTime(airMix * 0.075 * luxuryScale, now, 0.12);
    }

    if (this.pumpGain && this.pumpOsc) {
      this.pumpGain.gain.setTargetAtTime(isRefueling ? 0.07 : 0, now, 0.08);
      this.pumpOsc.frequency.setTargetAtTime(isRefueling ? 118 : 90, now, 0.08);
    }

    if (this.rainGain && this.rainFilter) {
      const rainVol = weather === 'rain' ? 0.1 : weather === 'storm' ? 0.17 : 0;
      this.rainGain.gain.setTargetAtTime(rainVol, now, 0.4);
      this.rainFilter.frequency.setTargetAtTime(weather === 'storm' ? 880 : 1280, now, 0.3);
    }
  }

  public playModeSwitch(toMode: VehicleMode): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    if (toMode === 'drive') {
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.28);
    } else if (toMode === 'hover') {
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.32);
    } else {
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.36);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playVehicleSwap(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [320, 640, 960].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, t + 0.2);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playCheckpoint(isFinal = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = isFinal ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 783.99];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  public playImpact(strength: number): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) {
      return;
    }
    const now = this.ctx.currentTime;
    const amp = Math.max(0.06, Math.min(0.45, strength * 0.35));

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125 + strength * 45, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    oGain.gain.setValueAtTime(amp, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 600 + strength * 1400;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(amp * 0.7, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(flt);
    flt.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.2);
  }

  public playThunder(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) {
      return;
    }
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(180, now);
    flt.frequency.exponentialRampToValueAtTime(65, now + 2.2);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 2.5);
  }

  public playSiren(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(840, now + 0.22);
    osc.frequency.linearRampToValueAtTime(520, now + 0.44);
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 950;
    flt.Q.value = 2;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(flt);
    flt.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  public playBell(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [528, 1056, 1584].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09 / (idx + 1), now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.6 / (idx * 0.5 + 1));
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.7);
    });
  }

  public playGreet(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(392, now);
    osc.frequency.setValueAtTime(493.88, now + 0.07);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playPhoneRing(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.22].forEach((offset) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now + offset);
      osc.frequency.setValueAtTime(880, now + offset + 0.08);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.1, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    });
  }

  public playMessagePing(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, now);
    osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playRadioBeep(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1240, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playWeddingChime(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [440, 523.25, 659.25, 587.33, 659.25];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.18;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.06, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playHorn(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Classic dual-tone Indian car/auto horn (415Hz + 523Hz)
    [415, 523.25].forEach((freq) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.value = 1280;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
      gain.gain.setValueAtTime(0.085, now + 0.24);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }

  public playWhistle(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2480, now);
    lfo.frequency.value = 34;
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.45);
    lfo.stop(now + 0.45);
  }

  public playCash(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playForestBreezeBell(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Soft distant brass temple bell + harmonic drone over forest hills
    const freqs = [528, 792, 1056];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.042 : 0.016, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 2.4);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 2.45);
    });
  }

  private chantGain: GainNode | null = null;
  private chantOscA: OscillatorNode | null = null;
  private chantOscB: OscillatorNode | null = null;
  private chantLfo: OscillatorNode | null = null;
  private chantLfoGain: GainNode | null = null;

  public playCrowdRoar(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 2.1);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.7;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(980, now + 0.5);
    bp.frequency.exponentialRampToValueAtTime(420, now + 2.0);
    bp.Q.value = 1.2;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.25);
    gain.gain.setValueAtTime(0.13, now + 1.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.05);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 2.1);
  }

  public playFirework(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.55);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.14));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 750;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.55);
  }

  public setProtestChantLevel(level: number): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const clamped = this.muted ? 0 : Math.max(0, Math.min(1, level));
    if (!this.chantGain && clamped > 0.02) {
      this.chantGain = this.ctx.createGain();
      this.chantGain.gain.value = 0.0001;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 260;
      bp.Q.value = 2.4;

      this.chantOscA = this.ctx.createOscillator();
      this.chantOscA.type = 'sawtooth';
      this.chantOscA.frequency.value = 148;

      this.chantOscB = this.ctx.createOscillator();
      this.chantOscB.type = 'triangle';
      this.chantOscB.frequency.value = 221;

      this.chantLfo = this.ctx.createOscillator();
      this.chantLfo.type = 'sine';
      this.chantLfo.frequency.value = 2.4; // rhythmic slogan chant cadence
      this.chantLfoGain = this.ctx.createGain();
      this.chantLfoGain.gain.value = 0.032;

      this.chantOscA.connect(bp);
      this.chantOscB.connect(bp);
      bp.connect(this.chantGain);
      this.chantLfo.connect(this.chantLfoGain);
      this.chantLfoGain.connect(this.chantGain.gain);
      this.chantGain.connect(this.masterGain);

      this.chantOscA.start();
      this.chantOscB.start();
      this.chantLfo.start();
    }
    if (this.chantGain) {
      const target = clamped * 0.045;
      this.chantGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.14);
    }
  }

  public setVolume(vol: number): void {
    if (!this.masterGain || this.muted) return;
    this.masterGain.gain.value = Math.max(0, Math.min(1, vol)) * 0.55;
  }

  public dispose(): void {
    try {
      this.chantOscA?.stop();
      this.chantOscB?.stop();
      this.chantLfo?.stop();
    } catch {
      // already stopped
    }
    this.chantGain = null;
    this.chantOscA = null;
    this.chantOscB = null;
    this.chantLfo = null;
    this.chantLfoGain = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.initialized = false;
  }
}
