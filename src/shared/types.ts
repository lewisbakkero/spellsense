// Shared data model interfaces and types for the SpellSense App

// --- Legacy Curriculum Data (kept for backward compatibility) ---

export interface Module {
  id: string;
  name: string;
  description: string;
  order: number;
  phonicsPattern: string;
  lessons: Lesson[];
}

export interface Lesson {
  id: string;
  moduleId: string;
  name: string;
  order: number;
  words: WordEntry[];
}

export interface WordEntry {
  id: string;
  word: string;
  audioFile: string;
  contextSentence: string;
}

// --- Adaptive Spelling System Types ---

export interface SpellingPattern {
  id: string;
  name: string;
  description: string;
  category: string;
}

export interface WordBankEntry {
  id: string;
  word: string;
  contextSentence: string;
  patterns: string[]; // pattern IDs
}

export interface WordBank {
  words: WordBankEntry[];
  patterns: SpellingPattern[];
}

export interface PatternScore {
  patternId: string;
  errorCount: number;
  totalExposures: number;
  lastSeen: string; // ISO date
  score: number; // computed: errorCount / (totalExposures + smoothingFactor)
}

export interface ErrorRecord {
  wordId: string;
  typed: string;
  target: string;
  detectedPatterns: string[]; // which patterns the error matched
  date: string;
}

export interface AdaptiveState {
  patternScores: PatternScore[];
  errorHistory: ErrorRecord[];
  masteredWords: string[]; // word IDs consistently correct
  seenWords: string[]; // word IDs the learner has attempted
  totalLessonsCompleted: number;
}

// --- Progress Data (local, mutable) ---

export interface ProgressData {
  learnerId: string;
  unlockedModules: string[];
  lessonResults: LessonResult[];
}

export interface LessonResult {
  lessonId: string;
  date: string;
  timeSpentSeconds: number;
  accuracyScore: number;
  wordAttempts: WordAttempt[];
}

export interface WordAttempt {
  wordId: string;
  typed: string;
  correct: boolean;
  attempts: number;
}

// --- Session State (local, mutable) ---

export interface SessionState {
  lessonId: string;
  currentWordIndex: number;
  attempts: WordAttempt[];
  startedAt: string;
}

// --- Application Settings (local, mutable) ---

export interface AppSettings {
  backgroundColour: 'cream' | 'light-blue' | 'light-green';
  volume: number;
  showContextSentences: boolean;
  fontSize: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  backgroundColour: 'cream',
  volume: 0.7,
  showContextSentences: false,
  fontSize: 24,
};

// --- Derived Types ---

export interface AttemptResult {
  correct: boolean;
  comparison: ComparisonResult;
}

export interface ComparisonResult {
  isMatch: boolean;
  incorrectPositions: number[];
}

export interface LessonSummary {
  lessonId: string;
  totalWords: number;
  correctFirstAttempt: number;
  accuracyScore: number;
  timeSpentSeconds: number;
}

export interface ModuleProgress {
  moduleId: string;
  totalLessons: number;
  completedLessons: number;
  averageAccuracy: number;
  isComplete: boolean;
}
