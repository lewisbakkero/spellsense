/**
 * PlatformService — browser-native implementation of the app's data layer.
 * Replaces Electron IPC with localStorage + fetch + Web Speech API.
 * Used by the Capacitor/web build; the Electron build continues to use IPC.
 */

import type {
  AppSettings,
  WordBank,
  AdaptiveState,
  ProgressData,
  LessonResult,
  SessionState,
} from '../shared/types';
import { DEFAULT_SETTINGS } from '../shared/types';
import type { MorphologyData } from './MorphologyService';

// localStorage keys
const KEYS = {
  settings: 'spellsense:settings',
  adaptiveState: 'spellsense:adaptive-state',
  progress: 'spellsense:progress',
  session: 'spellsense:session',
} as const;

const EMPTY_ADAPTIVE: AdaptiveState = {
  patternScores: [],
  errorHistory: [],
  masteredWords: [],
  seenWords: [],
  totalLessonsCompleted: 0,
};

const EMPTY_PROGRESS: ProgressData = {
  learnerId: 'default',
  unlockedModules: [],
  lessonResults: [],
};

export interface PlatformAPI {
  getSettings(): Promise<AppSettings>;
  updateSettings(partial: Partial<AppSettings>): Promise<AppSettings>;
  getWordBank(): Promise<WordBank>;
  getAdaptiveState(): Promise<AdaptiveState>;
  saveAdaptiveState(state: AdaptiveState): Promise<void>;
  getProgress(): Promise<ProgressData>;
  recordLessonResult(result: LessonResult): Promise<ProgressData>;
  hasActiveSession(): Promise<boolean>;
  loadSession(): Promise<SessionState | null>;
  saveSession(state: SessionState): Promise<void>;
  clearSession(): Promise<void>;
  speakWord(word: string): Promise<void>;
  getMorphology(word: string): Promise<MorphologyData | null>;
}

// ---- Singleton ----

let instance: PlatformAPI | null = null;

export function getPlatformService(): PlatformAPI {
  if (!instance) {
    instance = createBrowserPlatform();
  }
  return instance;
}

// ---- localStorage helpers ----

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, data: unknown): void {
  localStorage.setItem(key, JSON.stringify(data));
}

// ---- Cached data ----

let wordBankCache: WordBank | null = null;
let morphologyCache: Map<string, MorphologyData> | null = null;

async function loadWordBank(): Promise<WordBank> {
  if (wordBankCache) return wordBankCache;
  try {
    const res = await fetch('/data/curriculum.json');
    wordBankCache = (await res.json()) as WordBank;
  } catch {
    wordBankCache = { words: [], patterns: [] };
  }
  return wordBankCache;
}

async function loadMorphologyCache(): Promise<Map<string, MorphologyData>> {
  if (morphologyCache) return morphologyCache;
  morphologyCache = new Map();
  try {
    const res = await fetch('/data/morphology-cache.json');
    const raw = (await res.json()) as Record<string, MorphologyData>;
    for (const [key, value] of Object.entries(raw)) {
      morphologyCache.set(key, value);
    }
  } catch {
    // cache stays empty — graceful degradation
  }
  return morphologyCache;
}

// ---- TTS via Web Speech API ----

let voicesReady = false;
let britishVoice: SpeechSynthesisVoice | null = null;

function initVoices(): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;

  const pickVoice = (): void => {
    const voices = window.speechSynthesis.getVoices();
    // Prefer a British English voice
    britishVoice =
      voices.find((v) => v.lang === 'en-GB') ??
      voices.find((v) => v.lang.startsWith('en-')) ??
      null;
    voicesReady = true;
  };

  // Voices may already be loaded
  if (window.speechSynthesis.getVoices().length > 0) {
    pickVoice();
  }
  // Listen for async voice loading
  window.speechSynthesis.onvoiceschanged = pickVoice;
}

// Kick off voice loading immediately
initVoices();

function speakWord(word: string): Promise<void> {
  return new Promise<void>((resolve) => {
    if (!window.speechSynthesis) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = 'en-GB';
    utterance.rate = 0.85;
    if (britishVoice) utterance.voice = britishVoice;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

// ---- Factory ----

function createBrowserPlatform(): PlatformAPI {
  return {
    // Settings
    async getSettings(): Promise<AppSettings> {
      return readLocal(KEYS.settings, { ...DEFAULT_SETTINGS });
    },
    async updateSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
      const current = readLocal(KEYS.settings, { ...DEFAULT_SETTINGS });
      const merged: AppSettings = { ...current, ...partial };
      if (merged.fontSize < 24) merged.fontSize = 24;
      if (merged.fontSize > 48) merged.fontSize = 48;
      if (merged.volume < 0) merged.volume = 0;
      if (merged.volume > 1) merged.volume = 1;
      writeLocal(KEYS.settings, merged);
      return merged;
    },

    // Word bank
    async getWordBank(): Promise<WordBank> {
      return loadWordBank();
    },

    // Adaptive state
    async getAdaptiveState(): Promise<AdaptiveState> {
      return readLocal(KEYS.adaptiveState, { ...EMPTY_ADAPTIVE });
    },
    async saveAdaptiveState(state: AdaptiveState): Promise<void> {
      writeLocal(KEYS.adaptiveState, state);
    },

    // Progress
    async getProgress(): Promise<ProgressData> {
      return readLocal<ProgressData>(KEYS.progress, { ...EMPTY_PROGRESS, lessonResults: [] as LessonResult[] });
    },
    async recordLessonResult(result: LessonResult): Promise<ProgressData> {
      const data = readLocal<ProgressData>(KEYS.progress, { ...EMPTY_PROGRESS, lessonResults: [] as LessonResult[] });
      data.lessonResults.push(result);
      writeLocal(KEYS.progress, data);
      return data;
    },

    // Session
    async hasActiveSession(): Promise<boolean> {
      return localStorage.getItem(KEYS.session) !== null;
    },
    async loadSession(): Promise<SessionState | null> {
      return readLocal<SessionState | null>(KEYS.session, null);
    },
    async saveSession(state: SessionState): Promise<void> {
      writeLocal(KEYS.session, state);
    },
    async clearSession(): Promise<void> {
      localStorage.removeItem(KEYS.session);
    },

    // TTS
    speakWord,

    // Morphology
    async getMorphology(word: string): Promise<MorphologyData | null> {
      const cache = await loadMorphologyCache();
      return cache.get(word.toLowerCase().trim()) ?? null;
    },
  };
}
