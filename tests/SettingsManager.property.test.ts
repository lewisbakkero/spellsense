import { describe, it, expect, afterEach } from 'vitest';
import fc from 'fast-check';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { SettingsManager } from '../src/services/SettingsManager';
import { DEFAULT_SETTINGS } from '../src/shared/types';

let tmpDirs: string[] = [];

afterEach(() => {
  for (const dir of tmpDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  tmpDirs = [];
});

function makeTmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'settings-prop-'));
  tmpDirs.push(dir);
  return dir;
}

// Feature: ttrs-spelling-app, Property 7: Font size minimum enforcement
describe('Property 7: Font size minimum enforcement', () => {
  /**
   * Validates: Requirements 4.2
   *
   * For any font size value provided to the settings manager, the stored
   * font size should never be less than 24. Values below 24 should be clamped.
   */

  it('stored font size is always >= 24 for any input value', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1000, max: 1000, noNaN: true, noDefaultInfinity: true }),
        (fontSize) => {
          const tmpDir = makeTmpDir();
          const filePath = path.join(tmpDir, 'settings.json');
          const manager = new SettingsManager(filePath);

          manager.updateSettings({ fontSize });

          const stored = manager.getSettings();
          expect(stored.fontSize).toBeGreaterThanOrEqual(24);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('preserves font size values that are >= 24', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 24, max: 1000, noNaN: true, noDefaultInfinity: true }),
        (fontSize) => {
          const tmpDir = makeTmpDir();
          const filePath = path.join(tmpDir, 'settings.json');
          const manager = new SettingsManager(filePath);

          manager.updateSettings({ fontSize });

          const stored = manager.getSettings();
          expect(stored.fontSize).toBe(fontSize);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('clamps font size values below 24 to exactly 24', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1000, max: 23.999, noNaN: true, noDefaultInfinity: true }),
        (fontSize) => {
          const tmpDir = makeTmpDir();
          const filePath = path.join(tmpDir, 'settings.json');
          const manager = new SettingsManager(filePath);

          manager.updateSettings({ fontSize });

          const stored = manager.getSettings();
          expect(stored.fontSize).toBe(24);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: ttrs-spelling-app, Property 17: Missing settings file creates defaults
describe('Property 17: Missing settings file creates defaults', () => {
  /**
   * Validates: Requirements 9.5
   *
   * For any startup scenario where the settings file does not exist, the
   * settings manager should create a file containing the default settings
   * values and proceed without error.
   */

  it('creates a file with DEFAULT_SETTINGS when the file does not exist', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[a-zA-Z0-9_-]{1,20}\.json$/),
        (fileName) => {
          const tmpDir = makeTmpDir();
          const filePath = path.join(tmpDir, fileName);

          // File should not exist yet
          expect(fs.existsSync(filePath)).toBe(false);

          const manager = new SettingsManager(filePath);
          const settings = manager.getSettings();

          // Should return defaults without error
          expect(settings).toEqual(DEFAULT_SETTINGS);

          // File should now exist on disk
          expect(fs.existsSync(filePath)).toBe(true);

          // File contents should match DEFAULT_SETTINGS
          const written = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
          expect(written).toEqual(DEFAULT_SETTINGS);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('does not throw for any non-existent path within a valid directory', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[a-z]{1,10}$/),
        (name) => {
          const tmpDir = makeTmpDir();
          const filePath = path.join(tmpDir, `${name}-settings.json`);

          const manager = new SettingsManager(filePath);

          // Should not throw
          expect(() => manager.getSettings()).not.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });
});
