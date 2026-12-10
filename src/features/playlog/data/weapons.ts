// Generated from the game's data tables; see docs/save-format.md.
// Names are the game's own English text.
// [character, story flag stf_AbilityLearning_*, weapon, how its ability is mastered ("---" = known from the start), first chapter]
// First chapter: where the weapon can first be obtained (PowerPyx's weapon list).
import type { ChapterNumber } from "../../../core/save-format.ts";
export type Weapon = readonly [character: string, flag: number, weapon: string, mastery: string, chapter: ChapterNumber];
export const WEAPONS: readonly Weapon[] = Object.freeze([
  ["Cloud", 50, "Buster Sword", "---", 1],
  ["Cloud", 51, "Iron Blade", "Strike three or more enemies.", 3],
  ["Cloud", 52, "Hardedge", "Strike a staggered enemy.", 9],
  ["Cloud", 53, "Mythril Saber", "Finish off an enemy.", 14],
  ["Cloud", 54, "Twin Stinger", "Unleash a counterattack.", 17],
  ["Cloud", 55, "Nail Bat", "Strike with Attack or Strong Attack after switching modes.", 8],
  ["Barret", 60, "Gatling Gun", "Stagger an enemy.", 1],
  ["Barret", 61, "Light Machine Gun", "Restore an ally's HP (one time only during activation).", 6],
  ["Barret", 65, "Steel Pincers", "Top up energy reserve.", 14],
  ["Barret", 62, "Big Bertha", "Finish off an enemy.", 13],
  ["Barret", 64, "EKG Cannon", "Finish off an enemy.", 16],
  ["Barret", 63, "Wrecking Ball", "Strike two or more enemies.", 14],
  ["Tifa", 70, "Leather Gloves", "Finish off an enemy.", 3],
  ["Tifa", 71, "Metal Knuckles", "Follow up with a basic attack combo after using the weapon ability.", 5],
  ["Tifa", 72, "Feathered Gloves", "Follow up with offensive ability or magic after using the weapon ability.", 10],
  ["Tifa", 73, "Mythril Claws", "Strike an enemy.", 13],
  ["Tifa", 74, "Purple Pain", "Strike a staggered enemy.", 16],
  ["Tifa", 75, "Sonic Strikers", "Stagger an enemy.", 7],
  ["Aerith", 80, "Guard Stick", "Conjure a ward (one time only during activation).", 8],
  ["Aerith", 81, "Silver Staff", "Strike two or more enemies.", 8],
  ["Aerith", 82, "Bladed Staff", "Strike an enemy (one time only during activation).", 11],
  ["Aerith", 83, "Mythril Rod", "Strike a staggered enemy.", 11],
  ["Aerith", 84, "Reinforced Staff", "Conjure a ward (one time only during activation).", 17],
  ["Aerith", 85, "Arcane Scepter", "Unleash a consecutive attack of an ability or spell (one time only during activation).", 9],
]);
