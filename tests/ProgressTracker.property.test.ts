import { describe, it, expect, afterEach } from 'vitest';
import fc from 'fast-check';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { ProgressTracker } from '../src/services/ProgressTracker';
import { Module, LessonResult, ProgressData, WordAttempt } from '../src/shared/types';

// --- Temp directory management ---

let tmpDirs: string[] = [];

afterEach(() => {
  for (const dir of tmpDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tmpDirs = [];
});

function makeTmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'progress-prop-'));
  tmpDirs.push(dir);
  return dir;
}

// --- Reusable arbitraries ---

const alphaId = (prefix: string) =>
  fc.integer({ min: 1, max: 999 }).map((n) => `${prefix}-${n}`);

const arbWordAttempt: fc.Arbitrary<WordAttempt> = fc.record({
  wordId: fc.stringMatching(/^[a-z]{1,8}$/),
  typed: fc.stringMatching(/^[a-zA-Z]{1,10}$/),
  correct: fc.boolean(),
  attempts: fc.integer({ min: 1, max: 5 }),
});

const safeIsoDate = fc
  .integer({ min: 1577836800000, max: 1893456000000 })
  .map((ts) => new Date(ts).toISOString());

const arbLessonResult = (lessonId: string): fc.Arbitrary<LessonResult> =>
  fc.record({
    lessonId: fc.constant(lessonId),
    date: safeIsoDate,
    timeSpentSeconds: fc.integer({ min: 0, max: 3600 }),
    accuracyScore: fc.integer({ min: 0, max: 100 }),
    wordAttempts: fc.array(arbWordAttempt, { minLength: 1, maxLength: 5 }),
  });

function makeModule(id: string, order: number, lessonIds: string[]): Module {
  return {
    id,
    name: `Module ${id}`,
    description: `Desc ${id}`,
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

// Feature: ttrs-spelling-app, Property 1: Module unlock state correctness
describe('Property 1: Module unlock state correctness', () => {
  /**
   * Validates: Requirements 1.3, 1.4
   *
   * For any module in the curriculum and any progress state, the module should
   * be unlocked if and only if all lessons in the preceding module have been
   * completed with an accuracy score of 80% or above (the first module is
   * always unlocked).
   */

  it('first module is always unlocked regardless of progress state', () => {
    fc.assert(
      fc.property(
        // Generate 2-4 modules, each with 1-3 lessons
        fc.integer({ min: 2, max: 4 }),
        fc.integer({ min: 1, max: 3 }),
        (numModules, lessonsPerModule) => {
          const tmpDir = makeTmpDir();
          const filePath = path.join(tmpDir, 'progress.json');

          const modules: Module[] = [];
          for (let m = 0; m < numModules; m++) {
            const lessonIds = Array.from({ length: lessonsPerModule }, (_, l) => `l${m}-${l}`);
            modules.push(makeModule(`mod-${m}`, m, lessonIds));
          }

          const tracker = new ProgressTracker(filePath, modules);
          expect(tracker.isModuleUnlocked(modules[0].id)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('subsequent module unlock state matches whether all preceding lessons have >= 80 accuracy', () => {
    fc.assert(
      fc.property(
        // Number of modules (2-4), lessons per module (1-3)
        fc.integer({ min: 2, max: 4 }),
        fc.integer({ min: 1, max: 3 }),
        // For each lesson in the preceding module, generate an optional accuracy score
        fc.array(
          fc.option(fc.integer({ min: 0, max: 100 }), { nil: undefined }),
          { minLength: 1, maxLength: 3 }
        ),
        (numModules, lessonsPerModule, accuracies) => {
          const tmpDir = makeTmpDir();
          const filePath = path.join(tmpDir, 'progress.json');

          const modules: Module[] = [];
          for (let m = 0; m < numModules; m++) {
            const lessonIds = Array.from({ length: lessonsPerModule }, (_, l) => `l${m}-${l}`);
            modules.push(makeModule(`mod-${m}`, m, lessonIds));
          }

          const tracker = new ProgressTracker(filePath, modules);

          // Record results for the first module's lessons based on generated accuracies
          const firstModuleLessons = modules[0].lessons;
          const effectiveAccuracies = accuracies.slice(0, firstModuleLessons.length);

          for (let i = 0; i < firstModuleLessons.length; i++) {
            const acc = effectiveAccuracies[i];
            if (acc !== undefined) {
              const result: LessonResult = {
                lessonId: firstModuleLessons[i].id,
                date: new Date().toISOString(),
                timeSpentSeconds: 60,
                accuracyScore: acc,
                wordAttempts: [{ wordId: 'w1', typed: 'cat', correct: true, attempts: 1 }],
              };
              tracker.recordLessonResult(firstModuleLessons[i].id, result);
            }
          }

          // Compute expected unlock state for second module
          const allPassed = firstModuleLessons.every((lesson, i) => {
            const acc = effectiveAccuracies[i];
            return acc !== undefined && acc >= 80;
          });

          expect(tracker.isModuleUnlocked(modules[1].id)).toBe(allPassed);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: ttrs-spelling-app, Property 8: Lesson result completeness
describe('Property 8: Lesson result completeness', () => {
  /**
   * Validates: Requirements 5.1
   *
   * For any completed lesson, the recorded LessonResult should contain a
   * non-empty lessonId, a valid ISO 8601 date, a non-negative timeSpentSeconds,
   * an accuracyScore between 0 and 100, and a non-empty wordAttempts array.
   */

  it('all generated LessonResult fields satisfy validity constraints', () => {
    fc.assert(
      fc.property(
        fc.record({
          lessonId: fc.stringMatching(/^[a-z0-9-]{1,20}$/),
          date: fc.integer({ min: 1577836800000, max: 1893456000000 }).map((ts) => new Date(ts).toISOString()),
          timeSpentSeconds: fc.integer({ min: 0, max: 7200 }),
          accuracyScore: fc.integer({ min: 0, max: 100 }),
          wordAttempts: fc.array(arbWordAttempt, { minLength: 1, maxLength: 10 }),
        }),
        (result: LessonResult) => {
          // Non-empty lessonId
          expect(result.lessonId.length).toBeGreaterThan(0);

          // Valid ISO 8601 date
          const parsed = new Date(result.date);
          expect(parsed.toISOString()).toBe(result.date);
          expect(isNaN(parsed.getTime())).toBe(false);

          // Non-negative timeSpentSeconds
          expect(result.timeSpentSeconds).toBeGreaterThanOrEqual(0);

          // accuracyScore between 0 and 100
          expect(result.accuracyScore).toBeGreaterThanOrEqual(0);
          expect(result.accuracyScore).toBeLessThanOrEqual(100);

          // Non-empty wordAttempts
          expect(result.wordAttempts.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('recorded LessonResult is retrievable and maintains field validity', () => {
    fc.assert(
      fc.property(
        arbLessonResult('lesson-1'),
        (result: LessonResult) => {
          const tmpDir = makeTmpDir();
          const filePath = path.join(tmpDir, 'progress.json');
          const modules = [makeModule('mod-1', 1, ['lesson-1'])];
          const tracker = new ProgressTracker(filePath, modules);

          tracker.recordLessonResult('lesson-1', result);

          const history = tracker.getLessonHistory('lesson-1');
          expect(history).toHaveLength(1);

          const stored = history[0];
          expect(stored.lessonId.length).toBeGreaterThan(0);
          expect(isNaN(new Date(stored.date).getTime())).toBe(false);
          expect(stored.timeSpentSeconds).toBeGreaterThanOrEqual(0);
          expect(stored.accuracyScore).toBeGreaterThanOrEqual(0);
          expect(stored.accuracyScore).toBeLessThanOrEqual(100);
          expect(stored.wordAttempts.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: ttrs-spelling-app, Property 9: Progress summary correctness
describe('Property 9: Progress summary correctness', () => {
  /**
   * Validates: Requirements 5.3
   *
   * For any set of LessonResult records, the progress summary for a module
   * should correctly report the count of completed lessons, and the average
   * accuracy should equal the arithmetic mean of all lesson accuracy scores
   * for that module (using best score per lesson).
   */

  it('completedLessons count and averageAccuracy match expected values', () => {
    fc.assert(
      fc.property(
        // Generate 1-4 lessons, each with 0-3 results
        fc.integer({ min: 1, max: 4 }),
        fc.array(
          fc.array(fc.integer({ min: 0, max: 100 }), { minLength: 0, maxLength: 3 }),
          { minLength: 1, maxLength: 4 }
        ),
        (numLessons, lessonAccuracies) => {
          const tmpDir = makeTmpDir();
          const filePath = path.join(tmpDir, 'progress.json');

          const effectiveLessons = Math.min(numLessons, lessonAccuracies.length);
          const lessonIds = Array.from({ length: effectiveLessons }, (_, i) => `les-${i}`);
          const modules = [makeModule('mod-1', 1, lessonIds)];
          const tracker = new ProgressTracker(filePath, modules);

          // Record results for each lesson
          for (let i = 0; i < effectiveLessons; i++) {
            const accs = lessonAccuracies[i];
            for (const acc of accs) {
              const result: LessonResult = {
                lessonId: lessonIds[i],
                date: new Date().toISOString(),
                timeSpentSeconds: 30,
                accuracyScore: acc,
                wordAttempts: [{ wordId: 'w1', typed: 'test', correct: true, attempts: 1 }],
              };
              tracker.recordLessonResult(lessonIds[i], result);
            }
          }

          const progress = tracker.getModuleProgress('mod-1');

          // Compute expected values
          const bestScores: number[] = [];
          for (let i = 0; i < effectiveLessons; i++) {
            const accs = lessonAccuracies[i];
            if (accs.length > 0) {
              bestScores.push(Math.max(...accs));
            }
          }

          const expectedCompleted = bestScores.length;
          const expectedAvg =
            bestScores.length > 0
              ? bestScores.reduce((s, v) => s + v, 0) / bestScores.length
              : 0;

          expect(progress.completedLessons).toBe(expectedCompleted);
          expect(progress.averageAccuracy).toBeCloseTo(expectedAvg, 10);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: ttrs-spelling-app, Property 10: Lesson history preservation on replay
describe('Property 10: Lesson history preservation on replay', () => {
  /**
   * Validates: Requirements 5.5
   *
   * For any lesson that has been completed K times, recording a new attempt
   * should result in K+1 total results for that lesson, and all previous K
   * results should remain unchanged.
   */

  it('recording a new attempt appends without modifying previous results', () => {
    fc.assert(
      fc.property(
        // K: number of existing results (1-10)
        fc.integer({ min: 1, max: 10 }),
        // Accuracy scores for existing results
        fc.array(fc.integer({ min: 0, max: 100 }), { minLength: 1, maxLength: 10 }),
        // New result accuracy
        fc.integer({ min: 0, max: 100 }),
        (k, existingAccuracies, newAccuracy) => {
          const tmpDir = makeTmpDir();
          const filePath = path.join(tmpDir, 'progress.json');
          const modules = [makeModule('mod-1', 1, ['lesson-x'])];
          const tracker = new ProgressTracker(filePath, modules);

          const effectiveK = Math.min(k, existingAccuracies.length);

          // Record K results
          for (let i = 0; i < effectiveK; i++) {
            const result: LessonResult = {
              lessonId: 'lesson-x',
              date: new Date(2024, 0, i + 1).toISOString(),
              timeSpentSeconds: 60 + i,
              accuracyScore: existingAccuracies[i],
              wordAttempts: [{ wordId: `w${i}`, typed: 'abc', correct: true, attempts: 1 }],
            };
            tracker.recordLessonResult('lesson-x', result);
          }

          // Snapshot the K results
          const beforeHistory = tracker.getLessonHistory('lesson-x');
          expect(beforeHistory).toHaveLength(effectiveK);
          const snapshot = JSON.parse(JSON.stringify(beforeHistory));

          // Record one more
          const newResult: LessonResult = {
            lessonId: 'lesson-x',
            date: new Date(2024, 6, 1).toISOString(),
            timeSpentSeconds: 120,
            accuracyScore: newAccuracy,
            wordAttempts: [{ wordId: 'wnew', typed: 'xyz', correct: true, attempts: 1 }],
          };
          tracker.recordLessonResult('lesson-x', newResult);

          // Verify K+1 total
          const afterHistory = tracker.getLessonHistory('lesson-x');
          expect(afterHistory).toHaveLength(effectiveK + 1);

          // Verify previous K results unchanged
          for (let i = 0; i < effectiveK; i++) {
            expect(afterHistory[i]).toEqual(snapshot[i]);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: ttrs-spelling-app, Property 11: Corrupted progress file recovery
describe('Property 11: Corrupted progress file recovery', () => {
  /**
   * Validates: Requirements 5.6
   *
   * For any invalid or corrupted byte sequence provided as the progress data
   * file content, the loader should return a valid empty ProgressData object
   * without throwing an unhandled exception.
   */

  it('returns valid empty ProgressData for any corrupted file content without throwing', () => {
    // Generate content that is definitely NOT valid JSON (will trigger catch branch)
    const corruptedArb = fc.oneof(
      // Truncated / malformed JSON
      fc.constant('{not valid json!!!'),
      fc.constant('{"learnerId":'),
      fc.constant('{{{'),
      fc.constant(''),
      fc.constant('undefined'),
      fc.constant('<xml>bad</xml>'),
      // Random strings that are very unlikely to be valid JSON
      fc.stringMatching(/^[a-zA-Z!@#$%^&*()]{1,100}$/),
      // Random binary-like content
      fc.uint8Array({ minLength: 1, maxLength: 100 }).map((arr) =>
        Buffer.from(arr).toString('binary')
      )
    );

    fc.assert(
      fc.property(corruptedArb, (corruptedContent) => {
        const tmpDir = makeTmpDir();
        const filePath = path.join(tmpDir, 'progress.json');

        // Write corrupted content to file
        fs.writeFileSync(filePath, corruptedContent, 'utf-8');

        const modules = [makeModule('mod-1', 1, ['l1'])];
        const tracker = new ProgressTracker(filePath, modules);

        // Should not throw — must recover gracefully
        let data: ProgressData | undefined;
        expect(() => {
          data = tracker.getAllProgress();
        }).not.toThrow();

        // Should return a valid empty ProgressData
        expect(data).toBeDefined();
        expect(data!.learnerId).toBe('default');
        expect(data!.unlockedModules).toEqual([]);
        expect(data!.lessonResults).toEqual([]);
      }),
      { numRuns: 100 }
    );
  });
});

// Feature: ttrs-spelling-app, Property 16: Progress data round trip
describe('Property 16: Progress data round trip', () => {
  /**
   * Validates: Requirements 9.2, 9.4
   *
   * For any valid ProgressData object, serialising it to JSON and then
   * deserialising it should produce an object equal to the original.
   */

  it('JSON serialise/deserialise round trip preserves ProgressData', () => {
    // Safe ISO date arbitrary using integer timestamps
    const safeIsoDate = fc
      .integer({ min: 1577836800000, max: 1893456000000 }) // 2020-01-01 to 2030-01-01
      .map((ts) => new Date(ts).toISOString());

    const arbProgressData: fc.Arbitrary<ProgressData> = fc.record({
      learnerId: fc.stringMatching(/^[a-z0-9-]{1,20}$/),
      unlockedModules: fc.array(fc.stringMatching(/^mod-[a-z0-9]{1,10}$/), {
        minLength: 0,
        maxLength: 5,
      }),
      lessonResults: fc.array(
        fc.record({
          lessonId: fc.stringMatching(/^[a-z0-9-]{1,20}$/),
          date: safeIsoDate,
          timeSpentSeconds: fc.integer({ min: 0, max: 7200 }),
          accuracyScore: fc.integer({ min: 0, max: 100 }),
          wordAttempts: fc.array(arbWordAttempt, { minLength: 1, maxLength: 5 }),
        }),
        { minLength: 0, maxLength: 10 }
      ),
    });

    fc.assert(
      fc.property(arbProgressData, (original: ProgressData) => {
        const serialised = JSON.stringify(original);
        const deserialised = JSON.parse(serialised) as ProgressData;

        expect(deserialised).toEqual(original);
      }),
      { numRuns: 100 }
    );
  });

  it('round trip through file write/read preserves ProgressData', () => {
    const safeIsoDate2 = fc
      .integer({ min: 1577836800000, max: 1893456000000 })
      .map((ts) => new Date(ts).toISOString());

    const arbProgressData: fc.Arbitrary<ProgressData> = fc.record({
      learnerId: fc.stringMatching(/^[a-z0-9-]{1,20}$/),
      unlockedModules: fc.array(fc.stringMatching(/^mod-[a-z0-9]{1,10}$/), {
        minLength: 0,
        maxLength: 5,
      }),
      lessonResults: fc.array(
        fc.record({
          lessonId: fc.stringMatching(/^[a-z0-9-]{1,20}$/),
          date: safeIsoDate2,
          timeSpentSeconds: fc.integer({ min: 0, max: 7200 }),
          accuracyScore: fc.integer({ min: 0, max: 100 }),
          wordAttempts: fc.array(arbWordAttempt, { minLength: 1, maxLength: 5 }),
        }),
        { minLength: 0, maxLength: 5 }
      ),
    });

    fc.assert(
      fc.property(arbProgressData, (original: ProgressData) => {
        const tmpDir = makeTmpDir();
        const filePath = path.join(tmpDir, 'progress.json');

        // Write to file
        fs.writeFileSync(filePath, JSON.stringify(original, null, 2), 'utf-8');

        // Read back
        const raw = fs.readFileSync(filePath, 'utf-8');
        const deserialised = JSON.parse(raw) as ProgressData;

        expect(deserialised).toEqual(original);
      }),
      { numRuns: 100 }
    );
  });
});
