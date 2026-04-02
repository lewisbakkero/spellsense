import * as fs from 'fs';

/**
 * Manages audio playback for word pronunciations.
 *
 * Designed for testability:
 * - Constructor takes a map of wordId -> audioFilePath
 * - An optional AudioPlayer interface abstracts the actual playback (HTML5 Audio in Electron)
 * - setVolume/getVolume clamp to 0.0–1.0
 */

/** Abstraction over the actual audio playback mechanism. */
export interface AudioPlayer {
  play(filePath: string, volume: number): Promise<void>;
}

export class AudioManager {
  private audioMap: Map<string, string>;
  private player: AudioPlayer;
  private volume: number = 0.7;
  private lastWordId: string | null = null;

  constructor(audioMap: Map<string, string>, player: AudioPlayer) {
    this.audioMap = audioMap;
    this.player = player;
  }

  /**
   * Plays the pronunciation for the given wordId.
   * Rejects with a descriptive error if the audio file is missing or playback fails.
   */
  async playWord(wordId: string): Promise<void> {
    const filePath = this.audioMap.get(wordId);
    if (!filePath) {
      throw new Error(`Audio unavailable: no audio file mapped for word "${wordId}".`);
    }
    if (!fs.existsSync(filePath)) {
      throw new Error(`Audio unavailable: file not found at "${filePath}" for word "${wordId}".`);
    }
    this.lastWordId = wordId;
    await this.player.play(filePath, this.volume);
  }

  /**
   * Replays the last played word. Rejects if no word has been played yet.
   */
  async replayCurrentWord(): Promise<void> {
    if (!this.lastWordId) {
      throw new Error('Audio replay failed: no word has been played yet.');
    }
    await this.playWord(this.lastWordId);
  }

  /** Sets volume, clamped to 0.0–1.0. */
  setVolume(level: number): void {
    this.volume = Math.max(0.0, Math.min(1.0, level));
  }

  /** Returns the current volume (0.0–1.0). */
  getVolume(): number {
    return this.volume;
  }

  /** Checks whether an audio file exists for the given wordId. */
  isAudioAvailable(wordId: string): boolean {
    const filePath = this.audioMap.get(wordId);
    if (!filePath) {
      return false;
    }
    return fs.existsSync(filePath);
  }
}
