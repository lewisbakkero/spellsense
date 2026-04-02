import * as fs from 'fs';
import * as path from 'path';
import { Module, Lesson, WordEntry } from '../shared/types';

/**
 * Loads and provides access to the bundled curriculum data.
 * Validates curriculum.json on startup; throws if invalid.
 */
export class CurriculumService {
  private modules: Module[];

  constructor(filePath?: string) {
    const resolvedPath = filePath ?? path.join(__dirname, '../../assets/curriculum.json');
    const raw = fs.readFileSync(resolvedPath, 'utf-8');
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      throw new Error('Invalid curriculum data: expected an array of modules.');
    }

    this.validate(parsed);
    this.modules = parsed as Module[];
  }

  /** Returns all modules sorted by order. */
  getModules(): Module[] {
    return [...this.modules].sort((a, b) => a.order - b.order);
  }

  /** Returns a single module by ID. Throws if not found. */
  getModule(moduleId: string): Module {
    const mod = this.modules.find((m) => m.id === moduleId);
    if (!mod) {
      throw new Error(`Module not found: ${moduleId}`);
    }
    return mod;
  }

  /** Returns all lessons for a module, sorted by order. */
  getLessons(moduleId: string): Lesson[] {
    const mod = this.getModule(moduleId);
    return [...mod.lessons].sort((a, b) => a.order - b.order);
  }

  /** Returns a single lesson by ID. Throws if not found. */
  getLesson(lessonId: string): Lesson {
    for (const mod of this.modules) {
      const lesson = mod.lessons.find((l) => l.id === lessonId);
      if (lesson) {
        return lesson;
      }
    }
    throw new Error(`Lesson not found: ${lessonId}`);
  }

  /** Returns the word list for a lesson. */
  getWordList(lessonId: string): WordEntry[] {
    const lesson = this.getLesson(lessonId);
    return lesson.words;
  }

  /**
   * Validates that every lesson has 5–20 words and every word has a non-empty contextSentence.
   */
  private validate(data: unknown[]): void {
    for (const mod of data) {
      const m = mod as Module;
      if (!m.lessons || !Array.isArray(m.lessons)) {
        throw new Error(`Invalid module "${m.id}": missing lessons array.`);
      }
      for (const lesson of m.lessons) {
        const wordCount = lesson.words?.length ?? 0;
        if (wordCount < 5 || wordCount > 20) {
          throw new Error(
            `Invalid lesson "${lesson.id}": expected 5–20 words, got ${wordCount}.`
          );
        }
        for (const word of lesson.words) {
          if (!word.contextSentence || word.contextSentence.trim().length === 0) {
            throw new Error(
              `Invalid word "${word.id}" in lesson "${lesson.id}": contextSentence must be non-empty.`
            );
          }
        }
      }
    }
  }
}
