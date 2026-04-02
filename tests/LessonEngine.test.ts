import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LessonEngine } from '../src/services/LessonEngine';
import { WordEntry } from '../src/shared/types';

// --- Mock dependencies ---

function makeWordList(count: number): WordEntry[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `word-${i}`,
    word: `word${i}`,
    audioFile: `audio/word${i}.mp3`,
    contextSentence: `This is word${i} in a sentence.`,
  }));
}

function createMockCurriculumService(wordList: WordEntry[]) {
  return {
    getModules: vi.fn(),
    getModule: vi.fn(),
    getLessons: vi.fn(),
    getLesson: vi.fn(),
    getWordList: vi.fn().mockReturnValue(wordList),
  } as any;
}

function createMockAudioManager() {
  return {
    playWord: vi.fn().mockResolvedValue(undefined),
    replayCurrentWord: vi.fn().mockResolvedValue(undefined),
    setVolume: vi.fn(),
    getVolume: vi.fn().mockReturnValue(0.7),
    isAudioAvailable: vi.fn().mockReturnValue(true),
  } as any;
}

function createMockProgressTracker() {
  return {
    recordLessonResult: vi.fn(),
    getModuleProgress: vi.fn(),
    getAllProgress: vi.fn(),
    isModuleUnlocked: vi.fn(),
    getLessonHistory: vi.fn(),
    getAverageAccuracy: vi.fn(),
  } as any;
}

function createMockSessionManager() {
  return {
    saveSession: vi.fn(),
    loadSession: vi.fn(),
    clearSession: vi.fn(),
    hasActiveSession: vi.fn(),
  } as any;
}

describe('LessonEngine', () => {
  let engine: LessonEngine;
  let curriculum: ReturnType<typeof createMockCurriculumService>;
  let audio: ReturnType<typeof createMockAudioManager>;
  let progress: ReturnType<typeof createMockProgressTracker>;
  let session: ReturnType<typeof createMockSessionManager>;
  const wordList = makeWordList(5);

  beforeEach(() => {
    curriculum = createMockCurriculumService(wordList);
    audio = createMockAudioManager();
    progress = createMockProgressTracker();
    session = createMockSessionManager();
    engine = new LessonEngine(curriculum, audio, progress, session);
  });

  describe('beginLesson', () => {
    it('loads word list from curriculum service', async () => {
      await engine.beginLesson('lesson-1');

      expect(curriculum.getWordList).toHaveBeenCalledWith('lesson-1');
    });

    it('plays first word audio', async () => {
      await engine.beginLesson('lesson-1');

      expect(audio.playWord).toHaveBeenCalledWith('word-0');
    });

    it('resets state so lesson is not complete', async () => {
      await engine.beginLesson('lesson-1');

      expect(engine.isLessonComplete()).toBe(false);
    });

    it('sets current word to first word in list', async () => {
      await engine.beginLesson('lesson-1');

      expect(engine.getCurrentWord()).toEqual(wordList[0]);
    });

    it('does not fail if audio playback fails', async () => {
      audio.playWord.mockRejectedValue(new Error('Audio unavailable'));

      await expect(engine.beginLesson('lesson-1')).resolves.not.toThrow();
      expect(engine.getCurrentWord()).toEqual(wordList[0]);
    });
  });

  describe('getCurrentWord', () => {
    it('returns the current word entry', async () => {
      await engine.beginLesson('lesson-1');

      expect(engine.getCurrentWord()).toEqual(wordList[0]);
    });
  });

  describe('submitWord', () => {
    beforeEach(async () => {
      await engine.beginLesson('lesson-1');
    });

    it('returns correct=true when typed matches target (case-insensitive)', () => {
      const result = engine.submitWord('word0');

      expect(result.correct).toBe(true);
      expect(result.comparison.isMatch).toBe(true);
    });

    it('returns correct=false when typed does not match target', () => {
      const result = engine.submitWord('wrong');

      expect(result.correct).toBe(false);
      expect(result.comparison.isMatch).toBe(false);
    });

    it('advances to next word on correct answer', () => {
      engine.submitWord('word0');

      expect(engine.getCurrentWord()).toEqual(wordList[1]);
    });

    it('does not advance on incorrect answer', () => {
      engine.submitWord('wrong');

      expect(engine.getCurrentWord()).toEqual(wordList[0]);
    });

    it('plays audio for next word on correct answer', () => {
      audio.playWord.mockClear();
      engine.submitWord('word0');

      expect(audio.playWord).toHaveBeenCalledWith('word-1');
    });

    it('saves session state after correct submission', () => {
      engine.submitWord('word0');

      expect(session.saveSession).toHaveBeenCalled();
      const savedState = session.saveSession.mock.calls[0][0];
      expect(savedState.lessonId).toBe('lesson-1');
      expect(savedState.currentWordIndex).toBe(1);
    });

    it('marks lesson complete when last word is answered correctly', () => {
      for (let i = 0; i < wordList.length; i++) {
        engine.submitWord(wordList[i].word);
      }

      expect(engine.isLessonComplete()).toBe(true);
    });

    it('records lesson result via ProgressTracker on completion', () => {
      for (let i = 0; i < wordList.length; i++) {
        engine.submitWord(wordList[i].word);
      }

      expect(progress.recordLessonResult).toHaveBeenCalledWith(
        'lesson-1',
        expect.objectContaining({
          lessonId: 'lesson-1',
          wordAttempts: expect.any(Array),
        })
      );
    });

    it('clears session on lesson completion', () => {
      for (let i = 0; i < wordList.length; i++) {
        engine.submitWord(wordList[i].word);
      }

      expect(session.clearSession).toHaveBeenCalled();
    });

    it('tracks multiple attempts for a word when retrying', () => {
      engine.submitWord('wrong'); // attempt 1 - incorrect
      engine.retryWord();
      const result = engine.submitWord('word0'); // attempt 2 - correct

      expect(result.correct).toBe(true);
      // The recorded attempt should show attempts=2
      const savedState = session.saveSession.mock.calls[0][0];
      expect(savedState.attempts[0].attempts).toBe(2);
    });

    it('case-insensitive match works', () => {
      const result = engine.submitWord('WORD0');

      expect(result.correct).toBe(true);
    });
  });

  describe('retryWord', () => {
    it('allows re-attempt of current word without advancing', async () => {
      await engine.beginLesson('lesson-1');
      engine.submitWord('wrong');
      engine.retryWord();

      expect(engine.getCurrentWord()).toEqual(wordList[0]);
    });
  });

  describe('nextWord', () => {
    beforeEach(async () => {
      await engine.beginLesson('lesson-1');
    });

    it('advances index and returns next word', () => {
      const next = engine.nextWord();

      expect(next).toEqual(wordList[1]);
    });

    it('returns null when at last word', () => {
      // Advance to last word
      for (let i = 0; i < wordList.length - 1; i++) {
        engine.nextWord();
      }

      const result = engine.nextWord();
      expect(result).toBeNull();
    });
  });

  describe('getLessonSummary', () => {
    it('computes summary with correct counts', async () => {
      await engine.beginLesson('lesson-1');

      // Answer all words correctly on first attempt
      for (let i = 0; i < wordList.length; i++) {
        engine.submitWord(wordList[i].word);
      }

      const summary = engine.getLessonSummary();
      expect(summary.lessonId).toBe('lesson-1');
      expect(summary.totalWords).toBe(5);
      expect(summary.correctFirstAttempt).toBe(5);
      expect(summary.accuracyScore).toBe(100);
      expect(summary.timeSpentSeconds).toBeGreaterThanOrEqual(0);
    });

    it('accuracy reflects first-attempt correctness', async () => {
      await engine.beginLesson('lesson-1');

      // First word: incorrect then correct (not first attempt)
      engine.submitWord('wrong');
      engine.retryWord();
      engine.submitWord('word0');

      // Remaining words: correct on first attempt
      for (let i = 1; i < wordList.length; i++) {
        engine.submitWord(wordList[i].word);
      }

      const summary = engine.getLessonSummary();
      expect(summary.correctFirstAttempt).toBe(4);
      // 4 out of 5 = 80%
      expect(summary.accuracyScore).toBe(80);
    });
  });

  describe('isLessonComplete', () => {
    it('returns false before lesson starts', () => {
      expect(engine.isLessonComplete()).toBe(false);
    });

    it('returns false mid-lesson', async () => {
      await engine.beginLesson('lesson-1');
      engine.submitWord('word0');

      expect(engine.isLessonComplete()).toBe(false);
    });

    it('returns true when all words completed', async () => {
      await engine.beginLesson('lesson-1');
      for (let i = 0; i < wordList.length; i++) {
        engine.submitWord(wordList[i].word);
      }

      expect(engine.isLessonComplete()).toBe(true);
    });
  });
});
