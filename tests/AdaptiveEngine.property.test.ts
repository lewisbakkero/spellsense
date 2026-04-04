import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { AdaptiveEngine } from '../src/services/AdaptiveEngine';
import type { WordBank, WordBankEntry, SpellingPattern, AdaptiveState } from '../src/shared/types';

const FIXED_PATTERNS: SpellingPattern[] = [
  { id: 'p-a', name: 'Pattern A', description: 'Test pattern A', category: 'test' },
  { id: 'p-b', name: 'Pattern B', description: 'Test pattern B', category: 'test' },
  { id: 'p-c', name: 'Pattern C', description: 'Test pattern C', category: 'test' },
];

function makeWordBank(wordCount: number): WordBank {
  const words: WordBankEntry[] = Array.from({ length: wordCount }, (_, i) => ({
    id: `w-${i}`,
    word: `word${i}`,
    contextSentence: `Sentence for word ${i}.`,
    patterns: [FIXED_PATTERNS[i % FIXED_PATTERNS.length].id],
  }));
  return { words, patterns: FIXED_PATTERNS };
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

describe('AdaptiveEngine property tests', () => {
  it('generated lessons always have 8-12 words (or all words if bank is smaller)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 50 }),
        (wordCount) => {
          const bank = makeWordBank(wordCount);
          const engine = new AdaptiveEngine(bank, emptyState());
          const lesson = engine.generateLesson();

          if (wordCount < 8) {
            expect(lesson.length).toBe(wordCount);
          } else {
            expect(lesson.length).toBeGreaterThanOrEqual(8);
            expect(lesson.length).toBeLessThanOrEqual(12);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('no duplicate words in a lesson', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 8, max: 50 }),
        (wordCount) => {
          const bank = makeWordBank(wordCount);
          const engine = new AdaptiveEngine(bank, emptyState());
          const lesson = engine.generateLesson();
          const ids = lesson.map((w) => w.id);
          expect(new Set(ids).size).toBe(ids.length);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('all words come from the word bank', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 8, max: 50 }),
        (wordCount) => {
          const bank = makeWordBank(wordCount);
          const engine = new AdaptiveEngine(bank, emptyState());
          const lesson = engine.generateLesson();
          const bankIds = new Set(bank.words.map((w) => w.id));
          for (const word of lesson) {
            expect(bankIds.has(word.id)).toBe(true);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('weak patterns get more representation than strong ones after errors', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 15, max: 40 }),
        fc.integer({ min: 3, max: 10 }),
        (wordCount, errorCount) => {
          const bank = makeWordBank(wordCount);
          const engine = new AdaptiveEngine(bank, emptyState());

          // Record errors only for pattern p-a
          const paWords = bank.words.filter((w) => w.patterns.includes('p-a'));
          for (let i = 0; i < errorCount; i++) {
            const word = paWords[i % paWords.length];
            engine.recordAttempt(word.id, 'wrong', false);
          }

          // Record correct attempts for pattern p-b
          const pbWords = bank.words.filter((w) => w.patterns.includes('p-b'));
          for (const word of pbWords) {
            engine.recordAttempt(word.id, word.word, true);
          }

          const lesson = engine.generateLesson();
          const paCount = lesson.filter((w) => w.patterns.includes('p-a')).length;
          const pbCount = lesson.filter((w) => w.patterns.includes('p-b')).length;

          // Weak pattern (p-a) should have at least as many words as strong pattern (p-b)
          expect(paCount).toBeGreaterThanOrEqual(pbCount);
        },
      ),
      { numRuns: 50 },
    );
  });

  it('pattern scores are always non-negative', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 8, max: 30 }),
        fc.array(
          fc.record({
            wordIndex: fc.integer({ min: 0, max: 29 }),
            correct: fc.boolean(),
          }),
          { minLength: 0, maxLength: 20 },
        ),
        (wordCount, attempts) => {
          const bank = makeWordBank(wordCount);
          const engine = new AdaptiveEngine(bank, emptyState());

          for (const attempt of attempts) {
            const idx = attempt.wordIndex % wordCount;
            const word = bank.words[idx];
            engine.recordAttempt(word.id, attempt.correct ? word.word : 'wrong', attempt.correct);
          }

          const scores = engine.getPatternScores();
          for (const s of scores) {
            expect(s.score).toBeGreaterThanOrEqual(0);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('totalLessonsCompleted increments correctly', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 20 }),
        (lessonCount) => {
          const bank = makeWordBank(10);
          const engine = new AdaptiveEngine(bank, emptyState());

          for (let i = 0; i < lessonCount; i++) {
            engine.completedLesson();
          }

          expect(engine.getState().totalLessonsCompleted).toBe(lessonCount);
        },
      ),
      { numRuns: 50 },
    );
  });

  it('seenWords grows monotonically with new word attempts', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 8, max: 20 }),
        fc.array(fc.integer({ min: 0, max: 19 }), { minLength: 1, maxLength: 15 }),
        (wordCount, wordIndices) => {
          const bank = makeWordBank(wordCount);
          const engine = new AdaptiveEngine(bank, emptyState());

          let prevSeenCount = 0;
          for (const idx of wordIndices) {
            const word = bank.words[idx % wordCount];
            engine.recordAttempt(word.id, word.word, true);
            const currentSeenCount = engine.getState().seenWords.length;
            expect(currentSeenCount).toBeGreaterThanOrEqual(prevSeenCount);
            prevSeenCount = currentSeenCount;
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
