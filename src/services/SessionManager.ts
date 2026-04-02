import * as fs from 'fs';
import { SessionState } from '../shared/types';

/**
 * Handles saving and restoring mid-lesson state.
 * Stores session data in a local JSON file for offline persistence.
 */
export class SessionManager {
  private filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  /**
   * Writes the current session state to the JSON file.
   */
  saveSession(state: SessionState): void {
    fs.writeFileSync(this.filePath, JSON.stringify(state, null, 2), 'utf-8');
  }

  /**
   * Reads and parses the session file.
   * Returns null if the file is missing or contains invalid JSON.
   */
  loadSession(): SessionState | null {
    try {
      const data = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(data) as SessionState;
      return parsed;
    } catch {
      return null;
    }
  }

  /**
   * Deletes the session file. No error if the file doesn't exist.
   */
  clearSession(): void {
    try {
      fs.unlinkSync(this.filePath);
    } catch {
      // Ignore errors (e.g. file doesn't exist)
    }
  }

  /**
   * Returns true if a session file exists on disk.
   */
  hasActiveSession(): boolean {
    return fs.existsSync(this.filePath);
  }
}
