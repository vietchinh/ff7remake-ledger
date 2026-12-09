// Chapter 14 planner: after the ending, Chapter Select lets you replay
// Chapters 3, 8 and 10, and a replay replaces that chapter's record (its
// odd-job count, or who Cloud checked on first). The visitor is then decided
// from whatever the save holds when Chapter 14 starts. For each visitor this
// finds the fewest chapters to replay, and what to do in each.
import { CHAPTER_14_VISITOR } from "./data/catalogue.js";

const JOB_COUNT = 6;
const COUNTS = Array.from({ length: JOB_COUNT + 1 }, (_, n) => n);
const VISITORS = ["Tifa", "Aerith", "Barret"];

// Replay sets, fewest chapters first.
const REPLAY_SETS = [[], [3], [8], [10], [3, 8], [3, 10], [8, 10], [3, 8, 10]];

/** A save state the rules read: {tifa, aerith, first: "aerith" | "tifa" | null}. */
export const visitorOf = ({ tifa, aerith, first }) =>
  CHAPTER_14_VISITOR.rules.find((rule) => rule.test({ tifa, aerith, aerithFirst: first === "aerith", tifaFirst: first === "tifa" })).visitor;

// Every state reachable by replaying exactly these chapters.
function statesAfter(state, replay) {
  const tifas = replay.includes(3) ? COUNTS : [state.tifa];
  const aeriths = replay.includes(8) ? COUNTS : [state.aerith];
  const firsts = replay.includes(10) ? ["aerith", "tifa"] : [state.first];
  return tifas.flatMap((tifa) => aeriths.flatMap((aerith) => firsts.map((first) => ({ tifa, aerith, first }))));
}

// Least effort first: fewest odd jobs to clear across the replayed chapters.
const effort = (replay) => (s) => (replay.includes(3) ? s.tifa : 0) + (replay.includes(8) ? s.aerith : 0);

// The widest range of one count that keeps the result, with the other count
// allowed anywhere in its own range: a plan the player can follow loosely.
function countRange(key, target, state, otherKey, otherValues) {
  const works = (n) => otherValues.every((o) => visitorOf({ ...state, [key]: n, [otherKey]: o }) === target);
  const below = COUNTS.filter((n) => n < state[key]).reverse();
  const above = COUNTS.filter((n) => n > state[key]);
  const reach = (side) => side.findIndex((n) => !works(n));
  const run = (side) => side.slice(0, reach(side) === -1 ? side.length : reach(side));
  const range = [...run(below), state[key], ...run(above)];
  return { min: Math.min(...range), max: Math.max(...range) };
}

function stepsFor(replay, target, state) {
  // Fix the second count first, then widen the first over all of it.
  const aerithRange = replay.includes(8) ? countRange("aerith", target, state, "tifa", [state.tifa]) : null;
  const aeriths = aerithRange ? COUNTS.filter((n) => n >= aerithRange.min && n <= aerithRange.max) : [state.aerith];
  const tifaRange = replay.includes(3) ? countRange("tifa", target, state, "aerith", aeriths) : null;
  return [
    ...(tifaRange ? [{ chapter: 3, kind: "jobs", who: "Tifa", ...tifaRange }] : []),
    ...(aerithRange ? [{ chapter: 8, kind: "jobs", who: "Aerith", ...aerithRange }] : []),
    ...(replay.includes(10) ? [{ chapter: 10, kind: "checkFirst", who: state.first === "aerith" ? "Aerith" : "Tifa" }] : []),
  ];
}

const leastEffort = (replay, target, current) =>
  statesAfter(current, replay)
    .filter((s) => visitorOf(s) === target)
    .sort((a, b) => effort(replay)(a) - effort(replay)(b))[0];

/**
 * How to get one visitor from this save: every way that needs the fewest
 * replays, each as a list of steps (one per chapter to replay).
 * @returns {{visitor: string, already: boolean, options: object[][]}}
 */
export function planFor(target, current) {
  const works = REPLAY_SETS.filter((set) => leastEffort(set, target, current));
  const fewest = works.filter((set) => set.length === works[0].length);
  const options = fewest.map((set) => stepsFor(set, target, leastEffort(set, target, current)));
  return { visitor: target, already: works[0].length === 0, options: works[0].length === 0 ? [] : options };
}

/** A plan for each of the three visitors, the one the save gives now first. */
export function planAll(current) {
  const now = visitorOf(current);
  return [now, ...VISITORS.filter((v) => v !== now)].map((visitor) => planFor(visitor, current));
}
