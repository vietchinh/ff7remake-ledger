// Enemy display data: the in-game Enemy Intel number and English name where
// known, otherwise a tidied version of the internal key
// ("EN0000_01_SecuritySoldier_Senior" -> "Security Soldier (Senior)").
import { ENEMY_INTEL } from "./data/enemy-names-en.js";

const SILENT_VARIANTS = new Set(["Standard", "Boss", "EnemyBook"]);

const splitCamelCase = (word) => word.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");

/** Fallback for keys without a known English name. */
export function tidyInternalName(key) {
  const [, , baseName = key, ...variantParts] = key.split("_");
  const variant = variantParts.filter((part) => !SILENT_VARIANTS.has(part)).map(splitCamelCase).join(" ");
  return variant ? `${splitCamelCase(baseName)} (${variant})` : splitCamelCase(baseName);
}

/** @returns {{number: number|null, name: string}} */
export function enemyIntelEntry(key, intel = ENEMY_INTEL) {
  const [number, name] = intel[key] ?? [null, tidyInternalName(key)];
  return { number, name };
}
