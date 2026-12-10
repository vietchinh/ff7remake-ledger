// A small spoiler lexicon built from the app's own data: every name the Play
// Log can print (enemies, areas, items, courses, odd jobs, skills, reports),
// every Choices entry's titles and every chapter title, each with the first chapter it belongs to, and
// whether only a cleared game can have it. The sweep tests look for these
// terms in rendered pages above their chapter.
import type { ItemChapter } from "../../src/core/spoiler-gate.ts";
import { CHAPTERS } from "../../src/features/choices/catalogue.ts";
import { CHAPTER_TITLES, ENEMY_SKILLS, ROW_GATES, type PlayLogRowId } from "../../src/features/playlog/catalogue.ts";
import { BATTLE_REPORTS } from "../../src/features/playlog/data/battle-reports.ts";
import { COLOSSEUM_COURSES } from "../../src/features/playlog/data/colosseum.ts";
import { AREA_CHAPTERS } from "../../src/features/playlog/data/enemy-areas.ts";
import { ENEMY_BOOK } from "../../src/features/playlog/data/enemy-book.ts";
import { MANUSCRIPTS } from "../../src/features/playlog/data/manuscripts.ts";
import { MUSIC_DISCS } from "../../src/features/playlog/data/music-discs.ts";
import { ODD_JOBS } from "../../src/features/playlog/data/odd-jobs.ts";
import { WEAPONS } from "../../src/features/playlog/data/weapons.ts";
import { enemyIntelEntry } from "../../src/features/playlog/enemy-names.ts";

export interface LexiconTerm {
  readonly term: string;
  /** A number, or beyond every cap ("intermission", "unknown"). */
  readonly chapter: ItemChapter;
  readonly requiresClear: boolean;
}

const term = (name: string, chapter: ItemChapter, requiresClear = false): LexiconTerm => ({ term: name, chapter, requiresClear });

const JUKEBOX_NUMBER = /^\d+\. /;

// The Play Log's row labels (the game's own), with the chapter each row shows
// from; also so a label isn't read as a shorter name inside it ("Weapon
// Abilities" is a Battle Intel report too).
const ROW_LABELS: Readonly<Record<PlayLogRowId, string>> = {
  "battle-reports": "Battle Intel Reports Completed", "colosseum": "Colosseum Challenges Completed",
  "combat-simulator": "Shinra Combat Simulation Battles Completed", "odd-jobs": "Odd Jobs Completed",
  "enemy-intel": "Enemy Intel Collected", "enemies-assessed": "Enemies Assessed", "enemy-skills": "Enemy Skills Learned",
  "manuscripts": "Manuscripts Obtained", "music-discs": "Music Discs Collected", "weapon-abilities": "Weapon Abilities Learned",
  "dresses-cloud": "Cloud's Dresses Obtained", "dresses-tifa": "Tifa's Dresses Obtained", "dresses-aerith": "Aerith's Dresses Obtained",
  "chapter-14": "Chapter 14 Resolutions Witnessed", "hard-chapters": "Chapters Cleared on Hard Difficulty",
};
const rowLabelTerm = ([id, label]: readonly [string, string]): LexiconTerm => {
  const gate = ROW_GATES[id as PlayLogRowId];
  return term(label, gate?.chapter ?? 1, gate?.requiresClear ?? false);
};

// Choices entries by their titles ("Bomb timer" is Chapter 1's, not the Chapter 9 enemy).
const choiceTerms = CHAPTERS.flatMap(({ number, entries }) =>
  entries.flatMap((entry) => [entry.title, ...(entry.kind === "choice" ? [entry.shortTitle] : [])].map((title) => term(title, number))));

const ALL_TERMS: readonly LexiconTerm[] = [
  ...choiceTerms,
  ...Object.entries(ROW_LABELS).map(rowLabelTerm),
  ...Object.entries(AREA_CHAPTERS).map(([area, chapter]) => term(area, chapter)),
  ...Object.entries(CHAPTER_TITLES).map(([chapter, title]) => term(title, Number(chapter) as ItemChapter)),
  ...ENEMY_BOOK.map(([key, , chapter, hardOnly = false]) => term(enemyIntelEntry(key).name, chapter, hardOnly)),
  ...MANUSCRIPTS.map(([, title, , chapter, hardOnly = false]) => term(title, chapter, hardOnly)),
  ...MUSIC_DISCS.map(([, title, chapter]) => term(title.replace(JUKEBOX_NUMBER, ""), chapter)),
  ...WEAPONS.map(([, , weapon, , chapter]) => term(weapon, chapter)),
  ...BATTLE_REPORTS.map(([, , title, , chapter]) => term(title, chapter)),
  ...COLOSSEUM_COURSES.filter(([, , intermissionOnly]) => !intermissionOnly).map(([, , , title, chapter, hardOnly = false]) => term(title, chapter, hardOnly)),
  ...ODD_JOBS.map(([chapter, , title]) => term(title, chapter)),
  ...ENEMY_SKILLS.map(({ name, chapter, requiresClear = false }) => term(name, chapter, requiresClear)),
];

const rank = (chapter: ItemChapter): number => (typeof chapter === "number" ? chapter : Infinity);

// One entry per term: its earliest chapter, and needing a clear only if every use does.
function earliest(terms: readonly LexiconTerm[]): LexiconTerm[] {
  const byTerm = Map.groupBy(terms, (entry) => entry.term);
  return Array.from(byTerm.values(), (uses) => uses.reduce((a, b) => ({
    term: a.term,
    chapter: rank(b.chapter) < rank(a.chapter) ? b.chapter : a.chapter,
    requiresClear: a.requiresClear && b.requiresClear,
  })));
}

/** The lexicon, longest terms first (so a term inside a longer one is checked as the longer one). */
export const LEXICON: readonly LexiconTerm[] = earliest(ALL_TERMS).toSorted((a, b) => b.term.length - a.term.length);

const escape = (text: string): string => text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

/** The term as a whole word or phrase (so "Vol. I" doesn't match "Vol. IV"); digits may touch it, as in "001Monodrive". */
export const termPattern = (entry: LexiconTerm): RegExp => new RegExp(`(?<![A-Za-z])${escape(entry.term)}(?![A-Za-z])`, "g");

/** The terms a page names that it may not: past the cap, or (on a save that isn't cleared) needing a clear. Longer terms are masked before shorter ones are looked for. */
export function forbiddenTerms(text: string, { cap, cleared }: { readonly cap: number; readonly cleared: boolean }): string[] {
  const forbidden = (entry: LexiconTerm): boolean => (!cleared && entry.requiresClear) || rank(entry.chapter) > cap;
  const scan = LEXICON.reduce(({ rest, found }: { readonly rest: string; readonly found: readonly string[] }, entry) => ({
    rest: rest.replaceAll(termPattern(entry), " "),
    found: forbidden(entry) && termPattern(entry).test(rest) ? [...found, entry.term] : found,
  }), { rest: text, found: [] });
  return [...scan.found];
}
