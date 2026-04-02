import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { Module, ModuleProgress } from '../../shared/types';
import './ModuleListScreen.css';

/**
 * Placeholder data used until Electron IPC wiring is in place.
 * Mirrors the curriculum structure from assets/curriculum.json.
 */
const PLACEHOLDER_MODULES: Module[] = [
  { id: 'mod-cvc', name: 'CVC Words', description: 'Consonant-vowel-consonant words', order: 1, phonicsPattern: 'CVC words', lessons: [] },
  { id: 'mod-ccvc', name: 'CCVC & CVCC Words', description: 'Initial and final consonant blends', order: 2, phonicsPattern: 'Consonant blends', lessons: [] },
  { id: 'mod-digraphs', name: 'Consonant Digraphs', description: 'ch, sh, th, wh, ph, ck', order: 3, phonicsPattern: 'Consonant digraphs', lessons: [] },
  { id: 'mod-vowel-digraphs', name: 'Vowel Digraphs', description: 'ai, ea, ee, oa, oo', order: 4, phonicsPattern: 'Vowel digraphs', lessons: [] },
  { id: 'mod-magic-e', name: 'Magic E', description: 'Split digraph / silent e', order: 5, phonicsPattern: 'Magic e', lessons: [] },
  { id: 'mod-r-controlled', name: 'R-Controlled Vowels', description: 'ar, er, ir, or, ur', order: 6, phonicsPattern: 'R-controlled vowels', lessons: [] },
  { id: 'mod-diphthongs', name: 'Diphthongs', description: 'oi/oy, ou/ow, au/aw', order: 7, phonicsPattern: 'Diphthongs', lessons: [] },
  { id: 'mod-silent', name: 'Silent Letters', description: 'kn, wr, gn, mb, mn', order: 8, phonicsPattern: 'Silent letters', lessons: [] },
  { id: 'mod-suffixes', name: 'Common Suffixes', description: '-tion, -sion, -ness, -ment, -ful', order: 9, phonicsPattern: 'Suffixes', lessons: [] },
  { id: 'mod-irregular', name: 'Irregular Words', description: 'Common irregular British English words', order: 10, phonicsPattern: 'Irregular words', lessons: [] },
];

const PLACEHOLDER_UNLOCKED = new Set(['mod-cvc']);

const PLACEHOLDER_PROGRESS: Record<string, ModuleProgress> = {
  'mod-cvc': { moduleId: 'mod-cvc', totalLessons: 3, completedLessons: 1, averageAccuracy: 85, isComplete: false },
};

export interface ModuleListScreenProps {
  modules?: Module[];
  unlockedModuleIds?: Set<string>;
  moduleProgress?: Record<string, ModuleProgress>;
}

export const ModuleListScreen: React.FC<ModuleListScreenProps> = ({
  modules = [],
  unlockedModuleIds = new Set<string>(),
  moduleProgress = {},
}) => {
  const navigate = useNavigate();

  const handleModuleClick = (mod: Module, unlocked: boolean) => {
    if (!unlocked) return;
    navigate(`/module/${mod.id}`);
  };

  return (
    <section aria-label="Module list">
      <h1>Modules</h1>
      <p className="module-list-subtitle">Choose a module to start learning</p>

      <ul className="module-list">
        {modules.map((mod) => {
          const unlocked = unlockedModuleIds.has(mod.id);
          const progress = moduleProgress[mod.id];

          return (
            <li key={mod.id} className="module-list-item">
              <button
                className={`module-card ${unlocked ? 'module-card--unlocked' : 'module-card--locked'}`}
                onClick={() => handleModuleClick(mod, unlocked)}
                disabled={!unlocked}
                aria-disabled={!unlocked}
                aria-label={`${mod.name}${unlocked ? '' : ' (locked)'}`}
              >
                <div className="module-card-header">
                  <span className="module-card-status" aria-hidden="true">
                    {progress && progress.isComplete ? '🏆' : progress && progress.completedLessons > 0 ? '📖' : '📚'}
                  </span>
                  <h2 className="module-card-name">{mod.name}</h2>
                </div>

                <p className="module-card-description">{mod.description}</p>
                <p className="module-card-pattern">{mod.phonicsPattern}</p>

                {progress && (
                  <div className="module-card-progress">
                    <div className="progress-bar" role="progressbar"
                      aria-valuenow={Math.round((progress.completedLessons / progress.totalLessons) * 100)}
                      aria-valuemin={0} aria-valuemax={100}
                      aria-label={`${progress.completedLessons} of ${progress.totalLessons} lessons complete`}
                    >
                      <div
                        className="progress-bar-fill"
                        style={{ width: `${(progress.completedLessons / progress.totalLessons) * 100}%` }}
                      />
                    </div>
                    <span className="progress-text">
                      {progress.completedLessons}/{progress.totalLessons} lessons · {Math.round(progress.averageAccuracy)}% accuracy
                    </span>
                    <div className="progress-stars" aria-label={`${starCount(progress.averageAccuracy)} out of 3 stars`}>
                      {renderStars(progress.averageAccuracy)}
                    </div>
                  </div>
                )}

              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

/** Convert accuracy to 0–3 star rating */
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
        <span key={i} className={i <= filled ? 'star star--filled' : 'star star--empty'} aria-hidden="true">
          {i <= filled ? '★' : '☆'}
        </span>
      ))}
    </>
  );
}
