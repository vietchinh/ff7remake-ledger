// Generated from the game's data tables; see docs/save-format.md.
// Names are the game's own English text.
// [chapter, story flag *_Clear_1st, title], sorted by chapter then flag number (the game keeps them in an unordered set)
import type { ChapterNumber } from "../../../core/save-format.ts";
export type OddJob = readonly [chapter: ChapterNumber, flag: number, title: string];
export const ODD_JOBS: readonly OddJob[] = Object.freeze([
  [3, 7069, "Rat Problem"],
  [3, 7070, "Nuisance in the Factory"],
  [3, 7071, "On the Prowl"],
  [3, 7072, "Just Flew In from the Graveyard"],
  [3, 7073, "Lost Friends"],
  [3, 7074, "Chadley's Report"],
  [8, 7284, "Weapons on a Rampage"],
  [8, 7285, "Kids on Patrol"],
  [8, 7286, "The Mysterious Moogle Merchant"],
  [8, 7287, "A Verified Hero"],
  [8, 7288, "The Angel of the Slums"],
  [8, 7289, "Paying Respects"],
  [9, 7394, "The Price of Thievery"],
  [9, 7395, "A Dynamite Body"],
  [9, 7396, "Burning Thighs"],
  [9, 7397, "The Party Never Stops"],
  [9, 7398, "Shears' Counterattack"],
  [14, 7530, "Missing Children"],
  [14, 7531, "Chocobo Search"],
  [14, 7532, "Malicious Goons"],
  [14, 7533, "Wavering Heart"],
  [14, 7534, "The Power of Music"],
  [14, 7535, "Secret Medicine"],
  [14, 7536, "Subterranean Menace"],
  [14, 7537, "Corneo's Secret Stash"],
  [14, 7538, "Tomboy Bandit"],
]);
