import {
  WordBank,
  WordBankEntry,
  AdaptiveState,
  PatternScore,
  ErrorRecord,
} from '../shared/types';
import { classifyError } from './ErrorClassifier';

const SMOOTHING_FACTOR = 5;
const MIN_LESSON_SIZE = 8;
const MAX_LESSON_SIZE = 12;
const MASTERY_STREAK = 3;
const SPACED_REPETITION_DAYS = 7;

/**
 * Core adaptive learning engine. Maintains pattern scores and generates
 * personalised lessons based on the learner's error patterns.
 */
export class AdaptiveEngine {
  private wordBank: WordBank;
  private state: AdaptiveState;
  /** Tracks consecutive correct counts per word for mastery detection */
  private consecutiveCorrect: Map<string, number> = new Map();

  constructor(wordBank: WordBank, state: AdaptiveState) {
    this.wordBank = wordBank;
    this.state = state;

    // Initialise pattern scores for any patterns not yet tracked
    for (const pattern of wordBank.patterns) {
      if (!this.state.patternScores.find((ps) => ps.patternId === pattern.id)) {
        this.state.patternScores.push({
          patternId: pattern.id,
          errorCount: 0,
          totalExposures: 0,
          lastSeen: new Date().toISOString(),
          score: 0,
        });
      }
    }

    // Rebuild consecutive correct counts from error history
    this._rebuildConsecutiveCorrect();
  }

  /**
   * Update scores after a word attempt.
   */
  recordAttempt(wordId: string, typed: string, correct: boolean): void {
    const word = this.wordBank.words.find((w) => w.id === wordId);
    if (!word) return;

    const now = new Date().toISOString();

    // Track seen words
    if (!this.state.seenWords.includes(wordId)) {
      this.state.seenWords.push(wordId);
    }

    // Update pattern exposures
    for (const patternId of word.patterns) {
      const ps = this.state.patternScores.find((s) => s.patternId === patternId);
      if (ps) {
        ps.totalExposures++;
        ps.lastSeen = now;
      }
    }

    if (!correct) {
      // Classify the error and update pattern error counts
      const detectedPatterns = classifyError(typed, word.word, word.patterns);

      for (const patternId of detectedPatterns) {
        const ps = this.state.patternScores.find((s) => s.patternId === patternId);
        if (ps) {
          ps.errorCount++;
        }
      }

      // Record error
      this.state.errorHistory.push({
        wordId,
        typed,
        target: word.word,
        detectedPatterns,
        date: now,
      });

      // Reset consecutive correct count
      this.consecutiveCorrect.set(wordId, 0);

      // Remove from mastered if it was there
      this.state.masteredWords = this.state.masteredWords.filter((id) => id !== wordId);
    } else {
      const prev = this.consecutiveCorrect.get(wordId) ?? 0;
      const newCount = prev + 1;
      this.consecutiveCorrect.set(wordId, newCount);

      // Mark as mastered if consistently correct
      if (newCount >= MASTERY_STREAK && !this.state.masteredWords.includes(wordId)) {
        this.state.masteredWords.push(wordId);
      }
    }

    // Recompute all pattern scores
    this._recomputeScores();
  }

  /**
   * Generate next lesson (returns 8-12 words).
   */
  generateLesson(): WordBankEntry[] {
    const lessonSize = Math.min(
      MAX_LESSON_SIZE,
      Math.max(MIN_LESSON_SIZE, this.wordBank.words.length),
    );

    this._recomputeScores();

    // Sort patterns by score descending (weakest first)
    const sortedPatterns = [...this.state.patternScores].sort((a, b) => b.score - a.score);

    // Categorise patterns
    const weakPatterns = sortedPatterns.filter((p) => p.score > 0);
    const moderatePatterns = sortedPatterns.filter(
      (p) => p.totalExposures > 0 && p.score === 0,
    );

    // Unseen words
    const unseenWords = this.wordBank.words.filter(
      (w) => !this.state.seenWords.includes(w.id),
    );

    const selected = new Set<string>(); // word IDs
    const result: WordBankEntry[] = [];

    const addWord = (word: WordBankEntry): boolean => {
      if (selected.has(word.id)) return false;
      selected.add(word.id);
      result.push(word);
      return true;
    };

    // Calculate target counts
    const weakCount = Math.ceil(lessonSize * 0.5);
    const moderateCount = Math.ceil(lessonSize * 0.3);
    const unseenCount = lessonSize - weakCount - moderateCount;

    // 1. Select words from weak patterns (50%)
    this._selectWordsForPatterns(weakPatterns, weakCount, addWord);

    // 2. Select words from moderate patterns (30%)
    this._selectWordsForPatterns(moderatePatterns, moderateCount, addWord);

    // 3. Select unseen words (20%)
    const shuffledUnseen = this._shuffle([...unseenWords]);
    for (const word of shuffledUnseen) {
      if (result.length >= weakCount + moderateCount + unseenCount) break;
      addWord(word);
    }

    // Fill remaining slots if needed
    if (result.length < MIN_LESSON_SIZE) {
      const remaining = this._shuffle([...this.wordBank.words]);
      for (const word of remaining) {
        if (result.length >= MIN_LESSON_SIZE) break;
        addWord(word);
      }
    }

    // Trim to max size
    const finalWords = result.slice(0, MAX_LESSON_SIZE);

    // Shuffle the final list
    return this._shuffle(finalWords);
  }

  /**
   * Get current pattern scores (for UI display).
   */
  getPatternScores(): PatternScore[] {
    this._recomputeScores();
    return [...this.state.patternScores];
  }

  /**
   * Get adaptive state for persistence.
   */
  getState(): AdaptiveState {
    return JSON.parse(JSON.stringify(this.state)) as AdaptiveState;
  }

  /**
   * Increment total lessons completed.
   */
  completedLesson(): void {
    this.state.totalLessonsCompleted++;
  }

  // --- Private helpers ---

  private _recomputeScores(): void {
    for (const ps of this.state.patternScores) {
      ps.score = ps.errorCount / (ps.totalExposures + SMOOTHING_FACTOR);
    }
  }

  private _selectWordsForPatterns(
    patterns: PatternScore[],
    count: number,
    addWord: (w: WordBankEntry) => boolean,
  ): void {
    let added = 0;
    const now = Date.now();

    for (const pattern of patterns) {
      if (added >= count) break;

      // Find words matching this pattern
      let candidates = this.wordBank.words.filter((w) =>
        w.patterns.includes(pattern.patternId),
      );

      // Boost words not seen in 7+ days (spaced repetition)
      candidates = candidates.sort((a, b) => {
        const aBoost = this._getSpacedRepetitionBoost(a.id, now);
        const bBoost = this._getSpacedRepetitionBoost(b.id, now);
        // Higher boost = should appear first
        return bBoost - aBoost;
      });

      // Reduce probability of mastered words
      candidates = candidates.sort((a, b) => {
        const aMastered = this.state.masteredWords.includes(a.id) ? 1 : 0;
        const bMastered = this.state.masteredWords.includes(b.id) ? 1 : 0;
        return aMastered - bMastered;
      });

      for (const word of candidates) {
        if (added >= count) break;
        if (addWord(word)) {
          added++;
        }
      }
    }
  }

  private _getSpacedRepetitionBoost(wordId: string, now: number): number {
    // Find the most recent error or exposure for this word
    const errors = this.state.errorHistory.filter((e) => e.wordId === wordId);
    if (errors.length === 0) return 0;

    const lastError = errors[errors.length - 1];
    const daysSince = (now - new Date(lastError.date).getTime()) / (1000 * 60 * 60 * 24);

    return daysSince >= SPACED_REPETITION_DAYS ? 1 : 0;
  }

  private _rebuildConsecutiveCorrect(): void {
    // Walk through error history to determine consecutive correct streaks
    // A word is "correct" if it doesn't appear in error history after its last error
    for (const word of this.wordBank.words) {
      const errors = this.state.errorHistory.filter((e) => e.wordId === word.id);
      if (errors.length === 0 && this.state.seenWords.includes(word.id)) {
        // Seen but never errored — assume mastered
        this.consecutiveCorrect.set(word.id, MASTERY_STREAK);
      } else if (errors.length > 0) {
        this.consecutiveCorrect.set(word.id, 0);
      }
    }
  }

  private _shuffle<T>(array: T[]): T[] {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
}
