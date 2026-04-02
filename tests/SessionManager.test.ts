import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { SessionManager } from '../src/services/SessionManager';
import { SessionState } from '../src/shared/types';

describe('SessionManager', () => {
  let tmpDir: string;
  let sessionPath: string;
  let manager: SessionManager;

  const sampleSession: SessionState = {
    lessonId: 'lesson-1',
    currentWordIndex: 3,
    attempts: [
      { wordId: 'w1', typed: 'cat', correct: true, attempts: 1 },
      { wordId: 'w2', typed: 'dgo', correct: false, attempts: 2 },
    ],
    startedAt: '2024-01-15T10:30:00.000Z',
  };

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'session-test-'));
    sessionPath = path.join(tmpDir, 'session.json');
    manager = new SessionManager(sessionPath);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  describe('saveSession', () => {
    it('writes session state to file as JSON', () => {
      manager.saveSession(sampleSession);

      expect(fs.existsSync(sessionPath)).toBe(true);
      const raw = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));
      expect(raw).toEqual(sampleSession);
    });

    it('overwrites existing session file', () => {
      manager.saveSession(sampleSession);

      const updated: SessionState = {
        ...sampleSession,
        currentWordIndex: 5,
      };
      manager.saveSession(updated);

      const raw = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));
      expect(raw.currentWordIndex).toBe(5);
    });

    it('writes with 2-space indentation', () => {
      manager.saveSession(sampleSession);

      const content = fs.readFileSync(sessionPath, 'utf-8');
      expect(content).toBe(JSON.stringify(sampleSession, null, 2));
    });
  });

  describe('loadSession', () => {
    it('returns parsed session state from file', () => {
      fs.writeFileSync(sessionPath, JSON.stringify(sampleSession, null, 2), 'utf-8');

      const result = manager.loadSession();
      expect(result).toEqual(sampleSession);
    });

    it('returns null when file does not exist', () => {
      const result = manager.loadSession();
      expect(result).toBeNull();
    });

    it('returns null when file contains invalid JSON', () => {
      fs.writeFileSync(sessionPath, '{broken json!!!', 'utf-8');

      const result = manager.loadSession();
      expect(result).toBeNull();
    });

    it('returns null for empty file', () => {
      fs.writeFileSync(sessionPath, '', 'utf-8');

      const result = manager.loadSession();
      expect(result).toBeNull();
    });
  });

  describe('clearSession', () => {
    it('deletes the session file', () => {
      manager.saveSession(sampleSession);
      expect(fs.existsSync(sessionPath)).toBe(true);

      manager.clearSession();
      expect(fs.existsSync(sessionPath)).toBe(false);
    });

    it('does not throw when file does not exist', () => {
      expect(() => manager.clearSession()).not.toThrow();
    });
  });

  describe('hasActiveSession', () => {
    it('returns true when session file exists', () => {
      manager.saveSession(sampleSession);
      expect(manager.hasActiveSession()).toBe(true);
    });

    it('returns false when session file does not exist', () => {
      expect(manager.hasActiveSession()).toBe(false);
    });

    it('returns false after clearing session', () => {
      manager.saveSession(sampleSession);
      manager.clearSession();
      expect(manager.hasActiveSession()).toBe(false);
    });
  });
});
