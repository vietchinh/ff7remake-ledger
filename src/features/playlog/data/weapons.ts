// Generated from the game's data tables; see docs/save-format.md.
// Names are the game's own English text.
// [character, story flag stf_AbilityLearning_*, weapon, how its ability is mastered ("---" = known from the start)]
export type Weapon = readonly [character: string, flag: number, weapon: string, mastery: string];
export const WEAPONS: readonly Weapon[] = Object.freeze([
  ["Cloud", 50, "Buster Sword", "---"],
  ["Cloud", 51, "Iron Blade", "Strike three or more enemies."],
  ["Cloud", 52, "Hardedge", "Strike a staggered enemy."],
  ["Cloud", 53, "Mythril Saber", "Finish off an enemy."],
  ["Cloud", 54, "Twin Stinger", "Unleash a counterattack."],
  ["Cloud", 55, "Nail Bat", "Strike with Attack or Strong Attack after switching modes."],
  ["Barret", 60, "Gatling Gun", "Stagger an enemy."],
  ["Barret", 61, "Light Machine Gun", "Restore an ally's HP (one time only during activation)."],
  ["Barret", 65, "Steel Pincers", "Top up energy reserve."],
  ["Barret", 62, "Big Bertha", "Finish off an enemy."],
  ["Barret", 64, "EKG Cannon", "Finish off an enemy."],
  ["Barret", 63, "Wrecking Ball", "Strike two or more enemies."],
  ["Tifa", 70, "Leather Gloves", "Finish off an enemy."],
  ["Tifa", 71, "Metal Knuckles", "Follow up with a basic attack combo after using the weapon ability."],
  ["Tifa", 72, "Feathered Gloves", "Follow up with offensive ability or magic after using the weapon ability."],
  ["Tifa", 73, "Mythril Claws", "Strike an enemy."],
  ["Tifa", 74, "Purple Pain", "Strike a staggered enemy."],
  ["Tifa", 75, "Sonic Strikers", "Stagger an enemy."],
  ["Aerith", 80, "Guard Stick", "Conjure a ward (one time only during activation)."],
  ["Aerith", 81, "Silver Staff", "Strike two or more enemies."],
  ["Aerith", 82, "Bladed Staff", "Strike an enemy (one time only during activation)."],
  ["Aerith", 83, "Mythril Rod", "Strike a staggered enemy."],
  ["Aerith", 84, "Reinforced Staff", "Conjure a ward (one time only during activation)."],
  ["Aerith", 85, "Arcane Scepter", "Unleash a consecutive attack of an ability or spell (one time only during activation)."],
]);
