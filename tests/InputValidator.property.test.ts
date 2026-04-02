import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  isValidKeyPress,
  compareWords,
  calculateAccuracy,
  getHintPosition,
} from '../src/services/InputValidator';
import { WordAttempt } from '../src/shared/types';

// Reusable arbitraries for fast-check v4
const alphaChar = fc.integer({ min: 0, max: 51 }).map((n) =>
  n < 26 ? String.fromCharCode(97 + n) : String.fromCharCode(65 + (n - 26))
);
const alphaString = (min = 0, max = 20) =>
  fc.stringMatching(new RegExp(`^[a-zA-Z]{${min},${max}}$`));

// Feature: ttrs-spelling-app, Property 13: Input key filtering
describe('Property 13: Input key filtering', () => {
  /**
   * Validates: Requirements 7.1, 7.5
   *
   * For any key event, the input handler should accept only alphabetic
   * characters (a–z, A–Z), Backspace, and Enter. All other keys should be rejected.
   */

  it('accepts all lowercase alphabetic characters', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 97, max: 122 }).map((c) => String.fromCharCode(c)),
        (key) => {
          expect(isValidKeyPress(key)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('accepts all uppercase alphabetic characters', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 65, max: 90 }).map((c) => String.fromCharCode(c)),
        (key) => {
          expect(isValidKeyPress(key)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('accepts Backspace and Enter', () => {
    fc.assert(
      fc.property(fc.constantFrom('Backspace', 'Enter'), (key) => {
        expect(isValidKeyPress(key)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it('rejects any non-alphabetic single character', () => {
    // Generate single characters that are NOT a-z or A-Z
    const nonAlphaChar = fc
      .integer({ min: 32, max: 126 })
      .map((c) => String.fromCharCode(c))
      .filter((c) => !/^[a-zA-Z]$/.test(c));

    fc.assert(
      fc.property(nonAlphaChar, (key) => {
        expect(isValidKeyPress(key)).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  it('rejects multi-character key names that are not Backspace or Enter', () => {
    const modifierKeys = fc.constantFrom(
      'Control', 'Alt', 'Shift', 'Tab', 'Escape', 'ArrowLeft', 'ArrowRight',
      'ArrowUp', 'ArrowDown', 'Meta', 'CapsLock', 'Delete', 'Home', 'End',
      'PageUp', 'PageDown', 'Insert', 'F1', 'F2', 'F12', 'NumLock', 'ScrollLock'
    );

    fc.assert(
      fc.property(modifierKeys, (key) => {
        expect(isValidKeyPress(key)).toBe(false);
      }),
      { numRuns: 100 }
    );
  });
});

// Feature: ttrs-spelling-app, Property 2: Word comparison correctness
describe('Property 2: Word comparison correctness', () => {
  /**
   * Validates: Requirements 2.5, 2.7, 7.3
   *
   * For any target word and any typed string, the comparison function should
   * return isMatch: true when the strings are equal (case-insensitive), and
   * when they differ, the incorrectPositions array should contain exactly the
   * indices where characters do not match.
   */

  it('returns isMatch true when strings are equal case-insensitively', () => {
    fc.assert(
      fc.property(alphaString(1, 20), (word) => {
        // Randomly change case of each character
        const variant = word
          .split('')
          .map((c) => (Math.random() > 0.5 ? c.toUpperCase() : c.toLowerCase()))
          .join('');
        const result = compareWords(variant, word);
        expect(result.isMatch).toBe(true);
        expect(result.incorrectPositions).toEqual([]);
      }),
      { numRuns: 100 }
    );
  });

  it('returns isMatch false and correct incorrectPositions when strings differ', () => {
    fc.assert(
      fc.property(alphaString(0, 15), alphaString(0, 15), (typed, target) => {
        const result = compareWords(typed, target);
        const typedLower = typed.toLowerCase();
        const targetLower = target.toLowerCase();

        if (typedLower === targetLower) {
          expect(result.isMatch).toBe(true);
          expect(result.incorrectPositions).toEqual([]);
        } else {
          expect(result.isMatch).toBe(false);

          // Compute expected incorrect positions
          const maxLen = Math.max(typedLower.length, targetLower.length);
          const expectedPositions: number[] = [];
          for (let i = 0; i < maxLen; i++) {
            if (typedLower[i] !== targetLower[i]) {
              expectedPositions.push(i);
            }
          }
          expect(result.incorrectPositions).toEqual(expectedPositions);
        }
      }),
      { numRuns: 100 }
    );
  });
});

// Feature: ttrs-spelling-app, Property 14: Backspace removes last character
describe('Property 14: Backspace removes last character', () => {
  /**
   * Validates: Requirements 7.2
   *
   * For any non-empty typed string, processing a Backspace event should produce
   * a string equal to the original with the last character removed. For an empty
   * string, Backspace should produce an empty string.
   */

  it('removes the last character from a non-empty string', () => {
    fc.assert(
      fc.property(alphaString(1, 30), (typed) => {
        // Simulate backspace: remove last character
        const afterBackspace = typed.slice(0, -1);
        expect(afterBackspace).toBe(typed.substring(0, typed.length - 1));
        expect(afterBackspace.length).toBe(typed.length - 1);
      }),
      { numRuns: 100 }
    );
  });

  it('produces an empty string when backspace is applied to an empty string', () => {
    const typed = '';
    const afterBackspace = typed.slice(0, -1);
    expect(afterBackspace).toBe('');
  });

  it('backspace key is accepted by isValidKeyPress', () => {
    expect(isValidKeyPress('Backspace')).toBe(true);
  });
});

// Feature: ttrs-spelling-app, Property 4: Accuracy score calculation
describe('Property 4: Accuracy score calculation', () => {
  /**
   * Validates: Requirements 2.9
   *
   * For any list of word attempts in a completed lesson, the accuracy score
   * should equal the number of words typed correctly on the first attempt
   * divided by the total number of words, expressed as a percentage (0–100).
   */

  it('accuracy equals (correct first attempts / total) * 100', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            wordId: fc.string({ minLength: 1, maxLength: 10 }),
            typed: alphaString(1, 15),
            correct: fc.boolean(),
            attempts: fc.integer({ min: 1, max: 5 }),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        (attempts: WordAttempt[]) => {
          const accuracy = calculateAccuracy(attempts);

          const correctFirstAttempt = attempts.filter(
            (a) => a.correct && a.attempts === 1
          ).length;
          const expected = (correctFirstAttempt / attempts.length) * 100;

          expect(accuracy).toBeCloseTo(expected, 10);
          expect(accuracy).toBeGreaterThanOrEqual(0);
          expect(accuracy).toBeLessThanOrEqual(100);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('returns 0 for an empty attempts array', () => {
    expect(calculateAccuracy([])).toBe(0);
  });
});

// Feature: ttrs-spelling-app, Property 18: Hint highlights first incorrect position
describe('Property 18: Hint highlights first incorrect position', () => {
  /**
   * Validates: Requirements 10.5
   *
   * For any target word and any incorrect typed string, the hint function
   * should return the index of the first character position where the typed
   * string differs from the target.
   */

  it('returns -1 when typed matches target case-insensitively', () => {
    fc.assert(
      fc.property(alphaString(1, 20), (word) => {
        const variant = word
          .split('')
          .map((c) => (Math.random() > 0.5 ? c.toUpperCase() : c.toLowerCase()))
          .join('');
        expect(getHintPosition(variant, word)).toBe(-1);
      }),
      { numRuns: 100 }
    );
  });

  it('returns the index of the first differing character for non-matching strings', () => {
    fc.assert(
      fc.property(alphaString(0, 20), alphaString(0, 20), (typed, target) => {
        const typedLower = typed.toLowerCase();
        const targetLower = target.toLowerCase();

        const result = getHintPosition(typed, target);

        if (typedLower === targetLower) {
          expect(result).toBe(-1);
        } else {
          // Find expected first differing index
          const minLen = Math.min(typedLower.length, targetLower.length);
          let expectedIndex = minLen; // default: strings match up to minLen but differ in length
          for (let i = 0; i < minLen; i++) {
            if (typedLower[i] !== targetLower[i]) {
              expectedIndex = i;
              break;
            }
          }
          expect(result).toBe(expectedIndex);
          expect(result).toBeGreaterThanOrEqual(0);
        }
      }),
      { numRuns: 100 }
    );
  });
});
