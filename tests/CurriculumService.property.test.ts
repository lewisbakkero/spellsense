import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import * as fs from 'fs';
import * as path from 'path';

// The bundled curriculum.json is now a WordBank format.
// This property test validates the new word bank structure.
describe('Property: Word bank data validity', () => {
  const curriculumPath = path.resolve(__dirname, '../assets/curriculum.json');
  const raw = fs.readFileSync(curriculumPath, 'utf-8');
  const data = JSON.parse(raw) as {
    words: Array<{ id: string; word: string; contextSentence: string; patterns: string[] }>;
    patterns: Array<{ id: string; name: string; description: string; category: string }>;
  };

  it('word bank has words and patterns arrays', () => {
    expect(Array.isArray(data.words)).toBe(true);
    expect(Array.isArray(data.patterns)).toBe(true);
    expect(data.words.length).toBeGreaterThanOrEqual(50);
    expect(data.patterns.length).toBeGreaterThanOrEqual(10);
  });

  it('every word has valid fields and non-empty contextSentence', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: data.words.length - 1 }),
        (wordIndex) => {
          const word = data.words[wordIndex];
          expect(word.id).toBeDefined();
          expect(word.id.length).toBeGreaterThan(0);
          expect(word.word).toBeDefined();
          expect(word.word.length).toBeGreaterThan(0);
          expect(word.contextSentence).toBeDefined();
          expect(word.contextSentence.trim().length).toBeGreaterThan(0);
          expect(Array.isArray(word.patterns)).toBe(true);
          expect(word.patterns.length).toBeGreaterThanOrEqual(1);
          expect(word.patterns.length).toBeLessThanOrEqual(3);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('every word pattern references a valid pattern ID', () => {
    const patternIds = new Set(data.patterns.map((p) => p.id));
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: data.words.length - 1 }),
        (wordIndex) => {
          const word = data.words[wordIndex];
          for (const patternId of word.patterns) {
            expect(patternIds.has(patternId)).toBe(true);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('every pattern has valid fields', () => {
    for (const pattern of data.patterns) {
      expect(pattern.id.length).toBeGreaterThan(0);
      expect(pattern.name.length).toBeGreaterThan(0);
      expect(pattern.description.length).toBeGreaterThan(0);
      expect(pattern.category.length).toBeGreaterThan(0);
    }
  });

  it('all word IDs are unique', () => {
    const ids = data.words.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('all pattern IDs are unique', () => {
    const ids = data.patterns.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
