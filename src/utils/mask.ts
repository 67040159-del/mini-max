/**
 * Word masking and "Unveil a Letter" hint calculation following GWC rules:
 * - Short words (<= 5 letters): show 2 hint letters (e.g., A _ K for ASK)
 *   - Edge case: 2-letter words (e.g., DO, GO, IS) show 1 hint letter so at least 1 blank remains.
 * - Long words (> 5 letters): show 3 hint letters (e.g., A N _ _ _ R for ANSWER)
 * - Non-alphabetic separators (e.g., '-' in X-ray) are always visible and never count as blanks.
 */

export function isLetter(ch: string): boolean {
  return /[a-zA-Z]/.test(ch);
}

export function getAlphaIndices(word: string): number[] {
  const indices: number[] = [];
  for (let i = 0; i < word.length; i++) {
    if (isLetter(word[i])) {
      indices.push(i);
    }
  }
  return indices;
}

export function getInitialHintCount(word: string): number {
  const len = getAlphaIndices(word).length;
  if (len <= 2) return 1;
  if (len <= 5) return 2;
  return 3;
}

export function getInitialRevealedIndices(word: string): Set<number> {
  const alpha = getAlphaIndices(word);
  const len = alpha.length;
  const revealed = new Set<number>();

  if (len === 0) return revealed;
  if (len <= 2) {
    revealed.add(alpha[0]);
    return revealed;
  }

  if (len <= 5) {
    // 2 hints: first and last letter (e.g., A _ K for ASK, C _ _ _ Y for CARRY)
    revealed.add(alpha[0]);
    revealed.add(alpha[len - 1]);
    return revealed;
  }

  // > 5 letters: 3 hints
  revealed.add(alpha[0]);
  revealed.add(alpha[len - 1]);
  if (len <= 7) {
    // e.g., ANSWER -> A N _ _ _ R
    revealed.add(alpha[1]);
  } else {
    // Longer words distribute the third hint near the middle for readability
    revealed.add(alpha[Math.floor(len / 2)]);
  }

  return revealed;
}

/**
 * Returns the leftmost unrevealed alphabetic index (for "Unveil a Letter").
 * Returns null if all alphabetic positions are already revealed.
 */
export function getNextUnveilIndex(word: string, revealed: Set<number>): number | null {
  for (let i = 0; i < word.length; i++) {
    if (isLetter(word[i]) && !revealed.has(i)) {
      return i;
    }
  }
  return null;
}

/**
 * Formats the masked word as spaced uppercase characters for preview (e.g., "A _ K").
 */
export function formatMaskedWord(word: string, revealed: Set<number>): string {
  return word
    .split('')
    .map((ch, idx) => {
      if (!isLetter(ch)) return ch;
      return revealed.has(idx) ? ch.toUpperCase() : '_';
    })
    .join(' ');
}

export function normalizeWord(str: string): string {
  return str.trim().toLowerCase();
}

/**
 * Counts how many editable letter positions match the target word in the exact slot.
 */
export function countExactMatches(target: string, guessChars: string[], revealed: Set<number>): number {
  let matches = 0;
  for (let i = 0; i < target.length; i++) {
    if (!isLetter(target[i]) || revealed.has(i)) continue;
    if ((guessChars[i] ?? '').toLowerCase() === target[i].toLowerCase()) {
      matches++;
    }
  }
  return matches;
}

/**
 * Replaces occurrences of the target word inside an English sentence with blanks so
 * pre-answer example clues never spoil the word.
 */
export function blankWordInSentence(sentence: string, word: string): string {
  if (!sentence || !word) return sentence;
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return sentence.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '_____');
}

