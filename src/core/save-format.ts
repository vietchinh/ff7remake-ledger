// Layout of an FF7 Remake Intergrade (PC) slot save: what every feature
// reads. Found by reading the game's Play Log code (UEndMainPlaylogList), its
// StoryFlag table and data tables in memory, and comparing 34 saves; see
// docs/save-format.md. Offsets only one feature reads live with that feature.

export const SAVE_LAYOUT = Object.freeze({
  size: 9_434_752,
  magic: "RESD",
  magicOffset: 0x10,
  // The game's flag reader returns false for every flag unless this uint32 is 7
  // (it compares the save's version, GameInstance+0x890, against 7).
  versionOffset: 0x20,
  version: 7,
  // Byte 0x28 follows where the save was made rather than the chapter: it
  // matches chapter - 1 in most places, but 31 saves showed Chapters 8, 9
  // and a replayed 14 all at 8, Chapters 16-18 all at 16, and Chapter Select
  // never changing it on its own. So the chapter being played is read from the
  // "chapter started" story flags below; this byte is only the fallback.
  areaOffset: 0x28,
  // Area bytes from here on would be past the main game: the Chapter table's
  // INTERmission rows have ids 22 / 23 (bytes 21 / 22), and ids 20 / 21 are
  // placeholders. Inferred from the table only; no INTERmission save has been
  // seen yet, and the byte follows the save area, so it's used together with
  // "no main-game chapter-started flag".
  firstIntermissionAreaByte: 20,
  storyFlagsOffset: 0x42780, // story flag n = byte offset + n/8, bit n%8
});

/** One of the main story's 18 chapters. */
export type ChapterNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18;
export const CHAPTER_NUMBERS: readonly ChapterNumber[] = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18] as const);

// stfSeeChangeCloth_00.._08: one permanent flag per Wall Market dress,
// interleaved by character column (Cloud 0, Tifa 1, Aerith 2) across three
// dress slots. The Play Log and the Outfits tab both read them. "Seen" follows
// the game's own flag name; both tabs count a set flag as the dress owned.
export const SEEN_DRESS_FIRST_FLAG = 150;

/**
 * Every dress is first seen at the very end of Chapter 9, whatever decides it
 * earlier (Tifa's in Chapter 3, Aerith's in Chapter 8): neither tab shows
 * anything about dresses before the spoiler gate shows that chapter.
 */
export const DRESS_CHAPTER: ChapterNumber = 9;

export const PROGRESS_FLAGS = Object.freeze({
  // One flag per chapter (chapter n = first + n - 1). Set when the chapter
  // starts; Chapter Select rewinds them to the replayed chapter's timeline.
  chapterVisitedFirst: 850,
  // Only the chapter currently being played (chapter n = first + n - 1),
  // Chapter Select replays included.
  chapterStartedFirst: 800,
  // Permanent once the ending has been seen; Chapter Select requires it.
  gameCleared: 1010,
});
