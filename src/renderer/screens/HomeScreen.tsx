import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { PatternScore, SpellingPattern } from '../../shared/types';
import './HomeScreen.css';

export interface HomeScreenProps {
  patternScores: PatternScore[];
  patterns: SpellingPattern[];
  masteredWordCount: number;
  totalLessonsCompleted: number;
  onStartPractice: () => void;
  onPracticeWeakPatterns: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  patternScores,
  patterns,
  masteredWordCount,
  totalLessonsCompleted,
  onStartPractice,
  onPracticeWeakPatterns,
}) => {
  // Sort patterns: weakest (highest score) first, only show those with exposures
  const activeScores = patternScores
    .filter((ps) => ps.totalExposures > 0)
    .sort((a, b) => b.score - a.score);

  const hasWeakPatterns = activeScores.some((ps) => ps.score > 0);

  return (
    <section aria-label="Home">
      <h1>SpellSense</h1>
      <p className="home-subtitle">Your adaptive spelling practice</p>

      {/* Stats overview */}
      <div className="home-stats">
        <div className="home-stat-card">
          <span className="home-stat-value">{masteredWordCount}</span>
          <span className="home-stat-label">Words mastered</span>
        </div>
        <div className="home-stat-card">
          <span className="home-stat-value">{totalLessonsCompleted}</span>
          <span className="home-stat-label">Lessons completed</span>
        </div>
      </div>

      {/* Action buttons */}
      <div className="home-actions">
        <button
          className="home-start-btn"
          onClick={onStartPractice}
          aria-label="Start practice session"
        >
          🚀 Start Practice
        </button>

        {hasWeakPatterns && (
          <button
            className="home-weak-btn"
            onClick={onPracticeWeakPatterns}
            aria-label="Practice weak patterns"
          >
            🎯 Practice Weak Patterns
          </button>
        )}
      </div>

      {/* Pattern strength bars */}
      {activeScores.length > 0 && (
        <div className="home-patterns">
          <h2>Pattern Strengths</h2>
          <ul className="home-pattern-list">
            {activeScores.map((ps) => {
              const pattern = patterns.find((p) => p.id === ps.patternId);
              if (!pattern) return null;

              // Strength is inverse of error score: 0 errors = 100% strength
              const strength = Math.max(0, Math.round((1 - ps.score) * 100));
              const barClass =
                strength >= 80
                  ? 'home-pattern-bar-fill--strong'
                  : strength >= 50
                    ? 'home-pattern-bar-fill--moderate'
                    : 'home-pattern-bar-fill--weak';

              return (
                <li key={ps.patternId} className="home-pattern-item">
                  <div className="home-pattern-header">
                    <span className="home-pattern-name">{pattern.name}</span>
                    <span className="home-pattern-percent">{strength}%</span>
                  </div>
                  <div
                    className="home-pattern-bar"
                    role="progressbar"
                    aria-valuenow={strength}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${pattern.name}: ${strength}% strength`}
                  >
                    <div
                      className={`home-pattern-bar-fill ${barClass}`}
                      style={{ width: `${strength}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {activeScores.length === 0 && (
        <div className="home-empty">
          <span className="home-empty-icon" aria-hidden="true">📚</span>
          <p>Start your first practice session to see your pattern strengths!</p>
        </div>
      )}
    </section>
  );
};
