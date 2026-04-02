import React from 'react';
import type { Module, ModuleProgress } from '../../shared/types';
import './ProgressScreen.css';

/**
 * Placeholder data — replaced by real data via IPC / context later.
 */
const PLACEHOLDER_MODULES: Module[] = [
  { id: 'mod-cvc', name: 'CVC Words', description: 'Consonant-vowel-consonant words', order: 1, phonicsPattern: 'CVC words', lessons: [] },
  { id: 'mod-ccvc', name: 'CCVC & CVCC Words', description: 'Initial and final consonant blends', order: 2, phonicsPattern: 'Consonant blends', lessons: [] },
  { id: 'mod-digraphs', name: 'Consonant Digraphs', description: 'ch, sh, th, wh, ph, ck', order: 3, phonicsPattern: 'Consonant digraphs', lessons: [] },
];

const PLACEHOLDER_PROGRESS: Record<string, ModuleProgress> = {
  'mod-cvc': { moduleId: 'mod-cvc', totalLessons: 3, completedLessons: 2, averageAccuracy: 88, isComplete: false },
  'mod-ccvc': { moduleId: 'mod-ccvc', totalLessons: 3, completedLessons: 1, averageAccuracy: 72, isComplete: false },
};

export interface ProgressScreenProps {
  modules?: Module[];
  moduleProgress?: Record<string, ModuleProgress>;
}

export const ProgressScreen: React.FC<ProgressScreenProps> = ({
  modules = [],
  moduleProgress = {},
}) => {
  const sortedModules = [...modules].sort((a, b) => a.order - b.order);

  /* Aggregate stats */
  const progressEntries = Object.values(moduleProgress);
  const totalCompletedModules = progressEntries.filter((p) => p.isComplete).length;
  const totalCompletedLessons = progressEntries.reduce((sum, p) => sum + p.completedLessons, 0);
  const overallAccuracy =
    progressEntries.length > 0
      ? Math.round(
          progressEntries.reduce((sum, p) => sum + p.averageAccuracy, 0) / progressEntries.length,
        )
      : 0;

  const hasAnyProgress = progressEntries.some((p) => p.completedLessons > 0);

  return (
    <section aria-label="Progress overview">
      <h1>Progress</h1>
      <p className="progress-screen-subtitle">See how far you have come</p>

      {/* Overview cards */}
      <div className="progress-overview">
        <div className="progress-overview-card">
          <span className="progress-overview-value">{totalCompletedModules}</span>
          <span className="progress-overview-label">Modules completed</span>
        </div>
        <div className="progress-overview-card">
          <span className="progress-overview-value">{totalCompletedLessons}</span>
          <span className="progress-overview-label">Lessons completed</span>
        </div>
        <div className="progress-overview-card">
          <span className="progress-overview-value">{overallAccuracy}%</span>
          <span className="progress-overview-label">Average accuracy</span>
        </div>
      </div>

      {!hasAnyProgress && (
        <div className="progress-empty">
          <span className="progress-empty-icon" aria-hidden="true">📚</span>
          <p>No lessons completed yet. Start a module to track your progress!</p>
        </div>
      )}

      {/* Per-module breakdown */}
      {hasAnyProgress && (
        <ul className="progress-module-list">
          {sortedModules.map((mod) => {
            const progress = moduleProgress[mod.id];
            if (!progress || progress.completedLessons === 0) return null;

            const percent =
              progress.totalLessons > 0
                ? Math.round((progress.completedLessons / progress.totalLessons) * 100)
                : 0;

            return (
              <li key={mod.id} className="progress-module-card">
                <div className="progress-module-header">
                  <span className="progress-module-icon" aria-hidden="true">
                    {progress.isComplete ? '🏆' : '📖'}
                  </span>
                  <h2 className="progress-module-name">{mod.name}</h2>
                </div>

                <div className="progress-module-stats">
                  <span>
                    Lessons: {progress.completedLessons}/{progress.totalLessons}
                  </span>
                  <span>Accuracy: {Math.round(progress.averageAccuracy)}%</span>
                </div>

                <div
                  className="progress-module-bar"
                  role="progressbar"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${mod.name}: ${percent}% complete`}
                >
                  <div
                    className={`progress-module-bar-fill${progress.isComplete ? ' progress-module-bar-fill--complete' : ''}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>

                <div className="progress-module-stars" aria-label={`${starCount(progress.averageAccuracy)} out of 3 stars`}>
                  {renderStars(progress.averageAccuracy)}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

function starCount(accuracy: number): number {
  if (accuracy >= 95) return 3;
  if (accuracy >= 80) return 2;
  if (accuracy > 0) return 1;
  return 0;
}

function renderStars(accuracy: number): React.ReactNode {
  const filled = starCount(accuracy);
  return (
    <>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={i <= filled ? 'star star--filled' : 'star star--empty'}
          aria-hidden="true"
        >
          {i <= filled ? '★' : '☆'}
        </span>
      ))}
    </>
  );
}
