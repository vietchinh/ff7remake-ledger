// Words that would hint at content a page doesn't show (a count, "more", what's
// "left", a total, dresses before the Outfits tab): the page shell and the
// Choices tab never use them, under any scope.
import assert from "node:assert/strict";

export const HINT_WORDS: readonly RegExp[] = [/\bsix\b/i, /\bmore\b/i, /\bremaining\b/i, /\bleft\b/i, /\btotal\b/i, /dress/i];

/** Fails on any of the patterns (by default the hint words) in the text. */
export function assertNone(text: string, patterns: readonly RegExp[] = HINT_WORDS): void {
  for (const pattern of patterns) assert.doesNotMatch(text, pattern);
}
