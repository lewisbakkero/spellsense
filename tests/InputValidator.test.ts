import { describe, it, expect } from 'vitest';
import {
  isValidKeyPress,
  compareWords,
  calculateAccuracy,
  getHintPosition,
} from '../src/services/InputValidator';
import { WordAttempt } from '../src/shared/types';

describe('isValidKeyPress', () => {
  it('accepts lowercase letters a-z', () => {
    for (const ch of 'abcdefghijklmnopqrstuvwxyz') {
      expect(isValidKeyPress(ch)).toBe(true);
    }
  });

  it('accepts uppercase letters A-Z', () => {
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      expect(isValidKeyPress(ch)).toBe(true);
    }
  });

  it('accepts Backspace', () => {
    expect(isValidKeyPress('Backspace')).toBe(true);
  });

  it('accepts Enter', () => {
    expect(isValidKeyPress('Enter')).toBe(true);
  });

  it('rejects digits', () => {
    for (const ch of '0123456789') {
      expect(isValidKeyPress(ch)).toBe(false);
    }
  });

  it('rejects symbols and punctuation', () => {
    for (const ch of '!@#$%^&*()-_=+[]{}|;:,.<>?/~`') {
      expect(isValidKeyPress(ch)).toBe(false);
    }
  });

  it('rejects modifier keys', () => {
    expect(isValidKeyPress('Control')).toBe(false);
    expect(isValidKeyPress('Alt')).toBe(false);
    expect(isValidKeyPress('Shift')).toBe(false);
    expect(isValidKeyPress('Tab')).toBe(false);
    expect(isValidKeyPress('Escape')).toBe(false);
    expect(isValidKeyPress('ArrowLeft')).toBe(false);
  });

  it('rejects space', () => {
    expect(isValidKeyPress(' ')).toBe(false);
  });

  it('rejects empty string', () => {
    expect(isValidKeyPress('')).toBe(false);
  });
});

describe('compareWords', () => {
  it('returns isMatch true for identical words', () => {
    const result = compareWords('colour', 'colour');
    expect(result.isMatch).toBe(true);
    expect(result.incorrectPositions).toEqual([]);
  });

  it('is case-insensitive', () => {
    const result = compareWords('Colour', 'colour');
    expect(result.isMatch).toBe(true);
    expect(result.incorrectPositions).toEqual([]);
  });

  it('detects incorrect positions when characters differ', () => {
    const result = compareWords('color', 'colour');
    expect(result.isMatch).toBe(false);
    // 'color' vs 'colour': differ at index 4 ('r' vs 'u'), and index 5 (undefined vs 'r')
    expect(result.incorrectPositions).toContain(4);
    expect(result.incorrectPositions).toContain(5);
  });

  it('marks positions beyond shorter string as incorrect', () => {
    const result = compareWords('cat', 'catch');
    expect(result.isMatch).toBe(false);
    expect(result.incorrectPositions).toEqual([3, 4]);
  });

  it('handles completely different words', () => {
    const result = compareWords('abc', 'xyz');
    expect(result.isMatch).toBe(false);
    expect(result.incorrectPositions).toEqual([0, 1, 2]);
  });

  it('handles empty typed string', () => {
    const result = compareWords('', 'hello');
    expect(result.isMatch).toBe(false);
    expect(result.incorrectPositions).toEqual([0, 1, 2, 3, 4]);
  });

  it('handles both empty strings', () => {
    const result = compareWords('', '');
    expect(result.isMatch).toBe(true);
    expect(result.incorrectPositions).toEqual([]);
  });
});

describe('calculateAccuracy', () => {
  it('returns 100 when all words correct on first attempt', () => {
    const attempts: WordAttempt[] = [
      { wordId: 'w1', typed: 'cat', correct: true, attempts: 1 },
      { wordId: 'w2', typed: 'dog', correct: true, attempts: 1 },
    ];
    expect(calculateAccuracy(attempts)).toBe(100);
  });

  it('returns 0 when no words correct on first attempt', () => {
    const attempts: WordAttempt[] = [
      { wordId: 'w1', typed: 'cta', correct: false, attempts: 1 },
      { wordId: 'w2', typed: 'dog', correct: true, attempts: 2 },
    ];
    expect(calculateAccuracy(attempts)).toBe(0);
  });

  it('returns 50 when half correct on first attempt', () => {
    const attempts: WordAttempt[] = [
      { wordId: 'w1', typed: 'cat', correct: true, attempts: 1 },
      { wordId: 'w2', typed: 'dgo', correct: false, attempts: 1 },
    ];
    expect(calculateAccuracy(attempts)).toBe(50);
  });

  it('returns 0 for empty attempts array', () => {
    expect(calculateAccuracy([])).toBe(0);
  });

  it('does not count correct words that took multiple attempts', () => {
    const attempts: WordAttempt[] = [
      { wordId: 'w1', typed: 'cat', correct: true, attempts: 3 },
    ];
    expect(calculateAccuracy(attempts)).toBe(0);
  });
});

describe('getHintPosition', () => {
  it('returns -1 when typed matches target', () => {
    expect(getHintPosition('colour', 'colour')).toBe(-1);
  });

  it('is case-insensitive', () => {
    expect(getHintPosition('Colour', 'colour')).toBe(-1);
  });

  it('returns index of first differing character', () => {
    expect(getHintPosition('colxur', 'colour')).toBe(3);
  });

  it('returns typed.length when typed is a prefix of target', () => {
    expect(getHintPosition('col', 'colour')).toBe(3);
  });

  it('returns 0 for empty typed string against non-empty target', () => {
    expect(getHintPosition('', 'hello')).toBe(0);
  });

  it('returns target.length when typed is longer than target but matches up to target length', () => {
    expect(getHintPosition('colours', 'colour')).toBe(6);
  });

  it('returns 0 when first characters differ', () => {
    expect(getHintPosition('xat', 'cat')).toBe(0);
  });
});
