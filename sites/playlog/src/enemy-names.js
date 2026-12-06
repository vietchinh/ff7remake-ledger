// Enemy display names: the game's own English names where known, otherwise a
// tidied version of the internal key ("EN0000_01_SecuritySoldier_Senior" ->
// "Security Soldier (Senior)").
import { ENEMY_NAMES_EN } from "./data/enemy-names-en.js";

const SILENT_VARIANTS = new Set(["Standard", "Boss", "EnemyBook"]);

const splitCamelCase = (word) => word.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");

/** Fallback for keys without a known English name. */
export function tidyInternalName(key) {
  const [, , baseName = key, ...variantParts] = key.split("_");
  const variant = variantParts.filter((part) => !SILENT_VARIANTS.has(part)).map(splitCamelCase).join(" ");
  return variant ? `${splitCamelCase(baseName)} (${variant})` : splitCamelCase(baseName);
}

/** @param {string} key internal key such as "SU0000_01_Ifrit_Boss" */
export function enemyDisplayName(key, englishNames = ENEMY_NAMES_EN) {
  return englishNames[key] ?? tidyInternalName(key);
}
