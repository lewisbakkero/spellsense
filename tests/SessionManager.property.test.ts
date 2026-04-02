import { describe, it, expect, afterEach } from 'vitest';
import fc from 'fast-check';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { SessionManager } from '../src/services/SessionManager';
import { SessionState, WordAttempt } from '../src/shared/types';

let tmpDirs: string[] = [];

afterEach(() => {
  for (const dir of tmpDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tmpDirs = [];
});

function makeTmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'session-prop-'));
  tmpDirs.push(dir);
  return dir;
}

// Arbitrary for WordAttempt
const wordAttemptArb: fc.Arbitrary<WordAttempt> = fc.record({
  wordId: fc.stringMatching(/^[a-z0-9-]{1,20}$/),
  typed: fc.stringMatching(/^[a-zA-Z]{0,30}$/),
  correct: fc.boolean(),
  attempts: fc.integer({ min: 1, max: 10 }),
});

// Arbitrary for SessionState
const sessionStateArb: fc.Arbitrary<SessionState> = fc.record({
  lessonId: fc.stringMatching(/^[a-z0-9-]{1,30}$/),
  currentWordIndex: fc.nat({ max: 100 }),
  attempts: fc.array(wordAttemptArb, { minLength: 0, maxLength: 20 }),
  startedAt: fc
    .integer({ min: 1577836800000, max: 1924991999000 })
    .map((ts) => new Date(ts).toISOString()),
});

// Feature: ttrs-spelling-app, Property 15: Session state round trip
describe('Property 15: Session state round trip', () => {
  /**
   * Validates: Requirements 8.2, 8.3
   *
   * For any valid SessionState object, serialising it to JSON and then
   * deserialising it should produce an object equal to the original.
   */

  it('in-memory JSON round trip preserves SessionState', () => {
    fc.assert(
      fc.property(sessionStateArb, (state) => {
        const serialised = JSON.stringify(state);
        const deserialised = JSON.parse(serialised) as SessionState;
        expect(deserialised).toEqual(state);
      }),
      { numRuns: 100 }
    );
  });

  it('file write/read round trip via SessionManager preserves SessionState', () => {
    fc.assert(
      fc.property(sessionStateArb, (state) => {
        const tmpDir = makeTmpDir();
        const filePath = path.join(tmpDir, 'session.json');
        const manager = new SessionManager(filePath);

        manager.saveSession(state);
        const loaded = manager.loadSession();

        expect(loaded).toEqual(state);
      }),
      { numRuns: 100 }
    );
  });
});
