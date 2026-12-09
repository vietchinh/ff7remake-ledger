// Enemy display data: the in-game Enemy Intel number and English name where
// known, otherwise a tidied version of the internal key
// ("EN0000_01_SecuritySoldier_Senior" -> "Security Soldier (Senior)").
import { ENEMY_INTEL } from "./data/enemy-names-en.ts";

const SILENT_VARIANTS = new Set(["Standard", "Boss", "EnemyBook"]);

const splitCamelCase = (word: string): string => word.replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2").replaceAll(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");

/** Fallback for keys without a known English name. */
export function tidyInternalName(key: string): string {
  const [, , baseName = key, ...variantParts] = key.split("_");
  const variant = variantParts.filter((part) => !SILENT_VARIANTS.has(part)).map((part) => splitCamelCase(part)).join(" ");
  return variant ? `${splitCamelCase(baseName)} (${variant})` : splitCamelCase(baseName);
}

export interface EnemyIntelEntry {
  /** The in-game Enemy Intel number, or null when it isn't known. */
  readonly number: number | null;
  readonly name: string;
}

export function enemyIntelEntry(key: string, intel: typeof ENEMY_INTEL = ENEMY_INTEL): EnemyIntelEntry {
  const [number, name] = intel[key] ?? [null, tidyInternalName(key)];
  return { number, name };
}
