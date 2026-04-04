import React from 'react';
import type { PatternScore, SpellingPattern, WordBank } from '../../shared/types';
import './ProgressScreen.css';

export interface ProgressScreenProps {
  patternScores?: PatternScore[];
  patterns?: SpellingPattern[];
  masteredWords?: string[];
  seenWords?: string[];
  wordBank?: WordBank;
  totalLessonsCompleted?: number;
}

export const ProgressScreen: React.FC<ProgressScreenProps> = ({
  patternScores = [],
  patterns = [],
  masteredWords = [],
  seenWords = [],
  wordBank = { words: [], patterns: [] },
  totalLessonsCompleted = 0,
}) => {
  const activeScores = patternScores
    .filter((ps) => ps.totalExposures > 0)
    .sort((a, b) => b.score - a.score);

  const hasAnyProgress = activeScores.length > 0 || masteredWords.length > 0;

  // Words that need more practice: seen but not mastered
  const needsPractice = seenWords.filter((id) => !masteredWords.includes(id));
  const needsPracticeWords = needsPractice
    .map((id) => wordBank.words.find((w) => w.id === id))
    .filter(Boolean);

  const masteredWordEntries = masteredWords
    .map((id) => wordBank.words.find((w) => w.id === id))
    .filter(Boolean);

  return (
    <section aria-label="Progress overview">
      <h1>Progress</h1>
      <p className="progress-screen-subtitle">See how far you have come</p>

      {/* Overview cards */}
      <div className="progress-overview">
        <div className="progress-overview-card">
          <span className="progress-overview-value">{masteredWords.length}</span>
          <span className="progress-overview-label">Words mastered</span>
        </div>
        <div className="progress-overview-card">
          <span className="progress-overview-value">{seenWords.length}</span>
          <span className="progress-overview-label">Words attempted</span>
        </div>
        <div className="progress-overview-card">
          <span className="progress-overview-value">{totalLessonsCompleted}</span>
          <span className="progress-overview-label">Lessons completed</span>
        </div>
      </div>

      {!hasAnyProgress && (
        <div className="progress-empty">
          <span className="progress-empty-icon" aria-hidden="true">📚</span>
          <p>No lessons completed yet. Start a practice session to track your progress!</p>
        </div>
      )}

      {/* Pattern strength bars */}
      {activeScores.length > 0 && (
        <>
          <h2>Pattern Strengths</h2>
          <ul className="progress-module-list">
            {activeScores.map((ps) => {
              const pattern = patterns.find((p) => p.id === ps.patternId);
              if (!pattern) return null;

              const strength = Math.max(0, Math.round((1 - ps.score) * 100));
              const barClass =
                strength >= 80
                  ? 'progress-module-bar-fill--complete'
                  : '';

              return (
                <li key={ps.patternId} className="progress-module-card">
                  <div className="progress-module-header">
                    <span className="progress-module-icon" aria-hidden="true">
                      {strength >= 80 ? '🏆' : strength >= 50 ? '📖' : '🎯'}
                    </span>
                    <h2 className="progress-module-name">{pattern.name}</h2>
                  </div>

                  <div className="progress-module-stats">
                    <span>Exposures: {ps.totalExposures}</span>
                    <span>Errors: {ps.errorCount}</span>
                    <span>Strength: {strength}%</span>
                  </div>

                  <div
                    className="progress-module-bar"
                    role="progressbar"
                    aria-valuenow={strength}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${pattern.name}: ${strength}% strength`}
                  >
                    <div
                      className={`progress-module-bar-fill ${barClass}`}
                      style={{ width: `${strength}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {/* Mastered words */}
      {masteredWordEntries.length > 0 && (
        <>
          <h2>Mastered Words ⭐</h2>
          <div className="progress-word-list">
            {masteredWordEntries.map((w) => (
              <span key={w!.id} className="progress-word-chip progress-word-chip--mastered">
                {w!.word}
              </span>
            ))}
          </div>
        </>
      )}

      {/* Words needing practice */}
      {needsPracticeWords.length > 0 && (
        <>
          <h2>Needs More Practice</h2>
          <div className="progress-word-list">
            {needsPracticeWords.map((w) => (
              <span key={w!.id} className="progress-word-chip progress-word-chip--practice">
                {w!.word}
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  );
};
