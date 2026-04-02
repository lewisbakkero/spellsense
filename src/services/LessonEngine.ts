import {
  WordEntry,
  AttemptResult,
  LessonSummary,
  WordAttempt,
  SessionState,
  LessonResult,
} from '../shared/types';
import { compareWords, calculateAccuracy } from './InputValidator';
import { CurriculumService } from './CurriculumService';
import { AudioManager } from './AudioManager';
import { ProgressTracker } from './ProgressTracker';
import { SessionManager } from './SessionManager';

/**
 * Orchestrates a single lesson session — coordinates word display, audio,
 * input validation, and scoring.
 */
export class LessonEngine {
  private curriculumService: CurriculumService;
  private audioManager: AudioManager;
  private progressTracker: ProgressTracker;
  private sessionManager: SessionManager;

  private lessonId: string = '';
  private wordList: WordEntry[] = [];
  private currentWordIndex: number = 0;
  private attempts: WordAttempt[] = [];
  private startTime: number = 0;
  private currentWordAttemptCount: number = 0;
  private lessonComplete: boolean = false;

  constructor(
    curriculumService: CurriculumService,
    audioManager: AudioManager,
    progressTracker: ProgressTracker,
    sessionManager: SessionManager
  ) {
    this.curriculumService = curriculumService;
    this.audioManager = audioManager;
    this.progressTracker = progressTracker;
    this.sessionManager = sessionManager;
  }

  /**
   * Loads the word list for the given lesson, resets internal state,
   * and plays the first word's audio.
   */
  async beginLesson(lessonId: string): Promise<void> {
    this.lessonId = lessonId;
    this.wordList = this.curriculumService.getWordList(lessonId);
    this.currentWordIndex = 0;
    this.attempts = [];
    this.startTime = Date.now();
    this.currentWordAttemptCount = 0;
    this.lessonComplete = false;

    // Play first word audio — don't fail the lesson if audio fails
    try {
      await this.audioManager.playWord(this.wordList[0].id);
    } catch {
      // Audio failure is non-fatal
    }
  }

  /**
   * Returns the current WordEntry the learner should be typing.
   */
  getCurrentWord(): WordEntry {
    return this.wordList[this.currentWordIndex];
  }

  /**
   * Validates the typed word against the current target word.
   * Records the attempt, and if correct, advances to the next word.
   * If incorrect, allows retry.
   */
  submitWord(typed: string): AttemptResult {
    const currentWord = this.wordList[this.currentWordIndex];
    const comparison = compareWords(typed, currentWord.word);
    this.currentWordAttemptCount++;

    const wordAttempt: WordAttempt = {
      wordId: currentWord.id,
      typed,
      correct: comparison.isMatch,
      attempts: this.currentWordAttemptCount,
    };

    if (comparison.isMatch) {
      // Record the attempt for this word
      this.attempts.push(wordAttempt);

      // Advance to next word or mark lesson complete
      if (this.currentWordIndex >= this.wordList.length - 1) {
        this.lessonComplete = true;
        this.onLessonComplete();
      } else {
        this.currentWordIndex++;
        this.currentWordAttemptCount = 0;
        // Play next word audio (non-blocking, non-fatal)
        this.audioManager.playWord(this.wordList[this.currentWordIndex].id).catch(() => {});
      }

      // Save session state after each word
      this.saveCurrentSession();
    }
    // If incorrect, don't advance — allow retry via retryWord()

    return { correct: comparison.isMatch, comparison };
  }

  /**
   * Resets the current word attempt state so the learner can try again.
   */
  retryWord(): void {
    // currentWordAttemptCount is preserved so we track total attempts per word
    // The learner simply gets another chance to type the current word
  }

  /**
   * Advances to the next word in the list.
   * Returns the next WordEntry, or null if all words are done.
   */
  nextWord(): WordEntry | null {
    if (this.currentWordIndex >= this.wordList.length - 1) {
      return null;
    }
    this.currentWordIndex++;
    this.currentWordAttemptCount = 0;
    return this.wordList[this.currentWordIndex];
  }

  /**
   * Computes the lesson summary with accuracy, time, and counts.
   */
  getLessonSummary(): LessonSummary {
    const timeSpentSeconds = Math.round((Date.now() - this.startTime) / 1000);
    const accuracyScore = calculateAccuracy(this.attempts);

    return {
      lessonId: this.lessonId,
      totalWords: this.wordList.length,
      correctFirstAttempt: this.attempts.filter(
        (a) => a.correct && a.attempts === 1
      ).length,
      accuracyScore,
      timeSpentSeconds,
    };
  }

  /**
   * Returns true when all words in the lesson have been attempted.
   */
  isLessonComplete(): boolean {
    return this.lessonComplete;
  }

  /**
   * Called when the lesson is complete.
   * Records the result via ProgressTracker and clears the session.
   */
  private onLessonComplete(): void {
    const summary = this.getLessonSummary();

    const lessonResult: LessonResult = {
      lessonId: this.lessonId,
      date: new Date().toISOString(),
      timeSpentSeconds: summary.timeSpentSeconds,
      accuracyScore: summary.accuracyScore,
      wordAttempts: this.attempts,
    };

    this.progressTracker.recordLessonResult(this.lessonId, lessonResult);
    this.sessionManager.clearSession();
  }

  /**
   * Saves the current session state via SessionManager.
   */
  private saveCurrentSession(): void {
    const sessionState: SessionState = {
      lessonId: this.lessonId,
      currentWordIndex: this.currentWordIndex,
      attempts: this.attempts,
      startedAt: new Date(this.startTime).toISOString(),
    };
    this.sessionManager.saveSession(sessionState);
  }
}
