import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import { LessonEngine } from '../src/services/LessonEngine';
import { WordEntry } from '../src/shared/types';

// --- Mock factories ---

function makeWordList(count: number): WordEntry[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `word-${i}`,
    word: `word${i}`,
    audioFile: `audio/word${i}.mp3`,
    contextSentence: `This is word${i} in a sentence.`,
  }));
}

function createMocks(wordList: WordEntry[]) {
  const curriculum = {
    getModules: vi.fn(),
    getModule: vi.fn(),
    getLessons: vi.fn(),
    getLesson: vi.fn(),
    getWordList: vi.fn().mockReturnValue(wordList),
  } as any;

  const audio = {
    playWord: vi.fn().mockResolvedValue(undefined),
    replayCurrentWord: vi.fn().mockResolvedValue(undefined),
    setVolume: vi.fn(),
    getVolume: vi.fn().mockReturnValue(0.7),
    isAudioAvailable: vi.fn().mockReturnValue(true),
  } as any;

  const progress = {
    recordLessonResult: vi.fn(),
    getModuleProgress: vi.fn(),
    getAllProgress: vi.fn(),
    isModuleUnlocked: vi.fn(),
    getLessonHistory: vi.fn(),
    getAverageAccuracy: vi.fn(),
  } as any;

  const session = {
    saveSession: vi.fn(),
    loadSession: vi.fn(),
    clearSession: vi.fn(),
    hasActiveSession: vi.fn(),
  } as any;

  return { curriculum, audio, progress, session };
}

// Feature: ttrs-spelling-app, Property 3: Lesson advancement on correct answer
describe('Property 3: Lesson advancement on correct answer', () => {
  /**
   * Validates: Requirements 2.6
   *
   * For any lesson with N words, when the learner submits a correct answer
   * for word at index I (where I < N-1), the current word index should
   * advance to I+1. When I equals N-1, the lesson should be marked complete.
   */

  it('correct answer at index I < N-1 advances current word to index I+1', () => {
    fc.assert(
      fc.asyncProperty(
        // N: number of words in the lesson (2-20, matching curriculum constraints)
        fc.integer({ min: 2, max: 20 }),
        // I: index of the word to submit correctly (0 to N-2, i.e. not the last word)
        fc.integer({ min: 0, max: 18 }),
        async (n, rawI) => {
          // Ensure I < N-1
          const i = rawI % (n - 1);

          const wordList = makeWordList(n);
          const { curriculum, audio, progress, session } = createMocks(wordList);
          const engine = new LessonEngine(curriculum, audio, progress, session);

          await engine.beginLesson('lesson-test');

          // Advance to index I by submitting correct answers for words 0..I-1
          for (let idx = 0; idx < i; idx++) {
            engine.submitWord(wordList[idx].word);
          }

          // Verify we're at index I
          expect(engine.getCurrentWord()).toEqual(wordList[i]);

          // Submit correct answer for word at index I
          const result = engine.submitWord(wordList[i].word);
          expect(result.correct).toBe(true);

          // Current word should now be at index I+1
          expect(engine.getCurrentWord()).toEqual(wordList[i + 1]);
          // Lesson should NOT be complete
          expect(engine.isLessonComplete()).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('correct answer at index N-1 (last word) marks lesson complete', () => {
    fc.assert(
      fc.asyncProperty(
        // N: number of words in the lesson (1-20)
        fc.integer({ min: 1, max: 20 }),
        async (n) => {
          const wordList = makeWordList(n);
          const { curriculum, audio, progress, session } = createMocks(wordList);
          const engine = new LessonEngine(curriculum, audio, progress, session);

          await engine.beginLesson('lesson-test');

          // Submit correct answers for all words
          for (let idx = 0; idx < n; idx++) {
            engine.submitWord(wordList[idx].word);
          }

          // Lesson should be marked complete
          expect(engine.isLessonComplete()).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});
