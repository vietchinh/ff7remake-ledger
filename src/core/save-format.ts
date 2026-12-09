// Layout of an FF7 Remake Intergrade (PC) slot save: where the story flags and
// the chapter-progress flags live. Found by reading the game's StoryFlag table
// from memory and comparing 34 saves; see docs/save-format.md.

export interface SaveLayout {
  readonly size: number;
  readonly magic: string;
  readonly magicOffset: number;
  readonly storyFlagsOffset: number;
}

export interface ProgressFlags {
  readonly chapterVisitedFirst: number;
  readonly chapterStartedFirst: number;
  readonly gameCleared: number;
}

export const SAVE_LAYOUT: SaveLayout = Object.freeze({
  size: 9_434_752,
  magic: "RESD",
  magicOffset: 0x10,
  storyFlagsOffset: 0x42780, // story flag n = byte offset + n/8, bit n%8
});

export const CHAPTER_COUNT = 18;

export const PROGRESS_FLAGS: ProgressFlags = Object.freeze({
  // One flag per chapter (chapter n = first + n - 1). Set when the chapter
  // starts; Chapter Select rewinds them to the replayed chapter's timeline.
  chapterVisitedFirst: 850,
  // Only the chapter currently being played (chapter n = first + n - 1).
  chapterStartedFirst: 800,
  // Permanent once the ending has been seen; Chapter Select requires it.
  gameCleared: 1010,
});
