import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { ProgressTracker } from '../src/services/ProgressTracker';
import { Module, LessonResult } from '../src/shared/types';

// Helper to create a minimal Module
function makeModule(id: string, order: number, lessonIds: string[]): Module {
  return {
    id,
    name: `Module ${id}`,
    description: `Description for ${id}`,
    order,
    phonicsPattern: 'CVC',
    lessons: lessonIds.map((lid, i) => ({
      id: lid,
      moduleId: id,
      name: `Lesson ${lid}`,
      order: i + 1,
      words: [],
    })),
  };
}

// Helper to create a LessonResult
function makeResult(lessonId: string, accuracy: number): LessonResult {
  return {
    lessonId,
    date: new Date().toISOString(),
    timeSpentSeconds: 60,
    accuracyScore: accuracy,
    wordAttempts: [{ wordId: 'w1', typed: 'cat', correct: true, attempts: 1 }],
  };
}

describe('ProgressTracker', () => {
  let tmpDir: string;
  let progressPath: string;
  const modules: Module[] = [
    makeModule('mod-1', 1, ['l1-1', 'l1-2']),
    makeModule('mod-2', 2, ['l2-1', 'l2-2']),
    makeModule('mod-3', 3, ['l3-1']),
  ];

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'progress-test-'));
    progressPath = path.join(tmpDir, 'progress.json');
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  describe('getAllProgress', () => {
    it('returns empty ProgressData when file does not exist', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      const data = tracker.getAllProgress();
      expect(data).toEqual({ learnerId: 'default', unlockedModules: [], lessonResults: [] });
    });

    it('returns stored data from existing file', () => {
      const stored = {
        learnerId: 'default',
        unlockedModules: ['mod-1'],
        lessonResults: [makeResult('l1-1', 90)],
      };
      fs.writeFileSync(progressPath, JSON.stringify(stored, null, 2), 'utf-8');

      const tracker = new ProgressTracker(progressPath, modules);
      const data = tracker.getAllProgress();
      expect(data.lessonResults).toHaveLength(1);
      expect(data.lessonResults[0].lessonId).toBe('l1-1');
    });
  });

  describe('recordLessonResult', () => {
    it('creates file and stores result when file does not exist', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 85));

      expect(fs.existsSync(progressPath)).toBe(true);
      const data = tracker.getAllProgress();
      expect(data.lessonResults).toHaveLength(1);
      expect(data.lessonResults[0].accuracyScore).toBe(85);
    });

    it('appends to existing results', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 70));
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 90));

      const data = tracker.getAllProgress();
      expect(data.lessonResults).toHaveLength(2);
    });
  });

  describe('getLessonHistory', () => {
    it('returns empty array for a lesson with no results', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      expect(tracker.getLessonHistory('l1-1')).toEqual([]);
    });

    it('returns all results for a specific lesson', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 70));
      tracker.recordLessonResult('l1-2', makeResult('l1-2', 80));
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 95));

      const history = tracker.getLessonHistory('l1-1');
      expect(history).toHaveLength(2);
      expect(history[0].accuracyScore).toBe(70);
      expect(history[1].accuracyScore).toBe(95);
    });

    it('preserves previous results when new ones are added', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 60));
      const before = tracker.getLessonHistory('l1-1');
      expect(before).toHaveLength(1);

      tracker.recordLessonResult('l1-1', makeResult('l1-1', 85));
      const after = tracker.getLessonHistory('l1-1');
      expect(after).toHaveLength(2);
      expect(after[0].accuracyScore).toBe(60); // original preserved
    });
  });

  describe('getModuleProgress', () => {
    it('returns zero progress for unknown module', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      const progress = tracker.getModuleProgress('nonexistent');
      expect(progress.totalLessons).toBe(0);
      expect(progress.completedLessons).toBe(0);
      expect(progress.averageAccuracy).toBe(0);
      expect(progress.isComplete).toBe(false);
    });

    it('returns correct totalLessons for a known module', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      const progress = tracker.getModuleProgress('mod-1');
      expect(progress.totalLessons).toBe(2);
      expect(progress.completedLessons).toBe(0);
    });

    it('counts completed lessons correctly', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 75));

      const progress = tracker.getModuleProgress('mod-1');
      expect(progress.completedLessons).toBe(1);
      expect(progress.isComplete).toBe(false);
    });

    it('marks module complete when all lessons have results', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 90));
      tracker.recordLessonResult('l1-2', makeResult('l1-2', 85));

      const progress = tracker.getModuleProgress('mod-1');
      expect(progress.completedLessons).toBe(2);
      expect(progress.isComplete).toBe(true);
    });

    it('computes averageAccuracy as mean of best scores per lesson', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      // l1-1: two attempts, best is 90
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 70));
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 90));
      // l1-2: one attempt at 80
      tracker.recordLessonResult('l1-2', makeResult('l1-2', 80));

      const progress = tracker.getModuleProgress('mod-1');
      // average of best scores: (90 + 80) / 2 = 85
      expect(progress.averageAccuracy).toBe(85);
    });
  });

  describe('getAverageAccuracy', () => {
    it('returns 0 for module with no results', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      expect(tracker.getAverageAccuracy('mod-1')).toBe(0);
    });

    it('returns correct average', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 100));
      tracker.recordLessonResult('l1-2', makeResult('l1-2', 60));

      // (100 + 60) / 2 = 80
      expect(tracker.getAverageAccuracy('mod-1')).toBe(80);
    });
  });

  describe('isModuleUnlocked', () => {
    it('first module is always unlocked', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      expect(tracker.isModuleUnlocked('mod-1')).toBe(true);
    });

    it('returns false for unknown module', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      expect(tracker.isModuleUnlocked('nonexistent')).toBe(false);
    });

    it('second module is locked when no results exist', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      expect(tracker.isModuleUnlocked('mod-2')).toBe(false);
    });

    it('second module is locked when preceding lessons not all passed at 80%', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 90));
      // l1-2 has no result
      expect(tracker.isModuleUnlocked('mod-2')).toBe(false);
    });

    it('second module is locked when preceding lesson has only sub-80 results', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 90));
      tracker.recordLessonResult('l1-2', makeResult('l1-2', 79));
      expect(tracker.isModuleUnlocked('mod-2')).toBe(false);
    });

    it('second module unlocked at exactly 80% boundary', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 80));
      tracker.recordLessonResult('l1-2', makeResult('l1-2', 80));
      expect(tracker.isModuleUnlocked('mod-2')).toBe(true);
    });

    it('second module unlocked when all preceding lessons have >= 80%', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 95));
      tracker.recordLessonResult('l1-2', makeResult('l1-2', 85));
      expect(tracker.isModuleUnlocked('mod-2')).toBe(true);
    });

    it('third module requires second module lessons to pass', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      // Pass all of mod-1
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 90));
      tracker.recordLessonResult('l1-2', makeResult('l1-2', 90));
      // mod-2 not yet passed
      expect(tracker.isModuleUnlocked('mod-3')).toBe(false);

      // Pass all of mod-2
      tracker.recordLessonResult('l2-1', makeResult('l2-1', 80));
      tracker.recordLessonResult('l2-2', makeResult('l2-2', 80));
      expect(tracker.isModuleUnlocked('mod-3')).toBe(true);
    });

    it('unlocks when a later attempt passes even if first attempt failed', () => {
      const tracker = new ProgressTracker(progressPath, modules);
      tracker.recordLessonResult('l1-1', makeResult('l1-1', 50)); // fail
      tracker.recordLessonResult('l1-2', makeResult('l1-2', 90));
      expect(tracker.isModuleUnlocked('mod-2')).toBe(false);

      tracker.recordLessonResult('l1-1', makeResult('l1-1', 85)); // retry passes
      expect(tracker.isModuleUnlocked('mod-2')).toBe(true);
    });
  });

  describe('corrupted JSON handling', () => {
    it('returns empty ProgressData on corrupted file', () => {
      fs.writeFileSync(progressPath, '{not valid json!!!', 'utf-8');

      const tracker = new ProgressTracker(progressPath, modules);
      const data = tracker.getAllProgress();
      expect(data).toEqual({ learnerId: 'default', unlockedModules: [], lessonResults: [] });
    });

    it('creates a backup file on corruption', () => {
      fs.writeFileSync(progressPath, 'corrupted data here', 'utf-8');

      const tracker = new ProgressTracker(progressPath, modules);
      tracker.getAllProgress();

      expect(fs.existsSync(progressPath + '.bak')).toBe(true);
      expect(fs.readFileSync(progressPath + '.bak', 'utf-8')).toBe('corrupted data here');
    });

    it('logs a warning on corrupted file', () => {
      fs.writeFileSync(progressPath, '!!!', 'utf-8');
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const tracker = new ProgressTracker(progressPath, modules);
      tracker.getAllProgress();

      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('corrupted'));
      warnSpy.mockRestore();
    });
  });
});
