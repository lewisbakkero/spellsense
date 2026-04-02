import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { CurriculumService } from '../src/services/CurriculumService';

// Minimal valid curriculum for testing
function makeValidCurriculum() {
  return [
    {
      id: 'mod-1',
      name: 'Module 1',
      description: 'Test module',
      order: 1,
      phonicsPattern: 'CVC',
      lessons: [
        {
          id: 'les-1-1',
          moduleId: 'mod-1',
          name: 'Lesson 1',
          order: 1,
          words: [
            { id: 'w1', word: 'cat', audioFile: 'audio/cat.mp3', contextSentence: 'The cat sat on the mat.' },
            { id: 'w2', word: 'hat', audioFile: 'audio/hat.mp3', contextSentence: 'She wore a red hat.' },
            { id: 'w3', word: 'bat', audioFile: 'audio/bat.mp3', contextSentence: 'The bat flew at dusk.' },
            { id: 'w4', word: 'map', audioFile: 'audio/map.mp3', contextSentence: 'We used a map.' },
            { id: 'w5', word: 'tap', audioFile: 'audio/tap.mp3', contextSentence: 'Turn off the tap.' },
          ],
        },
        {
          id: 'les-1-2',
          moduleId: 'mod-1',
          name: 'Lesson 2',
          order: 2,
          words: [
            { id: 'w6', word: 'pin', audioFile: 'audio/pin.mp3', contextSentence: 'She used a pin.' },
            { id: 'w7', word: 'bin', audioFile: 'audio/bin.mp3', contextSentence: 'Put it in the bin.' },
            { id: 'w8', word: 'dig', audioFile: 'audio/dig.mp3', contextSentence: 'We dig in the garden.' },
            { id: 'w9', word: 'hot', audioFile: 'audio/hot.mp3', contextSentence: 'The soup was hot.' },
            { id: 'w10', word: 'dog', audioFile: 'audio/dog.mp3', contextSentence: 'The dog ran.' },
          ],
        },
      ],
    },
    {
      id: 'mod-2',
      name: 'Module 2',
      description: 'Second module',
      order: 2,
      phonicsPattern: 'blends',
      lessons: [
        {
          id: 'les-2-1',
          moduleId: 'mod-2',
          name: 'Lesson 1',
          order: 1,
          words: [
            { id: 'w11', word: 'frog', audioFile: 'audio/frog.mp3', contextSentence: 'A frog sat on the pad.' },
            { id: 'w12', word: 'drum', audioFile: 'audio/drum.mp3', contextSentence: 'He played the drum.' },
            { id: 'w13', word: 'swim', audioFile: 'audio/swim.mp3', contextSentence: 'We love to swim.' },
            { id: 'w14', word: 'trip', audioFile: 'audio/trip.mp3', contextSentence: 'We went on a trip.' },
            { id: 'w15', word: 'stop', audioFile: 'audio/stop.mp3', contextSentence: 'Stop at the light.' },
          ],
        },
      ],
    },
  ];
}

describe('CurriculumService', () => {
  let tmpDir: string;
  let curriculumPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'curriculum-test-'));
    curriculumPath = path.join(tmpDir, 'curriculum.json');
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  describe('constructor and validation', () => {
    it('loads valid curriculum data without error', () => {
      fs.writeFileSync(curriculumPath, JSON.stringify(makeValidCurriculum()), 'utf-8');
      expect(() => new CurriculumService(curriculumPath)).not.toThrow();
    });

    it('throws on non-array JSON', () => {
      fs.writeFileSync(curriculumPath, JSON.stringify({ modules: [] }), 'utf-8');
      expect(() => new CurriculumService(curriculumPath)).toThrow('expected an array');
    });

    it('throws on invalid JSON', () => {
      fs.writeFileSync(curriculumPath, '{not valid json', 'utf-8');
      expect(() => new CurriculumService(curriculumPath)).toThrow();
    });

    it('throws when a lesson has fewer than 5 words', () => {
      const data = makeValidCurriculum();
      data[0].lessons[0].words = data[0].lessons[0].words.slice(0, 3);
      fs.writeFileSync(curriculumPath, JSON.stringify(data), 'utf-8');
      expect(() => new CurriculumService(curriculumPath)).toThrow('5–20 words');
    });

    it('throws when a lesson has more than 20 words', () => {
      const data = makeValidCurriculum();
      const base = data[0].lessons[0].words[0];
      data[0].lessons[0].words = Array.from({ length: 21 }, (_, i) => ({
        ...base,
        id: `w-extra-${i}`,
        word: `word${i}`,
      }));
      fs.writeFileSync(curriculumPath, JSON.stringify(data), 'utf-8');
      expect(() => new CurriculumService(curriculumPath)).toThrow('5–20 words');
    });

    it('throws when a word has empty contextSentence', () => {
      const data = makeValidCurriculum();
      data[0].lessons[0].words[0].contextSentence = '';
      fs.writeFileSync(curriculumPath, JSON.stringify(data), 'utf-8');
      expect(() => new CurriculumService(curriculumPath)).toThrow('contextSentence must be non-empty');
    });

    it('throws when a word has whitespace-only contextSentence', () => {
      const data = makeValidCurriculum();
      data[0].lessons[0].words[0].contextSentence = '   ';
      fs.writeFileSync(curriculumPath, JSON.stringify(data), 'utf-8');
      expect(() => new CurriculumService(curriculumPath)).toThrow('contextSentence must be non-empty');
    });
  });

  describe('getModules', () => {
    it('returns all modules sorted by order', () => {
      fs.writeFileSync(curriculumPath, JSON.stringify(makeValidCurriculum()), 'utf-8');
      const service = new CurriculumService(curriculumPath);
      const modules = service.getModules();
      expect(modules).toHaveLength(2);
      expect(modules[0].id).toBe('mod-1');
      expect(modules[1].id).toBe('mod-2');
    });
  });

  describe('getModule', () => {
    it('returns the correct module by ID', () => {
      fs.writeFileSync(curriculumPath, JSON.stringify(makeValidCurriculum()), 'utf-8');
      const service = new CurriculumService(curriculumPath);
      const mod = service.getModule('mod-2');
      expect(mod.name).toBe('Module 2');
    });

    it('throws for unknown module ID', () => {
      fs.writeFileSync(curriculumPath, JSON.stringify(makeValidCurriculum()), 'utf-8');
      const service = new CurriculumService(curriculumPath);
      expect(() => service.getModule('nonexistent')).toThrow('Module not found');
    });
  });

  describe('getLessons', () => {
    it('returns lessons for a module sorted by order', () => {
      fs.writeFileSync(curriculumPath, JSON.stringify(makeValidCurriculum()), 'utf-8');
      const service = new CurriculumService(curriculumPath);
      const lessons = service.getLessons('mod-1');
      expect(lessons).toHaveLength(2);
      expect(lessons[0].id).toBe('les-1-1');
      expect(lessons[1].id).toBe('les-1-2');
    });
  });

  describe('getLesson', () => {
    it('returns the correct lesson by ID', () => {
      fs.writeFileSync(curriculumPath, JSON.stringify(makeValidCurriculum()), 'utf-8');
      const service = new CurriculumService(curriculumPath);
      const lesson = service.getLesson('les-2-1');
      expect(lesson.moduleId).toBe('mod-2');
    });

    it('throws for unknown lesson ID', () => {
      fs.writeFileSync(curriculumPath, JSON.stringify(makeValidCurriculum()), 'utf-8');
      const service = new CurriculumService(curriculumPath);
      expect(() => service.getLesson('nonexistent')).toThrow('Lesson not found');
    });
  });

  describe('getWordList', () => {
    it('returns words for a lesson', () => {
      fs.writeFileSync(curriculumPath, JSON.stringify(makeValidCurriculum()), 'utf-8');
      const service = new CurriculumService(curriculumPath);
      const words = service.getWordList('les-1-1');
      expect(words).toHaveLength(5);
      expect(words[0].word).toBe('cat');
    });
  });

  describe('loading actual bundled curriculum', () => {
    it('loads assets/curriculum.json without error', () => {
      const actualPath = path.resolve(__dirname, '../assets/curriculum.json');
      expect(() => new CurriculumService(actualPath)).not.toThrow();
    });

    it('has at least 10 modules', () => {
      const actualPath = path.resolve(__dirname, '../assets/curriculum.json');
      const service = new CurriculumService(actualPath);
      expect(service.getModules().length).toBeGreaterThanOrEqual(10);
    });
  });
});
