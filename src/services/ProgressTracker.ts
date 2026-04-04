import * as fs from 'fs';
import { ProgressData, LessonResult, ModuleProgress, Module, AdaptiveState } from '../shared/types';

/**
 * Records and retrieves learner progress, stored in a local JSON file.
 * Handles corrupted files gracefully by backing up and returning empty data.
 */
export class ProgressTracker {
  private filePath: string;
  private modules: Module[];
  private adaptiveFilePath: string;

  constructor(filePath: string, modules: Module[]) {
    this.filePath = filePath;
    this.modules = modules;
    // Adaptive state file lives alongside the progress file
    this.adaptiveFilePath = filePath.replace(/\.json$/, '-adaptive.json');
  }

  /**
   * Appends a lesson result to the progress file.
   */
  recordLessonResult(lessonId: string, result: LessonResult): void {
    const data = this.loadData();
    data.lessonResults.push(result);
    this.writeData(data);
  }

  /**
   * Computes progress for a specific module.
   * A lesson is "completed" if it has at least one LessonResult.
   * averageAccuracy is the mean of the best accuracyScore per lesson.
   */
  getModuleProgress(moduleId: string): ModuleProgress {
    const mod = this.modules.find((m) => m.id === moduleId);
    if (!mod) {
      return {
        moduleId,
        totalLessons: 0,
        completedLessons: 0,
        averageAccuracy: 0,
        isComplete: false,
      };
    }

    const data = this.loadData();
    const lessonIds = mod.lessons.map((l) => l.id);
    const totalLessons = lessonIds.length;

    // For each lesson, find the best accuracy score
    const bestScores: number[] = [];
    for (const lessonId of lessonIds) {
      const results = data.lessonResults.filter((r) => r.lessonId === lessonId);
      if (results.length > 0) {
        const best = Math.max(...results.map((r) => r.accuracyScore));
        bestScores.push(best);
      }
    }

    const completedLessons = bestScores.length;
    const averageAccuracy =
      bestScores.length > 0
        ? bestScores.reduce((sum, s) => sum + s, 0) / bestScores.length
        : 0;
    const isComplete = completedLessons === totalLessons && totalLessons > 0;

    return { moduleId, totalLessons, completedLessons, averageAccuracy, isComplete };
  }

  /**
   * Returns the full ProgressData from the file.
   */
  getAllProgress(): ProgressData {
    return this.loadData();
  }

  /**
   * Determines if a module is unlocked.
   * The first module (lowest order) is always unlocked.
   * A subsequent module is unlocked when ALL lessons in the preceding module
   * have at least one result with accuracyScore >= 80.
   */
  isModuleUnlocked(moduleId: string): boolean {
    const sorted = [...this.modules].sort((a, b) => a.order - b.order);
    const modIndex = sorted.findIndex((m) => m.id === moduleId);

    // Unknown module — not unlocked
    if (modIndex === -1) {
      return false;
    }

    // First module is always unlocked
    if (modIndex === 0) {
      return true;
    }

    // Check that all lessons in the preceding module have >= 80% accuracy
    const prevModule = sorted[modIndex - 1];
    const data = this.loadData();

    for (const lesson of prevModule.lessons) {
      const results = data.lessonResults.filter((r) => r.lessonId === lesson.id);
      const hasPassingResult = results.some((r) => r.accuracyScore >= 80);
      if (!hasPassingResult) {
        return false;
      }
    }

    return true;
  }

  /**
   * Returns all results for a specific lesson.
   */
  getLessonHistory(lessonId: string): LessonResult[] {
    const data = this.loadData();
    return data.lessonResults.filter((r) => r.lessonId === lessonId);
  }

  /**
   * Returns the arithmetic mean of lesson accuracy scores for a module.
   * Uses the best score per lesson.
   */
  getAverageAccuracy(moduleId: string): number {
    const progress = this.getModuleProgress(moduleId);
    return progress.averageAccuracy;
  }

  /**
   * Loads the adaptive learning state from its JSON file.
   * Returns a default empty state if the file doesn't exist or is corrupted.
   */
  getAdaptiveState(): AdaptiveState {
    if (!fs.existsSync(this.adaptiveFilePath)) {
      return this.emptyAdaptiveState();
    }
    try {
      const raw = fs.readFileSync(this.adaptiveFilePath, 'utf-8');
      return JSON.parse(raw) as AdaptiveState;
    } catch {
      console.warn(`ProgressTracker: corrupted adaptive state at ${this.adaptiveFilePath}, resetting.`);
      return this.emptyAdaptiveState();
    }
  }

  /**
   * Persists the adaptive learning state to its JSON file.
   */
  saveAdaptiveState(state: AdaptiveState): void {
    fs.writeFileSync(this.adaptiveFilePath, JSON.stringify(state, null, 2), 'utf-8');
  }

  /**
   * Loads progress data from the JSON file.
   * On missing file: returns empty ProgressData.
   * On corrupted JSON: logs warning, backs up file, returns empty ProgressData.
   */
  private loadData(): ProgressData {
    if (!fs.existsSync(this.filePath)) {
      return this.emptyProgress();
    }

    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as ProgressData;
      return parsed;
    } catch {
      console.warn(`ProgressTracker: corrupted progress file at ${this.filePath}, backing up and resetting.`);
      try {
        fs.copyFileSync(this.filePath, this.filePath + '.bak');
      } catch {
        // If backup fails, continue anyway
      }
      return this.emptyProgress();
    }
  }

  private writeData(data: ProgressData): void {
    fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  private emptyProgress(): ProgressData {
    return { learnerId: 'default', unlockedModules: [], lessonResults: [] };
  }

  private emptyAdaptiveState(): AdaptiveState {
    return {
      patternScores: [],
      errorHistory: [],
      masteredWords: [],
      seenWords: [],
      totalLessonsCompleted: 0,
    };
  }
}
