// The chapter mosaic's grid arithmetic: which tiles move below an open
// chapter's panel, and where the arrow keys go. Pure: no DOM.
//
// The panel opens "in the row underneath" with the CSS `order` trick: tiles
// keep order 0, the panels have order 1, and the tiles after the open tile's
// row get order 2, so the panel lands right after that row. The column count
// changes with the screen width, so each width tier has its own order class.

/** One width tier of the grid: its column count and its order classes (literal, so Tailwind finds them). */
interface GridTier {
  readonly columns: number;
  /** The class of a tile that stays above the open panel. */
  readonly above: string;
  /** The class of a tile that moves below it. */
  readonly below: string;
}

/** Phones 3 across, tablets 4, desktops 6; must match MOSAIC_GRID_CLASS. */
const GRID_TIERS: readonly GridTier[] = [
  { columns: 3, above: "order-none", below: "order-2" },
  { columns: 4, above: "md:order-none", below: "md:order-2" },
  { columns: 6, above: "lg:order-none", below: "lg:order-2" },
];

/** The grid's columns per tier (GRID_TIERS) and its gaps. */
export const MOSAIC_GRID_CLASS = "grid grid-cols-3 gap-2 md:grid-cols-4 md:gap-3 lg:grid-cols-6";

/** Every order class a tile can carry, to clear before setting new ones. */
export const TILE_ORDER_CLASSES: readonly string[] = GRID_TIERS.flatMap(({ above, below }) => [above, below]);

/** The index of the last tile in this tile's row. */
export const lastInRow = (index: number, columns: number): number => (Math.floor(index / columns) + 1) * columns - 1;

/** The order classes of one tile, given the open tile (null: none open). */
export const tileOrderClasses = (tile: number, open: number | null): string[] =>
  GRID_TIERS.map(({ columns, above, below }) => (open !== null && tile > lastInRow(open, columns) ? below : above));

/** Tapping a tile opens it, or closes it when it is the open one. */
export const nextOpen = (open: number | null, tapped: number): number | null => (open === tapped ? null : tapped);

export interface GridShape {
  readonly count: number;
  readonly columns: number;
}

/** The keys that move between tiles. */
export type GridKey = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Home" | "End";

// Left and right step through the chapters in order; up and down keep the
// column, or go to the last tile when the row below is short; Home and End go
// to the first and last tile.
const MOVES: Readonly<Record<GridKey, (index: number, shape: GridShape) => number>> = {
  ArrowLeft: (index) => index - 1,
  ArrowRight: (index) => index + 1,
  ArrowUp: (index, { columns }) => index - columns,
  ArrowDown: (index, { count, columns }) => (lastInRow(index, columns) < count - 1 ? Math.min(index + columns, count - 1) : index),
  Home: () => 0,
  End: (_, { count }) => count - 1,
};

const isGridKey = (key: string): key is GridKey => Object.hasOwn(MOVES, key);

/** The tile a key moves to; the same tile at an edge; null for a key that doesn't move. */
export function neighbourIndex(index: number, key: string, shape: GridShape): number | null {
  if (!isGridKey(key)) return null;
  const target = MOVES[key](index, shape);
  return target >= 0 && target < shape.count ? target : index;
}
