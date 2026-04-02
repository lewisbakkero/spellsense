import React from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import type { Module, LessonResult } from '../../shared/types';
import './LessonListScreen.css';

export interface LessonListScreenProps {
  getModule?: (moduleId: string) => Module | undefined;
  lessonResults?: Record<string, LessonResult[]>;
}

export const LessonListScreen: React.FC<LessonListScreenProps> = ({
  getModule,
  lessonResults = {},
}) => {
  const { moduleId } = useParams<{ moduleId: string }>();
  const navigate = useNavigate();

  if (!getModule || !moduleId) {
    return (
      <section>
        <Link to="/">← Back to Modules</Link>
        <h1>Error</h1>
        <p>No module data available (moduleId: {moduleId ?? 'none'})</p>
      </section>
    );
  }

  const mod = getModule(moduleId);

  if (!mod) {
    return (
      <section>
        <Link to="/">← Back to Modules</Link>
        <h1>Module not found</h1>
        <p>Could not find module: {moduleId}</p>
      </section>
    );
  }

  const lessons = (mod.lessons || []).slice().sort((a, b) => a.order - b.order);

  return (
    <section aria-label={`Lessons in ${mod.name}`}>
      <nav aria-label="Breadcrumb" className="lesson-breadcrumb">
        <Link to="/">← Modules</Link>
      </nav>

      <h1>{mod.name}</h1>
      <p className="lesson-list-description">{mod.description}</p>
      <p>{lessons.length} lesson{lessons.length !== 1 ? 's' : ''} in this module</p>

      {lessons.length === 0 && <p>No lessons available.</p>}

      <ul className="lesson-list">
        {lessons.map((lesson) => {
          const results = lessonResults[lesson.id] ?? [];
          const completed = results.length > 0;
          const bestAccuracy = completed
            ? Math.max(...results.map((r) => r.accuracyScore))
            : null;

          return (
            <li key={lesson.id} className="lesson-list-item">
              <button
                className="lesson-card"
                onClick={() => navigate(`/exercise/${lesson.id}`)}
                aria-label={lesson.name}
              >
                <div className="lesson-card-header">
                  <span className="lesson-card-status" aria-hidden="true">
                    {completed ? '✅' : '📝'}
                  </span>
                  <h2 className="lesson-card-name">{lesson.name}</h2>
                </div>

                {completed && bestAccuracy !== null ? (
                  <p className="lesson-stat">Best: {Math.round(bestAccuracy)}%</p>
                ) : (
                  <p className="lesson-card-not-started">Not yet attempted</p>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
