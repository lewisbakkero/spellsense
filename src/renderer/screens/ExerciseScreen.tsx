import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { isValidKeyPress, compareWords, getHintPosition } from '../../services/InputValidator';
import type { WordEntry, ComparisonResult } from '../../shared/types';
import './ExerciseScreen.css';

/* ------------------------------------------------------------------ */
/*  Placeholder data — replaced by real LessonEngine wiring later     */
/* ------------------------------------------------------------------ */

const PLACEHOLDER_WORDS: WordEntry[] = [
  { id: 'w1', word: 'cat', audioFile: 'assets/audio/cat.mp3', contextSentence: 'The cat sat on the mat.' },
  { id: 'w2', word: 'dog', audioFile: 'assets/audio/dog.mp3', contextSentence: 'The dog ran in the park.' },
  { id: 'w3', word: 'sun', audioFile: 'assets/audio/sun.mp3', contextSentence: 'The sun is bright today.' },
  { id: 'w4', word: 'hat', audioFile: 'assets/audio/hat.mp3', contextSentence: 'She wore a red hat.' },
  { id: 'w5', word: 'pen', audioFile: 'assets/audio/pen.mp3', contextSentence: 'He picked up the pen.' },
];

const ENCOURAGING_MESSAGES = [
  'Well done!',
  'Great effort!',
  'Keep it up!',
  'Brilliant work!',
  'Fantastic!',
  'You are doing great!',
];

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type FeedbackState =
  | { kind: 'none' }
  | { kind: 'correct'; firstAttempt: boolean }
  | { kind: 'incorrect'; comparison: ComparisonResult; typed: string };

interface WordProgress {
  wordId: string;
  correct: boolean;
  attempts: number;
}

/* ------------------------------------------------------------------ */
/*  Props                                                              */
/* ------------------------------------------------------------------ */

export interface ExerciseScreenProps {
  /** Word list for this lesson. Falls back to placeholder data. */
  words?: WordEntry[];
  /** Callback to play audio for a word. Returns a promise. */
  playAudio?: (wordId: string) => Promise<void>;
  /** Whether this is the last lesson in the module (for achievement). */
  isModuleComplete?: boolean;
  /** Called when the lesson is complete with the result. */
  onLessonComplete?: (result: { lessonId: string; date: string; timeSpentSeconds: number; accuracyScore: number; wordAttempts: { wordId: string; typed: string; correct: boolean; attempts: number }[] }) => void;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export const ExerciseScreen: React.FC<ExerciseScreenProps> = ({
  words = PLACEHOLDER_WORDS,
  playAudio,
  isModuleComplete = false,
  onLessonComplete,
}) => {
  const { lessonId } = useParams<{ lessonId: string }>();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const startTimeRef = useRef(Date.now());

  /* ---- Core state ---- */
  const [currentIndex, setCurrentIndex] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [feedback, setFeedback] = useState<FeedbackState>({ kind: 'none' });
  const [attemptCount, setAttemptCount] = useState(0);
  const [showContext, setShowContext] = useState(false);
  const [audioUnavailable, setAudioUnavailable] = useState(false);
  const [lessonDone, setLessonDone] = useState(false);
  const [wordResults, setWordResults] = useState<WordProgress[]>([]);

  const currentWord = words[currentIndex] ?? words[0];

  /* ---- Auto-play audio when word changes ---- */
  const doPlayAudio = useCallback(
    async (wordId: string) => {
      setAudioUnavailable(false);
      if (!playAudio) return;
      try {
        await playAudio(wordId);
      } catch {
        setAudioUnavailable(true);
      }
    },
    [playAudio],
  );

  useEffect(() => {
    if (!lessonDone && currentWord) {
      doPlayAudio(currentWord.id);
    }
  }, [currentIndex, lessonDone]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- Keep focus on container for keyboard capture ---- */
  useEffect(() => {
    containerRef.current?.focus();
  }, [currentIndex, feedback]);

  /* ---- Keyboard handler ---- */
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (lessonDone) return;

      /* While showing feedback, Enter advances */
      if (feedback.kind !== 'none') {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (feedback.kind === 'correct') {
            advanceWord();
          } else {
            /* Retry on incorrect */
            setTypedText('');
            setFeedback({ kind: 'none' });
          }
        }
        return;
      }

      if (!isValidKeyPress(e.key)) {
        e.preventDefault();
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        setTypedText((prev) => prev.slice(0, -1));
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        submitCurrentWord();
        return;
      }

      /* Alphabetic character */
      e.preventDefault();
      setTypedText((prev) => prev + e.key);
    },
    [feedback, lessonDone, typedText, currentWord, attemptCount], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /* ---- Submit word ---- */
  const submitCurrentWord = () => {
    if (typedText.length === 0) return;

    const comparison = compareWords(typedText, currentWord.word);
    const newAttemptCount = attemptCount + 1;
    setAttemptCount(newAttemptCount);

    if (comparison.isMatch) {
      setFeedback({ kind: 'correct', firstAttempt: newAttemptCount === 1 });
      setWordResults((prev) => [
        ...prev,
        { wordId: currentWord.id, correct: true, attempts: newAttemptCount },
      ]);
    } else {
      setFeedback({ kind: 'incorrect', comparison, typed: typedText });
    }
  };

  /* ---- Advance to next word ---- */
  const advanceWord = () => {
    if (currentIndex >= words.length - 1) {
      setLessonDone(true);
      setFeedback({ kind: 'none' });

      // Report lesson completion
      if (onLessonComplete && lessonId) {
        const allResults = [...wordResults];
        const correctFirst = allResults.filter((r) => r.correct && r.attempts === 1).length;
        const accuracy = words.length > 0 ? Math.round((correctFirst / words.length) * 100) : 0;
        const timeSpent = Math.round((Date.now() - startTimeRef.current) / 1000);
        onLessonComplete({
          lessonId,
          date: new Date().toISOString(),
          timeSpentSeconds: timeSpent,
          accuracyScore: accuracy,
          wordAttempts: allResults.map((r) => ({
            wordId: r.wordId,
            typed: '',
            correct: r.correct,
            attempts: r.attempts,
          })),
        });
      }
      return;
    }
    setCurrentIndex((i) => i + 1);
    setTypedText('');
    setFeedback({ kind: 'none' });
    setAttemptCount(0);
    setAudioUnavailable(false);
  };

  /* ---- Replay audio ---- */
  const handleReplay = () => {
    doPlayAudio(currentWord.id);
  };

  /* ---- Computed values ---- */
  const progressPercent = words.length > 0
    ? Math.round((wordResults.length / words.length) * 100)
    : 0;

  const hintPosition =
    feedback.kind === 'none' && attemptCount >= 2
      ? getHintPosition(typedText, currentWord.word)
      : -1;

  /* ================================================================ */
  /*  Lesson Summary Screen                                           */
  /* ================================================================ */

  if (lessonDone) {
    const correctFirst = wordResults.filter((r) => r.correct && r.attempts === 1).length;
    const accuracy = words.length > 0 ? Math.round((correctFirst / words.length) * 100) : 0;
    const message = ENCOURAGING_MESSAGES[Math.floor(Math.random() * ENCOURAGING_MESSAGES.length)];

    return (
      <section aria-label="Lesson complete">
        <nav aria-label="Breadcrumb" className="exercise-breadcrumb">
          <Link to="/">← Modules</Link>
        </nav>

        <div className="exercise-summary">
          <div className="exercise-summary-celebration" aria-hidden="true">🎉⭐</div>
          <h1>Lesson Complete!</h1>
          <p className="exercise-summary-message">{message}</p>

          <div className="exercise-summary-stats">
            <p className="exercise-summary-stat">
              Words practised: <strong>{words.length}</strong>
            </p>
            <p className="exercise-summary-stat">
              Correct on first try: <strong>{correctFirst}</strong>
            </p>
            <p className="exercise-summary-stat">
              Accuracy: <strong>{accuracy}%</strong>
            </p>
          </div>

          {isModuleComplete && (
            <div className="exercise-summary-achievement" role="alert">
              🏆 Module complete! Amazing achievement!
            </div>
          )}

          <button
            className="exercise-summary-btn"
            onClick={() => navigate('/')}
          >
            Back to Modules
          </button>
        </div>
      </section>
    );
  }

  /* ================================================================ */
  /*  Exercise Screen                                                  */
  /* ================================================================ */

  return (
    <section aria-label="Typing exercise">
      <nav aria-label="Breadcrumb" className="exercise-breadcrumb">
        <Link to="/">← Modules</Link>
      </nav>

      <div
        className="exercise-container"
        ref={containerRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        role="application"
        aria-label={`Type the word: ${currentWord.word}`}
      >
        {/* Progress bar */}
        <div className="exercise-progress">
          <p className="exercise-progress-text">
            Word {wordResults.length + 1} of {words.length}
          </p>
          <div
            className="exercise-progress-bar"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="exercise-progress-bar-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Target word */}
        <p className="exercise-target-word" aria-live="polite">
          {currentWord.word}
        </p>

        {/* Audio controls */}
        <div className="exercise-audio-row">
          <button
            className="exercise-audio-btn"
            onClick={handleReplay}
            aria-label="Replay audio"
          >
            🔊 Replay
          </button>
          {audioUnavailable && (
            <span className="exercise-audio-badge" role="alert">
              Audio unavailable
            </span>
          )}
        </div>

        {/* Context sentence toggle */}
        <button
          className="exercise-context-toggle"
          onClick={() => setShowContext((s) => !s)}
          aria-expanded={showContext}
        >
          {showContext ? 'Hide sentence' : 'Show sentence'}
        </button>
        {showContext && (
          <p className="exercise-context-sentence" aria-live="polite">
            {currentWord.contextSentence}
          </p>
        )}

        {/* Feedback display */}
        {feedback.kind === 'correct' && (
          <div className="exercise-feedback exercise-feedback--correct" role="alert">
            {feedback.firstAttempt && (
              <span className="exercise-celebration" aria-label="Celebration">⭐</span>
            )}
            <span className="exercise-feedback-icon">✓</span>
            <p className="exercise-feedback-text">Correct!</p>
            <p className="exercise-instruction">Press Enter to continue</p>
          </div>
        )}

        {feedback.kind === 'incorrect' && (
          <div className="exercise-feedback exercise-feedback--incorrect" role="alert">
            <span className="exercise-feedback-icon">✗</span>
            <p className="exercise-feedback-text">Not quite — try again!</p>
            <div className="exercise-feedback-comparison">
              <p>Your answer: {renderComparison(feedback.typed, feedback.comparison)}</p>
              <p>Correct: <strong>{currentWord.word}</strong></p>
            </div>
            <p className="exercise-instruction">Press Enter to retry</p>
          </div>
        )}

        {/* Typed characters with cursor */}
        {feedback.kind === 'none' && (
          <>
            <div className="exercise-typed-area" aria-live="polite" aria-label={`Typed so far: ${typedText || 'nothing'}`}>
              <span className="exercise-typed-chars">
                {hintPosition >= 0
                  ? renderWithHint(typedText, hintPosition)
                  : typedText}
              </span>
              <span className="exercise-cursor" aria-hidden="true" />
            </div>

            {attemptCount >= 2 && hintPosition >= 0 && (
              <p className="exercise-hint" role="status">
                Hint: check the highlighted letter
              </p>
            )}

            <p className="exercise-instruction">
              Type the word above and press Enter
            </p>
          </>
        )}
      </div>
    </section>
  );
};

/* ------------------------------------------------------------------ */
/*  Helper renderers                                                   */
/* ------------------------------------------------------------------ */

/** Render typed text with incorrect positions highlighted */
function renderComparison(typed: string, comparison: ComparisonResult): React.ReactNode {
  const incorrectSet = new Set(comparison.incorrectPositions);
  return (
    <span>
      {typed.split('').map((ch, i) => (
        <span
          key={i}
          className={incorrectSet.has(i) ? 'char-incorrect' : 'char-correct'}
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

/** Render typed text with hint position highlighted */
function renderWithHint(typed: string, hintPos: number): React.ReactNode {
  if (typed.length === 0) return null;
  return (
    <span>
      {typed.split('').map((ch, i) => (
        <span key={i} className={i === hintPos ? 'char-hint' : ''}>
          {ch}
        </span>
      ))}
    </span>
  );
}
