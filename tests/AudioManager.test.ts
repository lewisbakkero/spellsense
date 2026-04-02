import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { AudioManager, AudioPlayer } from '../src/services/AudioManager';

/** A mock player that always succeeds. */
function makeSuccessPlayer(): AudioPlayer {
  return { play: vi.fn().mockResolvedValue(undefined) };
}

/** A mock player that always fails. */
function makeFailPlayer(): AudioPlayer {
  return { play: vi.fn().mockRejectedValue(new Error('Playback failed')) };
}

describe('AudioManager', () => {
  let tmpDir: string;
  let existingFile: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audio-test-'));
    existingFile = path.join(tmpDir, 'cat.mp3');
    fs.writeFileSync(existingFile, 'fake audio data');
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  function makeMap(entries: [string, string][]): Map<string, string> {
    return new Map(entries);
  }

  describe('playWord', () => {
    it('plays audio for a valid word with existing file', async () => {
      const player = makeSuccessPlayer();
      const mgr = new AudioManager(makeMap([['w-cat', existingFile]]), player);
      await expect(mgr.playWord('w-cat')).resolves.toBeUndefined();
      expect(player.play).toHaveBeenCalledWith(existingFile, 0.7);
    });

    it('rejects when wordId is not in the map', async () => {
      const player = makeSuccessPlayer();
      const mgr = new AudioManager(makeMap([]), player);
      await expect(mgr.playWord('w-unknown')).rejects.toThrow('no audio file mapped');
    });

    it('rejects when audio file does not exist on disk', async () => {
      const player = makeSuccessPlayer();
      const missingPath = path.join(tmpDir, 'missing.mp3');
      const mgr = new AudioManager(makeMap([['w-missing', missingPath]]), player);
      await expect(mgr.playWord('w-missing')).rejects.toThrow('file not found');
    });

    it('rejects when player fails', async () => {
      const player = makeFailPlayer();
      const mgr = new AudioManager(makeMap([['w-cat', existingFile]]), player);
      await expect(mgr.playWord('w-cat')).rejects.toThrow('Playback failed');
    });
  });

  describe('replayCurrentWord', () => {
    it('rejects when no word has been played yet', async () => {
      const player = makeSuccessPlayer();
      const mgr = new AudioManager(makeMap([['w-cat', existingFile]]), player);
      await expect(mgr.replayCurrentWord()).rejects.toThrow('no word has been played');
    });

    it('replays the last played word', async () => {
      const player = makeSuccessPlayer();
      const mgr = new AudioManager(makeMap([['w-cat', existingFile]]), player);
      await mgr.playWord('w-cat');
      await expect(mgr.replayCurrentWord()).resolves.toBeUndefined();
      expect(player.play).toHaveBeenCalledTimes(2);
    });

    it('can replay multiple times without error', async () => {
      const player = makeSuccessPlayer();
      const mgr = new AudioManager(makeMap([['w-cat', existingFile]]), player);
      await mgr.playWord('w-cat');
      await mgr.replayCurrentWord();
      await mgr.replayCurrentWord();
      await mgr.replayCurrentWord();
      expect(player.play).toHaveBeenCalledTimes(4);
    });
  });

  describe('setVolume / getVolume', () => {
    it('defaults to 0.7', () => {
      const mgr = new AudioManager(makeMap([]), makeSuccessPlayer());
      expect(mgr.getVolume()).toBe(0.7);
    });

    it('sets volume within range', () => {
      const mgr = new AudioManager(makeMap([]), makeSuccessPlayer());
      mgr.setVolume(0.5);
      expect(mgr.getVolume()).toBe(0.5);
    });

    it('clamps volume below 0 to 0', () => {
      const mgr = new AudioManager(makeMap([]), makeSuccessPlayer());
      mgr.setVolume(-0.5);
      expect(mgr.getVolume()).toBe(0.0);
    });

    it('clamps volume above 1 to 1', () => {
      const mgr = new AudioManager(makeMap([]), makeSuccessPlayer());
      mgr.setVolume(1.5);
      expect(mgr.getVolume()).toBe(1.0);
    });

    it('passes current volume to player on playWord', async () => {
      const player = makeSuccessPlayer();
      const mgr = new AudioManager(makeMap([['w-cat', existingFile]]), player);
      mgr.setVolume(0.3);
      await mgr.playWord('w-cat');
      expect(player.play).toHaveBeenCalledWith(existingFile, 0.3);
    });
  });

  describe('isAudioAvailable', () => {
    it('returns true when file exists', () => {
      const mgr = new AudioManager(makeMap([['w-cat', existingFile]]), makeSuccessPlayer());
      expect(mgr.isAudioAvailable('w-cat')).toBe(true);
    });

    it('returns false when wordId not in map', () => {
      const mgr = new AudioManager(makeMap([]), makeSuccessPlayer());
      expect(mgr.isAudioAvailable('w-unknown')).toBe(false);
    });

    it('returns false when file does not exist on disk', () => {
      const missingPath = path.join(tmpDir, 'missing.mp3');
      const mgr = new AudioManager(makeMap([['w-missing', missingPath]]), makeSuccessPlayer());
      expect(mgr.isAudioAvailable('w-missing')).toBe(false);
    });
  });
});
