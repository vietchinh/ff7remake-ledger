// Generated from the game's data tables; see docs/save-format.md.
// Names are the game's own English text.
// [story flag stfCOLxx_Clear, venue (0 Corneo Colosseum, 1 Shinra Combat Simulator), INTERmission-only, title, first chapter]. Placeholder rows are dropped.
// First chapter: where the course opens (RPG Site, Inverse, PowerPyx).
// "intermission": the Yuffie episode's own courses, and the main-game course
// that opens only after clearing INTERmission.
// Hard only: offered only on Hard (after the ending), so only a cleared game has it.
import type { ItemChapter } from "../../../core/spoiler-gate.ts";
export type ColosseumCourse = readonly [flag: number, venue: 0 | 1, intermissionOnly: boolean, title: string, chapter: ItemChapter, hardOnly?: boolean];
export const COLOSSEUM_COURSES: readonly ColosseumCourse[] = Object.freeze([
  [2350, 0, false, "Cloud vs. Wild Animals", 9],
  [2356, 0, false, "Barret vs. Wild Animals", 14],
  [2362, 0, false, "Tifa vs. Wild Animals", 14],
  [2368, 0, false, "Aerith vs. Wild Animals", 9],
  [2374, 0, false, "Two-Person Team vs. Slum Outlaws", 9],
  [2351, 0, false, "Cloud vs. Shinra Thugs", 9],
  [2357, 0, false, "Barret vs. Shinra Thugs", 14],
  [2363, 0, false, "Tifa vs. Shinra Thugs", 14],
  [2369, 0, false, "Aerith vs. Shinra Thugs", 9],
  [2383, 0, false, "Three-Person Team vs. Shinra Warriors", 14],
  [2382, 1, false, "Three-Person Team vs. Mayor Is Best", 16],
  [2375, 0, false, "Two-Person Team vs. Team Payback", 14],
  [2352, 1, false, "Cloud vs. SOLDIER Trainees", 16],
  [2358, 1, false, "Barret vs. SOLDIER Trainees", 16],
  [2364, 1, false, "Tifa vs. SOLDIER Trainees", 16],
  [2370, 1, false, "Aerith vs. SOLDIER Trainees", 16],
  [2376, 1, false, "Two-Person Team vs. High Flyers", 16],
  [2384, 1, false, "Three-Person Team vs. Team Ragbag", 16],
  [2354, 1, false, "Cloud vs. 3-C SOLDIER Candidates", 17, true],
  [2360, 1, false, "Barret vs. 3-C SOLDIER Candidates", 17, true],
  [2366, 1, false, "Tifa vs. 3-C SOLDIER Candidates", 17, true],
  [2372, 1, false, "Aerith vs. 3-C SOLDIER Candidates", 17, true],
  [2378, 1, false, "Two-Person Team vs. Dynamic Duos", 17, true],
  [2386, 1, false, "Three-Person Team vs. Monsters of Legend", 17, true],
  [2380, 1, false, "Three-Person Team vs. Top Secrets", 17, true],
  [712, 1, false, "Three-Person Team vs. The Immaculate One", "intermission"],
  [11300, 1, true, "Yuffie & Sonon vs. Shinra's Dark Secrets", "intermission"],
  [11301, 1, true, "Yuffie & Sonon vs. Midgarian Monsters", "intermission"],
  [11302, 1, true, "Yuffie & Sonon vs. Top Secrets", "intermission"],
]);
