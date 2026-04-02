import React from 'react';
import type { SessionState } from '../../shared/types';

export interface SessionResumeDialogProps {
  /** The active session to potentially resume. */
  session: SessionState;
  /** Lesson name for display. */
  lessonName?: string;
  /** Called when the learner chooses to continue the session. */
  onContinue: () => void;
  /** Called when the learner chooses to start fresh. */
  onStartFresh: () => void;
}

export const SessionResumeDialog: React.FC<SessionResumeDialogProps> = ({
  session,
  lessonName,
  onContinue,
  onStartFresh,
}) => {
  const wordPosition = session.currentWordIndex + 1;
  const attemptsSoFar = session.attempts.length;
  const startedDate = formatDate(session.startedAt);

  return (
    <div className="session-dialog-overlay" role="dialog" aria-modal="true" aria-label="Resume session">
      <div className="session-dialog">
        <h2 className="session-dialog-title">Welcome back!</h2>
        <p className="session-dialog-text">
          You have an unfinished lesson{lessonName ? `: ${lessonName}` : ''}.
        </p>
        <div className="session-dialog-details">
          <p>Started: {startedDate}</p>
          <p>Progress: word {wordPosition}, {attemptsSoFar} word{attemptsSoFar !== 1 ? 's' : ''} attempted</p>
        </div>
        <p className="session-dialog-question">Would you like to continue where you left off?</p>
        <div className="session-dialog-actions">
          <button
            className="session-dialog-btn session-dialog-btn--continue"
            onClick={onContinue}
            autoFocus
          >
            Continue lesson
          </button>
          <button
            className="session-dialog-btn session-dialog-btn--fresh"
            onClick={onStartFresh}
          >
            Start fresh
          </button>
        </div>
      </div>
    </div>
  );
};

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
