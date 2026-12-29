import { AppLanguage, NpcRole } from './types';

export interface SpeechSupportInfo {
  synthesisSupported: boolean;
  recognitionSupported: boolean;
  hasTamilVoice: boolean;
  hasIndianEnglishVoice: boolean;
  tamilVoiceName: string | null;
  voiceCount: number;
  externalAudioConfigured: boolean;
}

export interface SpeechResult {
  spoke: boolean;
  reason?: 'disabled' | 'unsupported' | 'no_tamil_voice' | 'error' | 'empty';
  voiceUsed?: string;
}

interface RoleVoiceStyle {
  pitch: number;
  rate: number;
}

const ROLE_STYLES: Partial<Record<NpcRole, RoleVoiceStyle>> = {
  priest: { pitch: 0.86, rate: 0.86 },
  police: { pitch: 0.92, rate: 1.04 },
  traffic_police: { pitch: 0.95, rate: 1.04 },
  doctor: { pitch: 0.98, rate: 0.94 },
  shopkeeper: { pitch: 1.06, rate: 1.02 },
  veg_vendor: { pitch: 1.12, rate: 1.06 },
  fruit_vendor: { pitch: 1.08, rate: 1.04 },
  flower_vendor: { pitch: 1.16, rate: 1.0 },
  fish_vendor: { pitch: 1.04, rate: 1.08 },
  wholesale: { pitch: 0.9, rate: 1.0 },
  restaurant: { pitch: 1.02, rate: 1.02 },
  businessman: { pitch: 0.96, rate: 1.0 },
  film_crew: { pitch: 1.1, rate: 1.08 },
  student: { pitch: 1.16, rate: 1.06 },
  teacher: { pitch: 1.0, rate: 0.94 },
  delivery: { pitch: 1.05, rate: 1.08 },
  construction: { pitch: 0.9, rate: 0.98 },
  tourist: { pitch: 1.08, rate: 1.0 },
  pilgrim: { pitch: 0.92, rate: 0.9 },
  musician: { pitch: 1.04, rate: 0.95 },
  volunteer: { pitch: 1.0, rate: 0.96 },
  assistance: { pitch: 0.94, rate: 0.92 },
};

// Optional hook for future real Tamil TTS audio files / server audio provider
let customTamilAudioUrl: string | null = null;
let activeAudioEl: HTMLAudioElement | null = null;

export function configureTamilAudioProvider(baseUrl: string | null): void {
  customTamilAudioUrl = baseUrl;
}

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

let activeRecognition: BrowserSpeechRecognition | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];

function refreshVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    const list = window.speechSynthesis.getVoices();
    if (list && list.length > 0) cachedVoices = list;
  } catch {
    // Ignore browser errors
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    refreshVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      refreshVoices();
    };
  } catch {
    // Ignore
  }
}

function getRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function findTamilVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return (
    voices.find((v) => v.lang.toLowerCase() === 'ta-in') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('ta')) ??
    voices.find((v) => v.name.toLowerCase().includes('tamil'))
  );
}

const checkedDialogueMp3 = new Map<string, boolean>();

export function tryPlayDialogueMp3(npcId: string, volume = 0.9, onEnd?: () => void): void {
  if (typeof window === 'undefined' || !npcId) return;
  const safeId = npcId.replace(/[^a-z0-9_-]/gi, '').toLowerCase();
  if (!safeId) return;
  const url = `/assets/audio/dialogue/${safeId}.mp3`;
  const known = checkedDialogueMp3.get(url);
  if (known === false) return;
  const playEl = () => {
    try {
      stopSpeech();
      const el = new Audio(url);
      el.volume = Math.max(0, Math.min(1, volume));
      el.onended = () => onEnd?.();
      activeAudioEl = el;
      el.play().catch(() => {});
    } catch {
      // Ignore audio errors
    }
  };
  if (known === true) {
    playEl();
    return;
  }
  fetch(url, { method: 'HEAD' })
    .then((res) => {
      const ct = res.headers.get('content-type') || '';
      const ok = res.ok && !ct.includes('text/html');
      checkedDialogueMp3.set(url, ok);
      if (ok) playEl();
    })
    .catch(() => {
      checkedDialogueMp3.set(url, false);
    });
}

export function getSpeechSupport(): SpeechSupportInfo {
  if (typeof window === 'undefined') {
    return {
      synthesisSupported: false,
      recognitionSupported: false,
      hasTamilVoice: false,
      hasIndianEnglishVoice: false,
      tamilVoiceName: null,
      voiceCount: 0,
      externalAudioConfigured: Boolean(customTamilAudioUrl),
    };
  }
  const synthesisSupported =
    'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined';
  const recognitionSupported = getRecognitionCtor() !== null;
  const voices = synthesisSupported ? refreshVoices() : [];
  const tamilVoice = findTamilVoice(voices);
  const enInVoice = voices.find((v) => v.lang.toLowerCase() === 'en-in');

  return {
    synthesisSupported,
    recognitionSupported,
    hasTamilVoice: Boolean(tamilVoice),
    hasIndianEnglishVoice: Boolean(enInVoice),
    tamilVoiceName: tamilVoice?.name ?? null,
    voiceCount: voices.length,
    externalAudioConfigured: Boolean(customTamilAudioUrl),
  };
}

export function stopSpeech(): void {
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl = null;
    } catch {
      // Ignore
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

/**
 * Strictly speaks Tamil text ONLY when an actual Tamil (ta-IN / ta-*) voice or
 * configured Tamil audio provider is available. Never substitutes an English
 * voice and claims it is Tamil.
 */
export function speakNpcLine(
  text: string,
  role: NpcRole | 'system' | 'hotel' | 'dispatcher' | 'wedding',
  lang: AppLanguage,
  enabled: boolean,
  volume = 0.9,
  onBoundary?: (charIndex: number) => void,
  onEnd?: () => void
): SpeechResult {
  if (!enabled) return { spoke: false, reason: 'disabled' };
  const cleanText = text.trim();
  if (!cleanText) return { spoke: false, reason: 'empty' };
  if (typeof window === 'undefined') return { spoke: false, reason: 'unsupported' };

  stopSpeech();

  // Optional external Tamil audio provider hook (never fabricated; only used when configured)
  if (lang === 'ta' && customTamilAudioUrl) {
    try {
      const url = `${customTamilAudioUrl}?text=${encodeURIComponent(cleanText)}&lang=ta-IN`;
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, volume));
      audio.onended = () => onEnd?.();
      activeAudioEl = audio;
      audio.play().catch(() => {});
      return { spoke: true, voiceUsed: 'Configured Tamil Audio Provider' };
    } catch {
      // Fall through to browser SpeechSynthesis check
    }
  }

  if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance === 'undefined') {
    return { spoke: false, reason: 'unsupported' };
  }

  try {
    const voices = refreshVoices();
    let picked: SpeechSynthesisVoice | undefined;

    if (lang === 'ta') {
      picked = findTamilVoice(voices);
      // Strict requirement: DO NOT silently substitute en-AU or any English voice for Tamil!
      if (!picked) {
        return { spoke: false, reason: 'no_tamil_voice' };
      }
    } else {
      picked =
        voices.find((v) => v.lang.toLowerCase() === 'en-in') ??
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    }

    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = picked ? picked.lang : lang === 'ta' ? 'ta-IN' : 'en-IN';
    if (picked) utter.voice = picked;

    let style: RoleVoiceStyle = { pitch: 1.0, rate: 1.0 };
    if (role === 'dispatcher') style = { pitch: 0.88, rate: 1.06 };
    else if (role === 'hotel') style = { pitch: 1.04, rate: 0.96 };
    else if (role === 'wedding') style = { pitch: 1.06, rate: 0.98 };
    else if (role === 'system') style = { pitch: 1.0, rate: 1.0 };
    else style = ROLE_STYLES[role] ?? style;

    utter.pitch = style.pitch;
    utter.rate = style.rate;
    utter.volume = Math.max(0, Math.min(1, volume));
    if (onBoundary) {
      utter.onboundary = (e) => {
        if (typeof e.charIndex === 'number') onBoundary(e.charIndex);
      };
    }
    utter.onend = () => onEnd?.();
    utter.onerror = () => onEnd?.();

    window.speechSynthesis.speak(utter);
    return { spoke: true, voiceUsed: picked?.name ?? utter.lang };
  } catch {
    return { spoke: false, reason: 'error' };
  }
}

export function stopListening(): void {
  if (activeRecognition) {
    try {
      activeRecognition.abort();
    } catch {
      // Ignore
    }
    activeRecognition = null;
  }
}

export function listenOnce(
  lang: AppLanguage,
  onResult: (transcript: string) => void,
  onError: (reason: string) => void
): boolean {
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    onError('Voice input is not supported in this browser.');
    return false;
  }
  stopListening();
  try {
    const rec = new Ctor();
    activeRecognition = rec;
    rec.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    rec.onresult = (ev) => {
      const first = ev.results?.[0]?.[0]?.transcript?.trim();
      if (first) onResult(first);
      else onError('No speech detected.');
      activeRecognition = null;
    };
    rec.onerror = (ev) => {
      const msg =
        ev.error === 'not-allowed'
          ? 'Microphone permission denied.'
          : ev.error === 'no-speech'
            ? 'No speech heard. Try again.'
            : 'Voice input unavailable.';
      onError(msg);
      activeRecognition = null;
    };
    rec.onend = () => {
      activeRecognition = null;
    };
    rec.start();
    return true;
  } catch {
    activeRecognition = null;
    onError('Could not start microphone.');
    return false;
  }
}
