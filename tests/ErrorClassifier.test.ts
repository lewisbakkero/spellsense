import { describe, it, expect } from 'vitest';
import { classifyError } from '../src/services/ErrorClassifier';

describe('ErrorClassifier', () => {
  describe('correct answers', () => {
    it('returns empty array when typed matches target', () => {
      expect(classifyError('accommodate', 'accommodate', ['double-c', 'double-m'])).toEqual([]);
    });

    it('returns empty array for case-insensitive match', () => {
      expect(classifyError('Accommodate', 'accommodate', ['double-c', 'double-m'])).toEqual([]);
    });
  });

  describe('double letter detection', () => {
    it('detects double-c dropped', () => {
      const result = classifyError('acomodate', 'accommodate', ['double-c', 'double-m', 'ate-ending']);
      expect(result).toContain('double-c');
    });

    it('detects double-m dropped', () => {
      const result = classifyError('accomodate', 'accommodate', ['double-c', 'double-m', 'ate-ending']);
      expect(result).toContain('double-m');
    });

    it('detects double-s dropped', () => {
      const result = classifyError('embaras', 'embarrass', ['double-r', 'double-s']);
      expect(result).toContain('double-s');
    });

    it('detects double-r dropped', () => {
      const result = classifyError('embarass', 'embarrass', ['double-r', 'double-s']);
      expect(result).toContain('double-r');
    });

    it('detects double-l dropped', () => {
      const result = classifyError('marvelous', 'marvellous', ['double-l', 'ous-ious']);
      expect(result).toContain('double-l');
    });

    it('detects double-p dropped', () => {
      const result = classifyError('aparent', 'apparent', ['double-p', 'ent-ant']);
      expect(result).toContain('double-p');
    });

    it('detects double-g dropped', () => {
      const result = classifyError('agressive', 'aggressive', ['double-g', 'double-s']);
      expect(result).toContain('double-g');
    });

    it('detects double-t dropped', () => {
      const result = classifyError('atached', 'attached', ['double-t']);
      expect(result).toContain('double-t');
    });
  });

  describe('silent letter detection', () => {
    it('detects silent-h omitted (rhyme → ryme)', () => {
      const result = classifyError('ryme', 'rhyme', ['silent-h', 'rh-pattern']);
      expect(result).toContain('silent-h');
    });

    it('detects silent-g omitted (foreign → forein)', () => {
      const result = classifyError('forein', 'foreign', ['ie-ei-swap', 'silent-g']);
      expect(result).toContain('silent-g');
    });

    it('detects silent-w omitted (awkward → akward)', () => {
      // awkward has 'wk' — typed without w
      const result = classifyError('akward', 'awkward', ['silent-w']);
      expect(result).toContain('silent-w');
    });
  });

  describe('ie/ei swap detection', () => {
    it('detects ei→ie swap (achieve has ie, typed ei)', () => {
      const result = classifyError('acheive', 'achieve', ['ie-ei-swap']);
      expect(result).toContain('ie-ei-swap');
    });

    it('detects ie→ei swap (foreign has ei, typed ie)', () => {
      const result = classifyError('foriegn', 'foreign', ['ie-ei-swap', 'silent-g']);
      expect(result).toContain('ie-ei-swap');
    });
  });

  describe('suffix confusion detection', () => {
    it('detects tion→sion swap', () => {
      const result = classifyError('competision', 'competition', ['tion-sion', 'schwa-vowel']);
      expect(result).toContain('tion-sion');
    });

    it('detects ence→ance swap', () => {
      const result = classifyError('existance', 'existence', ['ence-ance', 'schwa-vowel']);
      expect(result).toContain('ence-ance');
    });

    it('detects ent→ant swap', () => {
      const result = classifyError('apparant', 'apparent', ['double-p', 'ent-ant']);
      expect(result).toContain('ent-ant');
    });

    it('detects ary→ery swap', () => {
      const result = classifyError('necessery', 'necessary', ['double-s', 'ary-ery']);
      expect(result).toContain('ary-ery');
    });

    it('detects able→ible swap', () => {
      const result = classifyError('availible', 'available', ['ible-able', 'schwa-vowel']);
      expect(result).toContain('ible-able');
    });
  });

  describe('schwa vowel detection', () => {
    it('detects schwa vowel error (definite → definate)', () => {
      const result = classifyError('definate', 'definite', ['schwa-vowel', 'ite-ending']);
      expect(result).toContain('schwa-vowel');
    });
  });

  describe('unusual pattern detection', () => {
    it('detects ough pattern error', () => {
      const result = classifyError('thorow', 'thorough', ['ough-pattern']);
      expect(result).toContain('ough-pattern');
    });

    it('detects ght pattern error', () => {
      const result = classifyError('litnin', 'lightning', ['ght-pattern', 'silent-g']);
      expect(result).toContain('ght-pattern');
    });

    it('detects ph sound error', () => {
      const result = classifyError('fysical', 'physical', ['ph-sound', 'al-el']);
      expect(result).toContain('ph-sound');
    });

    it('detects ch sound error', () => {
      const result = classifyError('stomak', 'stomach', ['ch-sound', 'schwa-vowel']);
      expect(result).toContain('ch-sound');
    });
  });

  describe('fallback behaviour', () => {
    it('returns all word patterns when no specific pattern detected', () => {
      // Use a misspelling that doesn't trigger any specific pattern detection rules
      // 'scrifice' vs 'sacrifice' — the error is a missing 'a' in the middle,
      // which doesn't match any of the specific pattern detectors
      const result = classifyError('scrifice', 'sacrifice', ['schwa-vowel']);
      expect(result).toEqual(['schwa-vowel']);
    });

    it('only returns patterns that are in the word patterns list', () => {
      // 'acomodate' drops double-c → detected. But 'ate-ending' is the only wordPattern.
      // double-c is detected but NOT in wordPatterns, so no intersection.
      // Falls back to returning all wordPatterns.
      const result = classifyError('acomodate', 'accommodate', ['ate-ending']);
      expect(result).toEqual(['ate-ending']);
    });
  });

  describe('intersection with word patterns', () => {
    it('only returns detected patterns that exist in word patterns', () => {
      // accommodate: drop both doubles
      const result = classifyError('acomodate', 'accommodate', ['double-c', 'double-m', 'ate-ending']);
      // Should detect double-c and double-m, both are in wordPatterns
      expect(result).toContain('double-c');
      expect(result).toContain('double-m');
      // ate-ending should NOT be returned since it wasn't detected as an error
      expect(result).not.toContain('ate-ending');
    });
  });
});
