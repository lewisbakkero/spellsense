import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { isValidKeyPress, compareWords, getHintPosition } from '../../services/InputValidator';
import type { WordEntry, ComparisonResult } from '../../shared/types';
import type { MorphologyData } from '../../services/MorphologyService';
import './ExerciseScreen.css';

const ENCOURAGING_MESSAGES = [
  'Well done!', 'Great effort!', 'Keep it up!', 'Brilliant work!', 'Fantastic!', 'You are doing great!',
];

type FeedbackState =
  | { kind: 'none' }
  | { kind: 'correct'; firstAttempt: boolean }
  | { kind: 'incorrect'; comparison: ComparisonResult; typed: string };

interface WordProgress {
  wordId: string;
  correct: boolean;
  attempts: number;
}

export interface ExerciseScreenProps {
  words?: WordEntry[];
  playAudio?: (wordId: string) => Promise<void>;
  isModuleComplete?: boolean;
  onLessonComplete?: (result: { lessonId: string; date: string; timeSpentSeconds: number; accuracyScore: number; wordAttempts: { wordId: string; typed: string; correct: boolean; attempts: number }[] }) => void;
  onWordSubmit?: (wordId: string, typed: string, correct: boolean) => void;
  onNextRelated?: () => void;
  getMorphology?: (word: string) => Promise<MorphologyData | null>;
  adaptiveMode?: boolean;
}

const PLACEHOLDER_WORDS: WordEntry[] = [
  { id: 'w1', word: 'accommodate', audioFile: '', contextSentence: 'The hotel can accommodate fifty guests.' },
];

export const ExerciseScreen: React.FC<ExerciseScreenProps> = ({
  words = PLACEHOLDER_WORDS,
  playAudio,
  onLessonComplete,
  onWordSubmit,
  onNextRelated,
  getMorphology,
  adaptiveMode = false,
}) => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const startTimeRef = useRef(Date.now());

  const [currentIndex, setCurrentIndex] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [feedback, setFeedback] = useState<FeedbackState>({ kind: 'none' });
  const [attemptCount, setAttemptCount] = useState(0);
  const [lessonDone, setLessonDone] = useState(false);
  const [wordResults, setWordResults] = useState<WordProgress[]>([]);
  // Audio-first: word is hidden until submitted
  const [wordRevealed, setWordRevealed] = useState(false);
  const [morphology, setMorphology] = useState<MorphologyData | null>(null);
  const [morphologyLoading, setMorphologyLoading] = useState(false);
  const [showDefinition, setShowDefinition] = useState(false);
  const [showMorphemes, setShowMorphemes] = useState(false);
  // Pre-fetched morphology for the next word
  const prefetchedRef = useRef<Map<string, MorphologyData>>(new Map());

  const currentWord = words[currentIndex] ?? words[0];

  const doPlayAudio = useCallback(async (wordId: string) => {
    if (!playAudio) return;
    try { await playAudio(wordId); } catch { /* graceful */ }
  }, [playAudio]);

  // Auto-play audio when word changes (word stays hidden)
  useEffect(() => {
    if (!lessonDone && currentWord) {
      setWordRevealed(false);
      setMorphology(null);
      setShowDefinition(false);
      setShowMorphemes(false);

      // Play audio for the current word
      doPlayAudio(currentWord.id);

      // Fetch morphology — guard against stale responses
      const wordAtFetchTime = currentWord.word;
      if (getMorphology) {
        setMorphologyLoading(true);
        getMorphology(wordAtFetchTime)
          .then((data) => {
            // Only set if we're still on the same word
            if (data && data.word === wordAtFetchTime.toLowerCase()) {
              setMorphology(data);
            }
          })
          .catch(() => {})
          .finally(() => setMorphologyLoading(false));
      }
    }
  }, [currentIndex, lessonDone]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { containerRef.current?.focus(); }, [currentIndex, feedback]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    if (lessonDone) return;

    // While showing feedback, Enter advances
    if (feedback.kind !== 'none') {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (feedback.kind === 'correct') {
          advanceWord();
        } else {
          // On incorrect: move to related word instead of retrying
          if (onNextRelated) {
            onNextRelated();
          }
          advanceWord();
        }
      }
      return;
    }

    if (!isValidKeyPress(e.key)) { e.preventDefault(); return; }

    if (e.key === 'Backspace') { e.preventDefault(); setTypedText((p) => p.slice(0, -1)); return; }

    if (e.key === 'Enter') {
      e.preventDefault();
      submitCurrentWord();
      return;
    }

    e.preventDefault();
    setTypedText((p) => p + e.key);
  }, [feedback, lessonDone, typedText, currentWord, attemptCount]); // eslint-disable-line react-hooks/exhaustive-deps

  const submitCurrentWord = () => {
    if (typedText.length === 0) return;
    const comparison = compareWords(typedText, currentWord.word);
    const newAttemptCount = attemptCount + 1;
    setAttemptCount(newAttemptCount);
    // Reveal the word after submission
    setWordRevealed(true);

    if (comparison.isMatch) {
      setFeedback({ kind: 'correct', firstAttempt: newAttemptCount === 1 });
      setWordResults((prev) => [...prev, { wordId: currentWord.id, correct: true, attempts: newAttemptCount }]);
      onWordSubmit?.(currentWord.id, typedText, true);
    } else {
      setFeedback({ kind: 'incorrect', comparison, typed: typedText });
      onWordSubmit?.(currentWord.id, typedText, false);
    }
  };

  const advanceWord = () => {
    if (currentIndex >= words.length - 1) {
      setLessonDone(true);
      setFeedback({ kind: 'none' });
      setMorphology(null);
      const allResults = [...wordResults];
      const correctFirst = allResults.filter((r) => r.correct && r.attempts === 1).length;
      const accuracy = words.length > 0 ? Math.round((correctFirst / words.length) * 100) : 0;
      const timeSpent = Math.round((Date.now() - startTimeRef.current) / 1000);
      onLessonComplete?.({
        lessonId: adaptiveMode ? 'adaptive' : 'unknown',
        date: new Date().toISOString(),
        timeSpentSeconds: timeSpent,
        accuracyScore: accuracy,
        wordAttempts: allResults.map((r) => ({ wordId: r.wordId, typed: '', correct: r.correct, attempts: r.attempts })),
      });
      return;
    }
    setCurrentIndex((i) => i + 1);
    setTypedText('');
    setFeedback({ kind: 'none' });
    setAttemptCount(0);
    setWordRevealed(false);
    setMorphology(null);
  };

  const progressPercent = words.length > 0 ? Math.round((wordResults.length / words.length) * 100) : 0;
  const hintPosition = feedback.kind === 'none' && attemptCount >= 2 ? getHintPosition(typedText, currentWord.word) : -1;

  // --- Lesson Summary ---
  if (lessonDone) {
    const correctFirst = wordResults.filter((r) => r.correct && r.attempts === 1).length;
    const accuracy = words.length > 0 ? Math.round((correctFirst / words.length) * 100) : 0;
    const message = ENCOURAGING_MESSAGES[Math.floor(Math.random() * ENCOURAGING_MESSAGES.length)];
    return (
      <section aria-label="Lesson complete">
        <div className="exercise-summary">
          <div className="exercise-summary-celebration" aria-hidden="true">🎉⭐</div>
          <h1>Lesson Complete!</h1>
          <p className="exercise-summary-message">{message}</p>
          <div className="exercise-summary-stats">
            <p className="exercise-summary-stat">Words practised: <strong>{words.length}</strong></p>
            <p className="exercise-summary-stat">Correct on first try: <strong>{correctFirst}</strong></p>
            <p className="exercise-summary-stat">Accuracy: <strong>{accuracy}%</strong></p>
          </div>
          <button className="exercise-summary-btn" onClick={() => navigate('/')}>Back to Home</button>
        </div>
      </section>
    );
  }

  // --- Exercise Screen (audio-first: word hidden until submitted) ---
  return (
    <section aria-label="Typing exercise">
      <nav aria-label="Breadcrumb" className="exercise-breadcrumb">
        <Link to="/">← Home</Link>
      </nav>
      <div className="exercise-container" ref={containerRef} tabIndex={0} onKeyDown={handleKeyDown}
        role="application" aria-label="Listen and type the word">

        <div className="exercise-progress">
          <p className="exercise-progress-text">Word {wordResults.length + 1} of {words.length}</p>
          <div className="exercise-progress-bar" role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
            <div className="exercise-progress-bar-fill" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>

        {/* Audio-first: show listening prompt instead of the word */}
        {!wordRevealed && feedback.kind === 'none' && (
          <p className="exercise-listen-prompt">🔊 Listen and type the word</p>
        )}

        {/* Reveal the word after submission */}
        {wordRevealed && (
          <p className="exercise-target-word" aria-live="polite">{currentWord.word}</p>
        )}

        {/* Hint buttons + revealed panels */}
        <div className="exercise-hints-row">
          <button
            className={`exercise-hint-btn ${showDefinition ? 'exercise-hint-btn--active' : ''}`}
            onClick={() => setShowDefinition((s) => !s)}
            aria-expanded={showDefinition}
            aria-label="Show word meaning"
          >
            📖 {showDefinition ? 'Hide meaning' : 'Show meaning'}
          </button>
          <button
            className={`exercise-hint-btn ${showMorphemes ? 'exercise-hint-btn--active' : ''}`}
            onClick={() => setShowMorphemes((s) => !s)}
            aria-expanded={showMorphemes}
            aria-label="Show word structure"
          >
            🔬 {showMorphemes ? 'Hide structure' : 'Show structure'}
          </button>
        </div>

        {showDefinition && morphologyLoading && (
          <p className="exercise-morphology-loading">Loading meaning…</p>
        )}
        {showDefinition && !morphologyLoading && morphology && morphology.word === currentWord.word.toLowerCase() && morphology.definition && (
          <p className="exercise-definition">{morphology.definition}</p>
        )}

        {showMorphemes && morphologyLoading && (
          <p className="exercise-morphology-loading">Analysing word structure…</p>
        )}
        {showMorphemes && !morphologyLoading && morphology && morphology.word === currentWord.word.toLowerCase() && morphology.morphemes.length > 0 && (
          <div className="exercise-morphemes" aria-label="Morpheme breakdown">
            {morphology.morphemes.map((m, i) => (
              <span key={i} className={`morpheme morpheme--${m.type}`}>
                {m.part}
                <span className="morpheme-meaning">{m.meaning}</span>
              </span>
            ))}
          </div>
        )}

        {/* Replay button */}
        <div className="exercise-audio-row">
          <button className="exercise-audio-btn" onClick={() => doPlayAudio(currentWord.id)} aria-label="Replay audio">
            🔊 Replay
          </button>
        </div>

        {/* Context sentence after reveal */}
        {wordRevealed && currentWord.contextSentence && (
          <p className="exercise-context-sentence">{currentWord.contextSentence}</p>
        )}

        {/* Feedback */}
        {feedback.kind === 'correct' && (
          <div className="exercise-feedback exercise-feedback--correct" role="alert">
            {feedback.firstAttempt && <span className="exercise-celebration" aria-label="Celebration">⭐</span>}
            <span className="exercise-feedback-icon">✓</span>
            <p className="exercise-feedback-text">Correct!</p>
            <p className="exercise-instruction">Press Enter to continue</p>
          </div>
        )}

        {feedback.kind === 'incorrect' && (
          <div className="exercise-feedback exercise-feedback--incorrect" role="alert">
            <span className="exercise-feedback-icon">✗</span>
            <p className="exercise-feedback-text">Not quite!</p>
            <div className="exercise-feedback-comparison">
              <p>Your answer: {renderComparison(feedback.typed, feedback.comparison)}</p>
              <p>Correct: <strong>{currentWord.word}</strong></p>
            </div>
            <p className="exercise-instruction">Press Enter to continue</p>
          </div>
        )}

        {/* Typing area (shown when no feedback) */}
        {feedback.kind === 'none' && (
          <>
            <div className="exercise-typed-area" aria-live="polite" aria-label={`Typed so far: ${typedText || 'nothing'}`}>
              <span className="exercise-typed-chars">
                {hintPosition >= 0 ? renderWithHint(typedText, hintPosition) : typedText}
              </span>
              <span className="exercise-cursor" aria-hidden="true" />
            </div>
            {attemptCount >= 2 && hintPosition >= 0 && (
              <p className="exercise-hint" role="status">Hint: check the highlighted letter</p>
            )}
            <p className="exercise-instruction">Type what you hear and press Enter</p>
          </>
        )}
      </div>
    </section>
  );
};

function renderComparison(typed: string, comparison: ComparisonResult): React.ReactNode {
  const incorrectSet = new Set(comparison.incorrectPositions);
  return <span>{typed.split('').map((ch, i) => (
    <span key={i} className={incorrectSet.has(i) ? 'char-incorrect' : 'char-correct'}>{ch}</span>
  ))}</span>;
}

function renderWithHint(typed: string, hintPos: number): React.ReactNode {
  if (typed.length === 0) return null;
  return <span>{typed.split('').map((ch, i) => (
    <span key={i} className={i === hintPos ? 'char-hint' : ''}>{ch}</span>
  ))}</span>;
}
