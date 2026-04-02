import { ComparisonResult, WordAttempt } from '../shared/types';

/**
 * Handles keyboard input validation, word comparison, accuracy calculation,
 * and hint positioning for the spelling exercise.
 */

/**
 * Returns true if the key is an accepted input: a–z, A–Z, Backspace, or Enter.
 * Rejects everything else (digits, symbols, modifier keys, etc.).
 */
export function isValidKeyPress(key: string): boolean {
  if (key === 'Backspace' || key === 'Enter') {
    return true;
  }
  // Accept only single alphabetic characters
  return key.length === 1 && /^[a-zA-Z]$/.test(key);
}

/**
 * Case-insensitive comparison of typed vs target word.
 * Returns whether they match and an array of indices where characters differ.
 * Positions beyond the shorter string are marked as incorrect.
 */
export function compareWords(typed: string, target: string): ComparisonResult {
  const typedLower = typed.toLowerCase();
  const targetLower = target.toLowerCase();

  if (typedLower === targetLower) {
    return { isMatch: true, incorrectPositions: [] };
  }

  const incorrectPositions: number[] = [];
  const maxLen = Math.max(typedLower.length, targetLower.length);

  for (let i = 0; i < maxLen; i++) {
    if (typedLower[i] !== targetLower[i]) {
      incorrectPositions.push(i);
    }
  }

  return { isMatch: false, incorrectPositions };
}

/**
 * Calculates accuracy as the percentage of words typed correctly on the first attempt.
 * Returns a number 0–100. Returns 0 if the attempts array is empty.
 */
export function calculateAccuracy(attempts: WordAttempt[]): number {
  if (attempts.length === 0) {
    return 0;
  }

  const correctFirstAttempt = attempts.filter(
    (a) => a.correct && a.attempts === 1
  ).length;

  return (correctFirstAttempt / attempts.length) * 100;
}

/**
 * Returns the index of the first character where typed differs from target (case-insensitive).
 * If typed is shorter than target, returns typed.length.
 * If typed matches target, returns -1.
 */
export function getHintPosition(typed: string, target: string): number {
  const typedLower = typed.toLowerCase();
  const targetLower = target.toLowerCase();

  if (typedLower === targetLower) {
    return -1;
  }

  const minLen = Math.min(typedLower.length, targetLower.length);

  for (let i = 0; i < minLen; i++) {
    if (typedLower[i] !== targetLower[i]) {
      return i;
    }
  }

  // Strings match up to minLen but differ in length
  return minLen;
}
