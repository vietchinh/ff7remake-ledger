// Turns internal enemy keys into readable names, e.g.
// "EN0000_01_SecuritySoldier_Senior" -> "Security Soldier (Senior)".
// These are tidied internal names, not the localized in-game names.

// Internal names that differ from what the game shows.
const KNOWN_NAMES = Object.freeze({
  Morbol: "Malboro",
  DarkNation: "Darkstar",
  FeelerPraeco: "Whisper",
});

// Suffixes that only describe how the entry is used internally.
const SILENT_VARIANTS = new Set(["Standard", "Boss", "EnemyBook"]);

const splitCamelCase = (word) => word.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");

/** @param {string} key internal key such as "SU0000_01_Ifrit_Boss" */
export function readableEnemyName(key) {
  const [, , baseName = key, ...variantParts] = key.split("_");
  const name = KNOWN_NAMES[baseName] ?? splitCamelCase(baseName);
  const variant = variantParts.filter((part) => !SILENT_VARIANTS.has(part)).map(splitCamelCase).join(" ");
  const summon = key.startsWith("SU") ? " (summon battle)" : "";
  return variant ? `${name} (${variant})${summon}` : `${name}${summon}`;
}
