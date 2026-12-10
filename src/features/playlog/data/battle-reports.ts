// Generated from the game's data tables; see docs/save-format.md.
// Names are the game's own English text.
// [number, story flag stfBattleReport_Clear_NN, title, condition with the count filled in, first chapter]
// First chapter: where Chadley first offers the report (Gamer Guides' report pages,
// GameWith; for 10-20 the guides differ and the earlier chapter is used).
// Q-05: provisional Ch13 for reports 15-20 (and Leviathan, Bahamut, Ifrit in enemy-book.ts), see the in-game check in the audit notes.
import type { ChapterNumber } from "../../../core/save-format.ts";
export type BattleReport = readonly [number: number, flag: number, title: string, condition: string, chapter: ChapterNumber];
export const BATTLE_REPORTS: readonly BattleReport[] = Object.freeze([
  [1, 8101, "Monster Bio Pt. 1", "Assess 2 enemy types.", 3],
  [2, 8102, "Magic Elements Pt. 1", "Hit enemies vulnerable to fire, ice, or lightning using the appropriate magic. (Number of attacks: 3 for each element)", 3],
  [3, 8103, "The Stagger Effect Pt. 1", "Use unique abilities on staggered enemies and charge the ATB gauge 10 times.", 3],
  [4, 8104, "The Stagger Effect Pt. 2", "Stagger 15 enemy types.", 3],
  [5, 8105, "Combat Simulation: Shiva", "Defeat Shiva.", 8],
  [6, 8106, "Monster Bio Pt. 2", "Assess 10 enemy types.", 8],
  [7, 8107, "Magic Elements Pt. 2", "Exploit weaknesses of 15 enemy types.", 8],
  [8, 8108, "The Manipulation Technique", "Defeat 2 or more enemies with a single attack.", 8],
  [9, 8109, "Monster Variants Pt. 1", "Defeat monsters of 3 unique varieties.", 8],
  [10, 8110, "Combat Simulation: Fat Chocobo", "Defeat a fat chocobo.", 9],
  [11, 8111, "Monster Bio Pt. 3", "Assess 20 enemy types.", 9],
  [12, 8112, "The Stagger Effect Pt. 3", "Increase stagger damage bonus to 200%.", 9],
  [13, 8113, "Refocus Analysis", "Trigger Refocus 2 times.", 9],
  [14, 8114, "The Stagger Effect Pt. 4", "Stagger 40 enemy types.", 9],
  [15, 8115, "Combat Simulation: Leviathan", "Defeat Leviathan.", 13],
  [16, 8116, "Monster Bio Pt. 4", "Assess 30 enemy types.", 13],
  [17, 8117, "Weapon Abilities", "Acquire 16 weapon abilities.", 13],
  [18, 8118, "MP Consumption", "Master all 12 types of magic materia.", 13],
  [19, 8119, "Monster Variants Pt. 2", "Defeat monsters of 10 unique varieties.", 13],
  [20, 8120, "Combat Simulation: Bahamut", "Defeat Bahamut.", 13],
]);
