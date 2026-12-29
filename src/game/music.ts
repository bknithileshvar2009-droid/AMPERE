import { MusicSlotId } from './types';

export interface MusicSlotMeta {
  id: Exclude<MusicSlotId, 'none'>;
  filename: string;
  label: string;
  vibe: string;
  bpm: number;
  notes: number[];
  bass: number[];
  wave: OscillatorType;
}

export const MUSIC_SLOTS: MusicSlotMeta[] = [
  {
    id: 'singam_chase',
    filename: 'police/singam_chase.mp3',
    label: 'Police Chase / Singam Alert',
    vibe: 'High-energy brass action pulse',
    bpm: 138,
    notes: [220, 220, 261.63, 293.66, 329.63, 293.66, 261.63, 196],
    bass: [110, 110, 130.81, 146.83],
    wave: 'sawtooth',
  },
  {
    id: 'pokkiri_trouble',
    filename: 'police/pokkiri_trouble.mp3',
    label: 'Wanted / Trouble Alert',
    vibe: 'Syncopated suspense groove',
    bpm: 126,
    notes: [196, 233.08, 261.63, 233.08, 196, 174.61, 196, 233.08],
    bass: [98, 98, 116.54, 87.31],
    wave: 'square',
  },
  {
    id: 'katti_pudi_job',
    filename: 'jobs/katti_pudi_job.mp3',
    label: 'Stunt / Contract Job',
    vibe: 'Mass upbeat street rhythm',
    bpm: 130,
    notes: [293.66, 329.63, 392, 329.63, 440, 392, 329.63, 293.66],
    bass: [146.83, 146.83, 196, 164.81],
    wave: 'triangle',
  },
  {
    id: 'taxi_ride',
    filename: 'jobs/taxi_ride.mp3',
    label: 'Taxi / Delivery Cruise',
    vibe: 'Bright South Indian street cruise',
    bpm: 112,
    notes: [261.63, 329.63, 392, 440, 392, 329.63, 293.66, 329.63],
    bass: [130.81, 146.83, 164.81, 196],
    wave: 'triangle',
  },
  {
    id: 'construction_work',
    filename: 'jobs/construction_work.mp3',
    label: 'Construction / Mechanic Work',
    vibe: 'Steady rhythmic work beat',
    bpm: 104,
    notes: [220, 261.63, 329.63, 261.63, 220, 196, 220, 261.63],
    bass: [110, 110, 98, 110],
    wave: 'triangle',
  },
  {
    id: 'underground_run',
    filename: 'jobs/underground_run.mp3',
    label: 'Underground Run',
    vibe: 'Fast midnight synth bassline',
    bpm: 142,
    notes: [164.81, 196, 246.94, 220, 164.81, 246.94, 293.66, 246.94],
    bass: [82.41, 82.41, 98, 110],
    wave: 'sawtooth',
  },
  {
    id: 'romance_theme',
    filename: 'dialogue/romance_theme.mp3',
    label: 'Companion / Romance Theme',
    vibe: 'Soft warm melody',
    bpm: 84,
    notes: [329.63, 392, 440, 493.88, 523.25, 493.88, 440, 392],
    bass: [164.81, 196, 220, 196],
    wave: 'sine',
  },
  {
    id: 'temple_ambience',
    filename: 'temple/pooja.mp3',
    label: 'Temple Ambience',
    vibe: 'Serene drone & chime motif',
    bpm: 64,
    notes: [261.63, 329.63, 392, 523.25, 392, 329.63, 293.66, 261.63],
    bass: [130.81, 130.81, 196, 130.81],
    wave: 'sine',
  },
  {
    id: 'ayyappa_chant',
    filename: 'temple/ayyappa_chant.mp3',
    label: 'Sabarimalai Ayyappa Chant',
    vibe: 'Sacred hill pilgrimage chorus',
    bpm: 74,
    notes: [220, 261.63, 293.66, 261.63, 220, 196, 220, 261.63],
    bass: [110, 110, 146.83, 110],
    wave: 'sine',
  },
  {
    id: 'tvk_vijay',
    filename: 'rallies/tvk_vijay.mp3',
    label: 'TVK Maanaadu',
    vibe: 'High-energy crowd rally anthem',
    bpm: 132,
    notes: [293.66, 349.23, 440, 392, 440, 523.25, 440, 349.23],
    bass: [146.83, 174.61, 196, 146.83],
    wave: 'sawtooth',
  },
  {
    id: 'ntk_seeman',
    filename: 'rallies/ntk_seeman.mp3',
    label: 'NTK Maanaadu (Seeman)',
    vibe: 'Rousing speech rhythm',
    bpm: 120,
    notes: [246.94, 293.66, 329.63, 293.66, 392, 329.63, 293.66, 246.94],
    bass: [123.47, 146.83, 164.81, 123.47],
    wave: 'square',
  },
  {
    id: 'ntk_saattai',
    filename: 'rallies/ntk_saattai.mp3',
    label: 'NTK Rally (Saattai)',
    vibe: 'Emphatic rally backing pulse',
    bpm: 124,
    notes: [220, 293.66, 329.63, 293.66, 261.63, 293.66, 220, 196],
    bass: [110, 146.83, 130.81, 110],
    wave: 'square',
  },
  {
    id: 'dmk_stalin',
    filename: 'rallies/dmk_stalin.mp3',
    label: 'DMK Public Meeting',
    vibe: 'Classic stage rally fanfare',
    bpm: 118,
    notes: [261.63, 293.66, 329.63, 392, 329.63, 293.66, 261.63, 329.63],
    bass: [130.81, 130.81, 196, 164.81],
    wave: 'triangle',
  },
  {
    id: 'admk_meeting',
    filename: 'rallies/admk_meeting.mp3',
    label: 'ADMK Public Meeting',
    vibe: 'Festive rally march',
    bpm: 122,
    notes: [261.63, 329.63, 392, 329.63, 440, 392, 329.63, 261.63],
    bass: [130.81, 164.81, 196, 130.81],
    wave: 'triangle',
  },
  {
    id: 'adhi_live',
    filename: 'concerts/adhi_live.mp3',
    label: 'Adhi Live Concert',
    vibe: 'EDM bass drop arena mix',
    bpm: 136,
    notes: [329.63, 329.63, 392, 440, 523.25, 440, 392, 329.63],
    bass: [82.41, 110, 130.81, 98],
    wave: 'sawtooth',
  },
  {
    id: 'anirudh_live',
    filename: 'concerts/anirudh_live.mp3',
    label: 'Anirudh Live Concert',
    vibe: 'Mass stadium synth drop',
    bpm: 140,
    notes: [293.66, 349.23, 392, 440, 587.33, 440, 392, 349.23],
    bass: [73.42, 98, 110, 87.31],
    wave: 'sawtooth',
  },
  {
    id: 'ipl_crowd',
    filename: 'concerts/ipl_crowd.mp3',
    label: 'IPL Stadium Crowd',
    vibe: 'Electric cricket stadium roar',
    bpm: 128,
    notes: [261.63, 329.63, 392, 523.25, 392, 523.25, 659.25, 523.25],
    bass: [130.81, 130.81, 196, 130.81],
    wave: 'triangle',
  },
];

export class MusicManager {
  private ctx: AudioContext | null = null;
  private busGain: GainNode | null = null;
  private activeSlot: MusicSlotId = 'none';
  private activeSource: 'mp3' | 'synth' | 'none' = 'none';
  private enabled = true;
  private muted = false;
  private volume = 0.55;

  private audioEl: HTMLAudioElement | null = null;
  private missingSlots = new Set<string>();
  private checkedSlots = new Set<string>();

  private synthTimer: number | null = null;
  private stepIdx = 0;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.busGain = this.ctx.createGain();
      this.busGain.gain.value = this.muted || !this.enabled ? 0 : this.volume * 0.24;
      this.busGain.connect(this.ctx.destination);
    } catch {
      // Audio unavailable
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.syncGain();
    if (!enabled) {
      this.stopAll();
    } else if (this.activeSlot !== 'none') {
      const slot = this.activeSlot;
      this.activeSlot = 'none';
      this.setSlot(slot);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncGain();
    if (this.audioEl) this.audioEl.muted = muted || !this.enabled;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.syncGain();
    if (this.audioEl) this.audioEl.volume = this.volume * 0.6;
  }

  private syncGain(): void {
    if (this.busGain && this.ctx) {
      const target = this.muted || !this.enabled ? 0 : this.volume * 0.24;
      this.busGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public getStatus(): { slot: MusicSlotId; source: 'mp3' | 'synth' | 'none' } {
    return { slot: this.activeSlot, source: this.activeSource };
  }

  public setSlot(slot: MusicSlotId): void {
    if (slot === this.activeSlot) return;
    this.stopAll();
    this.activeSlot = slot;
    if (slot === 'none' || !this.enabled) {
      this.activeSource = 'none';
      return;
    }

    const meta = MUSIC_SLOTS.find((m) => m.id === slot);
    if (!meta) {
      this.activeSource = 'none';
      return;
    }

    // Start procedural Web Audio fallback right away so gameplay is never silent
    this.startSynthLoop(meta);

    // If not already known missing, check whether user dropped a custom licensed MP3 in /assets/audio/
    if (!this.missingSlots.has(slot) && !this.checkedSlots.has(slot)) {
      this.checkedSlots.add(slot);
      const url = `/assets/audio/${meta.filename}`;
      fetch(url, { method: 'HEAD' })
        .then((res) => {
          const ct = res.headers.get('content-type') || '';
          if (res.ok && !ct.includes('text/html')) {
            if (this.activeSlot === slot && this.enabled) {
              this.startMp3(url);
            }
          } else {
            this.missingSlots.add(slot);
          }
        })
        .catch(() => {
          this.missingSlots.add(slot);
        });
    } else if (!this.missingSlots.has(slot)) {
      this.startMp3(`/assets/audio/${meta.filename}`);
    }
  }

  public playSlotPath(relativePath: string, loop = false): void {
    if (!this.enabled || this.muted) return;
    const url = relativePath.startsWith('/assets/audio/')
      ? relativePath
      : `/assets/audio/${relativePath}`;
    if (this.missingSlots.has(url)) return;
    const trigger = () => {
      try {
        const el = new Audio(url);
        el.loop = loop;
        el.volume = this.volume * 0.65;
        el.play().catch(() => {});
      } catch {
        // Silent fallback
      }
    };
    if (this.checkedSlots.has(url)) {
      trigger();
      return;
    }
    this.checkedSlots.add(url);
    fetch(url, { method: 'HEAD' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (res.ok && !ct.includes('text/html')) trigger();
        else this.missingSlots.add(url);
      })
      .catch(() => this.missingSlots.add(url));
  }

  private startMp3(url: string): void {
    try {
      this.stopSynth();
      const el = new Audio(url);
      el.loop = true;
      el.volume = this.volume * 0.6;
      el.muted = this.muted || !this.enabled;
      el.play()
        .then(() => {
          this.audioEl = el;
          this.activeSource = 'mp3';
        })
        .catch(() => {
          const meta = MUSIC_SLOTS.find((m) => m.id === this.activeSlot);
          if (meta) this.startSynthLoop(meta);
        });
    } catch {
      const meta = MUSIC_SLOTS.find((m) => m.id === this.activeSlot);
      if (meta) this.startSynthLoop(meta);
    }
  }

  private startSynthLoop(meta: MusicSlotMeta): void {
    this.stopSynth();
    this.activeSource = 'synth';
    this.stepIdx = 0;
    const stepMs = Math.max(180, Math.round((60000 / meta.bpm) / 2));

    const playStep = () => {
      if (!this.enabled || this.muted || !this.ctx || !this.busGain) return;
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      const noteFreq = meta.notes[this.stepIdx % meta.notes.length];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = meta.id === 'singam_chase' || meta.id === 'underground_run' ? 1450 : 900;

      osc.type = meta.wave;
      osc.frequency.setValueAtTime(noteFreq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(meta.id === 'temple_ambience' ? 0.14 : 0.22, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + stepMs / 1000 * 0.92);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.busGain);
      osc.start(now);
      osc.stop(now + stepMs / 1000);

      // Bass beat on downbeats
      if (this.stepIdx % 2 === 0) {
        const bFreq = meta.bass[Math.floor(this.stepIdx / 2) % meta.bass.length];
        const bOsc = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bFreq, now);
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(0.32, now + 0.015);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + (stepMs * 1.8) / 1000);
        bOsc.connect(bGain);
        bGain.connect(this.busGain);
        bOsc.start(now);
        bOsc.stop(now + (stepMs * 1.85) / 1000);
      }

      this.stepIdx++;
    };

    playStep();
    this.synthTimer = window.setInterval(playStep, stepMs);
  }

  private stopSynth(): void {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private stopAll(): void {
    this.stopSynth();
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.src = '';
      } catch {
        // Ignore
      }
      this.audioEl = null;
    }
    this.activeSource = 'none';
  }

  public dispose(): void {
    this.stopAll();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
