import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { classifyError } from '../src/services/ErrorClassifier';

describe('ErrorClassifier property tests', () => {
  const samplePatterns = [
    'double-c', 'double-m', 'double-s', 'double-r', 'double-l',
    'silent-h', 'silent-g', 'ie-ei-swap', 'tion-sion', 'schwa-vowel',
    'ough-pattern', 'ght-pattern', 'ph-sound', 'ch-sound',
    'ence-ance', 'ent-ant', 'ary-ery', 'ible-able', 'ous-ious',
  ];

  it('returns empty array when typed equals target', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z]{2,15}$/),
        fc.subarray(samplePatterns, { minLength: 1, maxLength: 3 }),
        (word, patterns) => {
          const result = classifyError(word, word, patterns);
          expect(result).toEqual([]);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('returns empty array when typed equals target case-insensitively', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z]{2,15}$/),
        fc.subarray(samplePatterns, { minLength: 1, maxLength: 3 }),
        (word, patterns) => {
          const result = classifyError(word.toUpperCase(), word, patterns);
          expect(result).toEqual([]);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('always returns a subset of the word patterns', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z]{2,15}$/),
        fc.stringMatching(/^[a-z]{2,15}$/),
        fc.subarray(samplePatterns, { minLength: 1, maxLength: 4 }),
        (typed, target, patterns) => {
          const result = classifyError(typed, target, patterns);
          for (const p of result) {
            expect(patterns).toContain(p);
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  it('returns non-empty array when typed differs from target', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z]{2,15}$/),
        fc.stringMatching(/^[a-z]{2,15}$/),
        fc.subarray(samplePatterns, { minLength: 1, maxLength: 3 }),
        (typed, target, patterns) => {
          fc.pre(typed.toLowerCase() !== target.toLowerCase());
          const result = classifyError(typed, target, patterns);
          expect(result.length).toBeGreaterThan(0);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('never returns duplicate pattern IDs', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z]{2,15}$/),
        fc.stringMatching(/^[a-z]{2,15}$/),
        fc.subarray(samplePatterns, { minLength: 1, maxLength: 5 }),
        (typed, target, patterns) => {
          const result = classifyError(typed, target, patterns);
          const unique = new Set(result);
          expect(unique.size).toBe(result.length);
        },
      ),
      { numRuns: 200 },
    );
  });
});
