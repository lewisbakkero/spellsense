import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fc from 'fast-check';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { AudioManager, AudioPlayer } from '../src/services/AudioManager';

// Feature: ttrs-spelling-app, Property 5: Audio replay without error
describe('Property 5: Audio replay without error', () => {
  let tmpDir: string;
  let audioFile: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audio-prop5-'));
    audioFile = path.join(tmpDir, 'word.mp3');
    fs.writeFileSync(audioFile, 'fake audio');
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  /**
   * **Validates: Requirements 3.3**
   *
   * For any word with a valid audio file, calling the replay function any
   * number of times (1 to N) should never produce an error and should always
   * resolve successfully.
   */
  it('replaying a valid word N times never produces an error', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 20 }),
        async (replayCount) => {
          const player: AudioPlayer = { play: async () => {} };
          const audioMap = new Map([['w-test', audioFile]]);
          const mgr = new AudioManager(audioMap, player);

          // Play the word first
          await mgr.playWord('w-test');

          // Replay N times — should never throw
          for (let i = 0; i < replayCount; i++) {
            await expect(mgr.replayCurrentWord()).resolves.toBeUndefined();
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: ttrs-spelling-app, Property 6: Graceful audio failure
describe('Property 6: Graceful audio failure', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audio-prop6-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  /**
   * **Validates: Requirements 3.4**
   *
   * For any word ID whose audio file does not exist or cannot be loaded,
   * the audio manager should reject with a descriptive error (not crash).
   */
  it('rejects with descriptive error for missing audio files', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.stringMatching(/^[a-zA-Z0-9_-]{1,30}$/),
        async (wordId) => {
          const player: AudioPlayer = { play: async () => {} };

          // Case 1: wordId not in map at all
          const emptyMap = new Map<string, string>();
          const mgr1 = new AudioManager(emptyMap, player);
          await expect(mgr1.playWord(wordId)).rejects.toThrow(/audio unavailable/i);

          // Case 2: wordId mapped to a non-existent file
          const missingPath = path.join(tmpDir, `nonexistent-${wordId}.mp3`);
          const mapWithMissing = new Map([[wordId, missingPath]]);
          const mgr2 = new AudioManager(mapWithMissing, player);
          await expect(mgr2.playWord(wordId)).rejects.toThrow(/audio unavailable/i);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('rejects with descriptive error when player fails to load', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.stringMatching(/^[a-zA-Z0-9_-]{1,20}$/),
        async (wordId) => {
          const audioFile = path.join(tmpDir, `${wordId}.mp3`);
          fs.writeFileSync(audioFile, 'fake');

          const failPlayer: AudioPlayer = {
            play: async () => { throw new Error('Failed to load audio'); },
          };
          const audioMap = new Map([[wordId, audioFile]]);
          const mgr = new AudioManager(audioMap, failPlayer);

          // Should reject (not crash) with a descriptive error
          await expect(mgr.playWord(wordId)).rejects.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });
});
