import { describe, it, expect, beforeEach } from 'vitest';
import { AdaptiveEngine } from '../src/services/AdaptiveEngine';
import type { WordBank, AdaptiveState } from '../src/shared/types';

function makeWordBank(count: number = 20): WordBank {
  const patterns = [
    { id: 'double-c', name: 'Double C', description: 'Words with double c', category: 'double-letters' },
    { id: 'double-m', name: 'Double M', description: 'Words with double m', category: 'double-letters' },
    { id: 'silent-h', name: 'Silent H', description: 'Words with silent h', category: 'silent-letters' },
    { id: 'ie-ei-swap', name: 'IE/EI', description: 'IE/EI confusion', category: 'vowel-confusion' },
    { id: 'schwa-vowel', name: 'Schwa', description: 'Unstressed vowels', category: 'vowel-confusion' },
  ];

  const words = Array.from({ length: count }, (_, i) => ({
    id: `w-${i}`,
    word: `word${i}`,
    contextSentence: `This is word ${i}.`,
    patterns: [patterns[i % patterns.length].id],
  }));

  return { words, patterns };
}

function emptyState(): AdaptiveState {
  return {
    patternScores: [],
    errorHistory: [],
    masteredWords: [],
    seenWords: [],
    totalLessonsCompleted: 0,
  };
}

describe('AdaptiveEngine', () => {
  let wordBank: WordBank;
  let engine: AdaptiveEngine;

  beforeEach(() => {
    wordBank = makeWordBank(20);
    engine = new AdaptiveEngine(wordBank, emptyState());
  });

  describe('constructor', () => {
    it('initialises pattern scores for all patterns in word bank', () => {
      const scores = engine.getPatternScores();
      expect(scores.length).toBe(wordBank.patterns.length);
      for (const pattern of wordBank.patterns) {
        expect(scores.find((s) => s.patternId === pattern.id)).toBeDefined();
      }
    });

    it('all initial scores are zero', () => {
      const scores = engine.getPatternScores();
      for (const s of scores) {
        expect(s.score).toBe(0);
        expect(s.errorCount).toBe(0);
        expect(s.totalExposures).toBe(0);
      }
    });
  });

  describe('recordAttempt', () => {
    it('adds word to seenWords on first attempt', () => {
      engine.recordAttempt('w-0', 'word0', true);
      const state = engine.getState();
      expect(state.seenWords).toContain('w-0');
    });

    it('increments totalExposures for word patterns on correct attempt', () => {
      engine.recordAttempt('w-0', 'word0', true);
      const scores = engine.getPatternScores();
      const patternId = wordBank.words[0].patterns[0];
      const ps = scores.find((s) => s.patternId === patternId)!;
      expect(ps.totalExposures).toBe(1);
      expect(ps.errorCount).toBe(0);
    });

    it('increments errorCount on incorrect attempt', () => {
      engine.recordAttempt('w-0', 'wrong', false);
      const scores = engine.getPatternScores();
      const patternId = wordBank.words[0].patterns[0];
      const ps = scores.find((s) => s.patternId === patternId)!;
      expect(ps.totalExposures).toBe(1);
      expect(ps.errorCount).toBeGreaterThan(0);
    });

    it('adds to error history on incorrect attempt', () => {
      engine.recordAttempt('w-0', 'wrong', false);
      const state = engine.getState();
      expect(state.errorHistory.length).toBe(1);
      expect(state.errorHistory[0].wordId).toBe('w-0');
      expect(state.errorHistory[0].typed).toBe('wrong');
    });

    it('does not add to error history on correct attempt', () => {
      engine.recordAttempt('w-0', 'word0', true);
      const state = engine.getState();
      expect(state.errorHistory.length).toBe(0);
    });

    it('marks word as mastered after 3 consecutive correct attempts', () => {
      engine.recordAttempt('w-0', 'word0', true);
      engine.recordAttempt('w-0', 'word0', true);
      engine.recordAttempt('w-0', 'word0', true);
      const state = engine.getState();
      expect(state.masteredWords).toContain('w-0');
    });

    it('does not mark as mastered after only 2 correct attempts', () => {
      engine.recordAttempt('w-0', 'word0', true);
      engine.recordAttempt('w-0', 'word0', true);
      const state = engine.getState();
      expect(state.masteredWords).not.toContain('w-0');
    });

    it('resets mastery on incorrect attempt', () => {
      engine.recordAttempt('w-0', 'word0', true);
      engine.recordAttempt('w-0', 'word0', true);
      engine.recordAttempt('w-0', 'word0', true);
      expect(engine.getState().masteredWords).toContain('w-0');

      engine.recordAttempt('w-0', 'wrong', false);
      expect(engine.getState().masteredWords).not.toContain('w-0');
    });

    it('ignores unknown word IDs', () => {
      engine.recordAttempt('nonexistent', 'test', true);
      const state = engine.getState();
      expect(state.seenWords).not.toContain('nonexistent');
    });
  });

  describe('generateLesson', () => {
    it('returns 8-12 words', () => {
      const lesson = engine.generateLesson();
      expect(lesson.length).toBeGreaterThanOrEqual(8);
      expect(lesson.length).toBeLessThanOrEqual(12);
    });

    it('returns no duplicate words', () => {
      const lesson = engine.generateLesson();
      const ids = lesson.map((w) => w.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('all words come from the word bank', () => {
      const lesson = engine.generateLesson();
      const bankIds = new Set(wordBank.words.map((w) => w.id));
      for (const word of lesson) {
        expect(bankIds.has(word.id)).toBe(true);
      }
    });

    it('includes unseen words when no history exists', () => {
      const lesson = engine.generateLesson();
      // With empty state, all words are unseen, so lesson should contain some
      expect(lesson.length).toBeGreaterThan(0);
    });

    it('prioritises weak patterns after errors are recorded', () => {
      // Record many errors for double-c pattern (words 0, 5, 10, 15)
      for (let i = 0; i < 20; i++) {
        if (wordBank.words[i].patterns.includes('double-c')) {
          engine.recordAttempt(wordBank.words[i].id, 'wrong', false);
          engine.recordAttempt(wordBank.words[i].id, 'wrong', false);
        }
      }

      const lesson = engine.generateLesson();
      const doubleCWords = lesson.filter((w) => w.patterns.includes('double-c'));
      // Should have at least some double-c words due to weak pattern prioritisation
      expect(doubleCWords.length).toBeGreaterThan(0);
    });

    it('works with a small word bank', () => {
      const smallBank = makeWordBank(8);
      const smallEngine = new AdaptiveEngine(smallBank, emptyState());
      const lesson = smallEngine.generateLesson();
      expect(lesson.length).toBe(8);
    });

    it('handles word bank smaller than minimum lesson size', () => {
      const tinyBank: WordBank = {
        words: [
          { id: 'w-1', word: 'cat', contextSentence: 'The cat sat.', patterns: ['double-c'] },
          { id: 'w-2', word: 'dog', contextSentence: 'The dog ran.', patterns: ['double-m'] },
        ],
        patterns: [
          { id: 'double-c', name: 'Double C', description: 'test', category: 'test' },
          { id: 'double-m', name: 'Double M', description: 'test', category: 'test' },
        ],
      };
      const tinyEngine = new AdaptiveEngine(tinyBank, emptyState());
      const lesson = tinyEngine.generateLesson();
      // Should return all available words (2), not crash
      expect(lesson.length).toBe(2);
    });
  });

  describe('getPatternScores', () => {
    it('computes score using smoothing factor', () => {
      // score = errorCount / (totalExposures + 5)
      engine.recordAttempt('w-0', 'wrong', false);
      const scores = engine.getPatternScores();
      const patternId = wordBank.words[0].patterns[0];
      const ps = scores.find((s) => s.patternId === patternId)!;
      // 1 error, 1 exposure: score = 1 / (1 + 5) = 0.1667
      expect(ps.score).toBeCloseTo(1 / 6, 4);
    });

    it('score increases with more errors', () => {
      engine.recordAttempt('w-0', 'wrong', false);
      const score1 = engine.getPatternScores().find(
        (s) => s.patternId === wordBank.words[0].patterns[0],
      )!.score;

      engine.recordAttempt('w-0', 'wrong', false);
      const score2 = engine.getPatternScores().find(
        (s) => s.patternId === wordBank.words[0].patterns[0],
      )!.score;

      expect(score2).toBeGreaterThan(score1);
    });

    it('score decreases as exposures grow without errors', () => {
      engine.recordAttempt('w-0', 'wrong', false);
      const scoreAfterError = engine.getPatternScores().find(
        (s) => s.patternId === wordBank.words[0].patterns[0],
      )!.score;

      // Many correct attempts
      for (let i = 0; i < 10; i++) {
        engine.recordAttempt('w-0', 'word0', true);
      }
      const scoreAfterCorrect = engine.getPatternScores().find(
        (s) => s.patternId === wordBank.words[0].patterns[0],
      )!.score;

      expect(scoreAfterCorrect).toBeLessThan(scoreAfterError);
    });
  });

  describe('getState', () => {
    it('returns a copy of the state', () => {
      const state1 = engine.getState();
      engine.recordAttempt('w-0', 'word0', true);
      const state2 = engine.getState();
      expect(state1.seenWords.length).not.toBe(state2.seenWords.length);
    });
  });

  describe('completedLesson', () => {
    it('increments totalLessonsCompleted', () => {
      expect(engine.getState().totalLessonsCompleted).toBe(0);
      engine.completedLesson();
      expect(engine.getState().totalLessonsCompleted).toBe(1);
      engine.completedLesson();
      expect(engine.getState().totalLessonsCompleted).toBe(2);
    });
  });
});
