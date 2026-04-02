import * as fs from 'fs';
import { AppSettings, DEFAULT_SETTINGS } from '../shared/types';

/**
 * Manages user preferences stored in a local JSON file.
 * Creates the file with defaults if missing, and recovers gracefully from corruption.
 */
export class SettingsManager {
  private filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  /**
   * Reads and returns the current settings from the JSON file.
   * If the file is missing, creates it with DEFAULT_SETTINGS.
   * If the file contains invalid JSON, falls back to DEFAULT_SETTINGS.
   */
  getSettings(): AppSettings {
    try {
      const data = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(data) as AppSettings;
      return parsed;
    } catch {
      // Missing file or corrupted JSON — create with defaults
      this.writeSettings(DEFAULT_SETTINGS);
      return { ...DEFAULT_SETTINGS };
    }
  }

  /**
   * Merges a partial settings object into the current settings and writes to file.
   * Enforces font size minimum of 24 and volume clamped to 0.0–1.0.
   */
  updateSettings(partial: Partial<AppSettings>): void {
    const current = this.getSettings();
    const merged: AppSettings = { ...current, ...partial };

    // Enforce font size minimum of 24
    if (merged.fontSize < 24) {
      merged.fontSize = 24;
    }

    // Clamp volume to 0.0–1.0
    if (merged.volume < 0) {
      merged.volume = 0;
    } else if (merged.volume > 1) {
      merged.volume = 1;
    }

    this.writeSettings(merged);
  }

  /**
   * Resets settings to DEFAULT_SETTINGS by writing them to the file.
   */
  resetToDefaults(): void {
    this.writeSettings(DEFAULT_SETTINGS);
  }

  private writeSettings(settings: AppSettings): void {
    fs.writeFileSync(this.filePath, JSON.stringify(settings, null, 2), 'utf-8');
  }
}
