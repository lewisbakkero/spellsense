/**
 * Analyses a typed attempt vs the target word and returns which
 * spelling patterns the error matches.
 */

const DOUBLE_LETTER_PATTERNS: Record<string, string> = {
  c: 'double-c',
  m: 'double-m',
  s: 'double-s',
  r: 'double-r',
  l: 'double-l',
  f: 'double-f',
  t: 'double-t',
  p: 'double-p',
  g: 'double-g',
  e: 'double-e',
};

const SILENT_LETTER_CHECKS: Array<{
  pattern: string;
  test: (typed: string, target: string) => boolean;
}> = [
  {
    pattern: 'silent-h',
    test: (typed, target) => {
      // rh → r, wh → w, gh silent, honest → onest
      if (target.startsWith('rh') && typed.startsWith('r') && !typed.startsWith('rh')) return true;
      if (target.includes('gh') && !typed.includes('gh')) return true;
      if (target.startsWith('h') && !typed.startsWith('h') && /^[aeiou]/.test(typed)) return true;
      return false;
    },
  },
  {
    pattern: 'silent-g',
    test: (typed, target) => {
      if (target.includes('gn') && !typed.includes('gn')) return true;
      if (target.includes('ign') && !typed.includes('ign')) return true;
      return false;
    },
  },
  {
    pattern: 'silent-c',
    test: (typed, target) => {
      if (target.includes('sc') && typed.includes('s') && !typed.includes('sc')) return true;
      if (target.includes('ck') && !typed.includes('ck')) return true;
      return false;
    },
  },
  {
    pattern: 'silent-w',
    test: (typed, target) => {
      if (target.startsWith('wr') && typed.startsWith('r') && !typed.startsWith('wr')) return true;
      if (target.includes('aw') && !typed.includes('aw') && typed.includes('a')) return true;
      if (target.includes('wk') && !typed.includes('wk')) return true;
      return false;
    },
  },
  {
    pattern: 'silent-d',
    test: (typed, target) => {
      // e.g. soldier → solier
      if (target.includes('dj') && !typed.includes('dj')) return true;
      if (target.includes('dg') && !typed.includes('dg')) return true;
      if (target.includes('ld') && typed.includes('l') && !typed.includes('ld')) return true;
      return false;
    },
  },
  {
    pattern: 'silent-f',
    test: (typed, target) => {
      // e.g. twelfth → twelth
      if (target.includes('lf') && !typed.includes('lf') && typed.includes('l')) return true;
      return false;
    },
  },
];

const SUFFIX_SWAPS: Array<{ pattern: string; a: string; b: string }> = [
  { pattern: 'tion-sion', a: 'tion', b: 'sion' },
  { pattern: 'tion-sion', a: 'tion', b: 'shun' },
  { pattern: 'tion-sion', a: 'sion', b: 'tion' },
  { pattern: 'ous-ious', a: 'ous', b: 'ious' },
  { pattern: 'ous-ious', a: 'ious', b: 'ous' },
  { pattern: 'ous-ious', a: 'ous', b: 'us' },
  { pattern: 'ible-able', a: 'ible', b: 'able' },
  { pattern: 'ible-able', a: 'able', b: 'ible' },
  { pattern: 'ence-ance', a: 'ence', b: 'ance' },
  { pattern: 'ence-ance', a: 'ance', b: 'ence' },
  { pattern: 'ent-ant', a: 'ent', b: 'ant' },
  { pattern: 'ent-ant', a: 'ant', b: 'ent' },
  { pattern: 'ary-ery', a: 'ary', b: 'ery' },
  { pattern: 'ary-ery', a: 'ery', b: 'ary' },
  { pattern: 'al-el', a: 'al', b: 'el' },
  { pattern: 'al-el', a: 'el', b: 'al' },
];

/**
 * Classifies the error patterns present in a misspelling.
 *
 * @param typed - What the learner typed
 * @param target - The correct spelling
 * @param wordPatterns - The patterns tagged on this word in the word bank
 * @returns Array of pattern IDs that the error matched (intersected with wordPatterns)
 */
export function classifyError(
  typed: string,
  target: string,
  wordPatterns: string[],
): string[] {
  const typedLower = typed.toLowerCase();
  const targetLower = target.toLowerCase();

  if (typedLower === targetLower) return [];

  const detected = new Set<string>();

  // 1. Double letter dropped
  for (const [letter, patternId] of Object.entries(DOUBLE_LETTER_PATTERNS)) {
    const doubleLetter = letter + letter;
    if (targetLower.includes(doubleLetter) && !typedLower.includes(doubleLetter)) {
      detected.add(patternId);
    }
  }

  // 2. Silent letter omitted
  for (const check of SILENT_LETTER_CHECKS) {
    if (check.test(typedLower, targetLower)) {
      detected.add(check.pattern);
    }
  }

  // 3. ie/ei swap
  if (
    (targetLower.includes('ei') && typedLower.includes('ie') && !targetLower.includes('ie')) ||
    (targetLower.includes('ie') && typedLower.includes('ei') && !targetLower.includes('ei'))
  ) {
    detected.add('ie-ei-swap');
  }

  // 4. Suffix confusion
  for (const swap of SUFFIX_SWAPS) {
    if (targetLower.endsWith(swap.a) && typedLower.endsWith(swap.b)) {
      detected.add(swap.pattern);
    }
  }

  // 5. Schwa vowel wrong — wrong vowel in unstressed position
  // Simple heuristic: if the words are the same length and differ only in vowels
  if (typedLower.length === targetLower.length) {
    const vowels = new Set('aeiou');
    let vowelDiffOnly = true;
    let hasVowelDiff = false;
    for (let i = 0; i < targetLower.length; i++) {
      if (typedLower[i] !== targetLower[i]) {
        if (vowels.has(targetLower[i]) || vowels.has(typedLower[i])) {
          hasVowelDiff = true;
        } else {
          vowelDiffOnly = false;
        }
      }
    }
    if (vowelDiffOnly && hasVowelDiff) {
      detected.add('schwa-vowel');
    }
  }

  // 6. OUGH pattern errors
  if (targetLower.includes('ough') && !typedLower.includes('ough')) {
    detected.add('ough-pattern');
  }

  // 7. GHT pattern errors
  if (targetLower.includes('ght') && !typedLower.includes('ght')) {
    detected.add('ght-pattern');
  }

  // 8. PH sound errors
  if (targetLower.includes('ph') && !typedLower.includes('ph')) {
    detected.add('ph-sound');
  }

  // 9. CH sound errors
  if (targetLower.includes('ch') && !typedLower.includes('ch')) {
    detected.add('ch-sound');
  }

  // Intersect detected patterns with the word's tagged patterns
  const matched = wordPatterns.filter((p) => detected.has(p));

  // If no specific pattern detected but the word was wrong, return all the word's patterns
  if (matched.length === 0) {
    return [...wordPatterns];
  }

  return matched;
}
