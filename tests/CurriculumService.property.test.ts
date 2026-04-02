import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import * as path from 'path';
import { CurriculumService } from '../src/services/CurriculumService';

// Feature: ttrs-spelling-app, Property 12: Curriculum data validity
describe('Property 12: Curriculum data validity', () => {
  // Load the actual bundled curriculum once
  const curriculumPath = path.resolve(__dirname, '../assets/curriculum.json');
  const service = new CurriculumService(curriculumPath);
  const modules = service.getModules();

  // Collect all lessons from all modules
  const allLessons = modules.flatMap((m) => m.lessons);

  /**
   * **Validates: Requirements 6.2, 6.3**
   *
   * For any lesson in the curriculum, the word list should contain between
   * 5 and 20 words (inclusive), and every word entry should have a non-empty
   * contextSentence.
   */
  it('every lesson has 5–20 words with non-empty contextSentences', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: allLessons.length - 1 }),
        (lessonIndex) => {
          const lesson = allLessons[lessonIndex];
          const words = service.getWordList(lesson.id);

          // Word count must be between 5 and 20 inclusive
          expect(words.length).toBeGreaterThanOrEqual(5);
          expect(words.length).toBeLessThanOrEqual(20);

          // Every word must have a non-empty contextSentence
          for (const word of words) {
            expect(word.contextSentence).toBeDefined();
            expect(word.contextSentence.trim().length).toBeGreaterThan(0);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
