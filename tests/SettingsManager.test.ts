import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { SettingsManager } from '../src/services/SettingsManager';
import { DEFAULT_SETTINGS } from '../src/shared/types';

describe('SettingsManager', () => {
  let tmpDir: string;
  let settingsPath: string;
  let manager: SettingsManager;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'settings-test-'));
    settingsPath = path.join(tmpDir, 'settings.json');
    manager = new SettingsManager(settingsPath);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  describe('getSettings', () => {
    it('returns settings from an existing file', () => {
      const custom = {
        backgroundColour: 'light-blue' as const,
        volume: 0.5,
        showContextSentences: true,
        fontSize: 32,
      };
      fs.writeFileSync(settingsPath, JSON.stringify(custom, null, 2), 'utf-8');

      const result = manager.getSettings();
      expect(result).toEqual(custom);
    });

    it('creates file with defaults when file is missing', () => {
      const result = manager.getSettings();
      expect(result).toEqual(DEFAULT_SETTINGS);
      expect(fs.existsSync(settingsPath)).toBe(true);

      const written = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      expect(written).toEqual(DEFAULT_SETTINGS);
    });

    it('falls back to defaults on corrupted JSON', () => {
      fs.writeFileSync(settingsPath, '{not valid json!!!', 'utf-8');

      const result = manager.getSettings();
      expect(result).toEqual(DEFAULT_SETTINGS);
    });
  });

  describe('updateSettings', () => {
    it('merges partial settings into current', () => {
      manager.getSettings(); // creates defaults
      manager.updateSettings({ volume: 0.3 });

      const result = manager.getSettings();
      expect(result.volume).toBe(0.3);
      expect(result.backgroundColour).toBe('cream');
      expect(result.fontSize).toBe(24);
    });

    it('clamps font size to minimum 24', () => {
      manager.updateSettings({ fontSize: 10 });
      expect(manager.getSettings().fontSize).toBe(24);
    });

    it('allows font size of exactly 24', () => {
      manager.updateSettings({ fontSize: 24 });
      expect(manager.getSettings().fontSize).toBe(24);
    });

    it('allows font size above 24', () => {
      manager.updateSettings({ fontSize: 48 });
      expect(manager.getSettings().fontSize).toBe(48);
    });

    it('clamps volume below 0 to 0', () => {
      manager.updateSettings({ volume: -0.5 });
      expect(manager.getSettings().volume).toBe(0);
    });

    it('clamps volume above 1 to 1', () => {
      manager.updateSettings({ volume: 1.5 });
      expect(manager.getSettings().volume).toBe(1);
    });

    it('allows volume at boundaries 0 and 1', () => {
      manager.updateSettings({ volume: 0 });
      expect(manager.getSettings().volume).toBe(0);

      manager.updateSettings({ volume: 1 });
      expect(manager.getSettings().volume).toBe(1);
    });

    it('persists changes to file', () => {
      manager.updateSettings({ backgroundColour: 'light-green', fontSize: 30 });

      const raw = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      expect(raw.backgroundColour).toBe('light-green');
      expect(raw.fontSize).toBe(30);
    });
  });

  describe('resetToDefaults', () => {
    it('resets settings to DEFAULT_SETTINGS', () => {
      manager.updateSettings({ fontSize: 48, volume: 0.2, backgroundColour: 'light-blue' });
      manager.resetToDefaults();

      const result = manager.getSettings();
      expect(result).toEqual(DEFAULT_SETTINGS);
    });

    it('writes defaults to file', () => {
      manager.updateSettings({ fontSize: 48 });
      manager.resetToDefaults();

      const raw = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      expect(raw).toEqual(DEFAULT_SETTINGS);
    });
  });
});
