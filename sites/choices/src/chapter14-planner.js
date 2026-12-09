// Chapter 14 visitor rule and replay planner. After the ending, Chapter Select
// lets you replay Chapters 3, 8 and 10, and a replay replaces that chapter's
// record (its odd-job count, or who Cloud checked on first). The visitor is
// then decided from whatever the save holds when Chapter 14 starts. For each
// visitor this finds the fewest chapters to replay, and what to do in each.
import { CHAPTER_14_VISITOR } from "./data/catalogue.js";

const JOB_COUNT = 6;
const COUNTS = Array.from({ length: JOB_COUNT + 1 }, (_, n) => n);
const VISITORS = ["Tifa", "Aerith", "Barret"];

// Replay sets, fewest chapters first.
const REPLAY_SETS = [[], [3], [8], [10], [3, 8], [3, 10], [8, 10], [3, 8, 10]];

/**
 * Which of the game's rules decides a save state (the first that matches).
 * @param {{tifa: number, aerith: number, first: "aerith" | "tifa" | null}} state
 * @returns {number} index into CHAPTER_14_VISITOR.rules
 */
export const ruleIndexOf = ({ tifa, aerith, first }) =>
  CHAPTER_14_VISITOR.rules.findIndex((rule) => rule.test({ tifa, aerith, aerithFirst: first === "aerith", tifaFirst: first === "tifa" }));

/** @returns {string} who visits for this state */
export const visitorOf = (state) => CHAPTER_14_VISITOR.rules[ruleIndexOf(state)].visitor;

// Every state reachable by replaying exactly these chapters.
function statesAfter(state, replay) {
  const tifas = replay.includes(3) ? COUNTS : [state.tifa];
  const aeriths = replay.includes(8) ? COUNTS : [state.aerith];
  const firsts = replay.includes(10) ? ["aerith", "tifa"] : [state.first];
  return tifas.flatMap((tifa) => aeriths.flatMap((aerith) => firsts.map((first) => ({ tifa, aerith, first }))));
}

// Least effort first: fewest odd jobs to clear across the replayed chapters.
const effort = (replay) => (s) => (replay.includes(3) ? s.tifa : 0) + (replay.includes(8) ? s.aerith : 0);

const takeWhile = (list, keep) => {
  const stop = list.findIndex((item) => !keep(item));
  return stop === -1 ? list : list.slice(0, stop);
};

const countsBetween = ({ min, max }) => COUNTS.filter((n) => n >= min && n <= max);

// The widest range of one count that keeps the result, with the other count
// allowed anywhere in its own range: a plan the player can follow loosely.
function countRange(key, target, state, otherKey, otherValues) {
  const works = (n) => otherValues.every((o) => visitorOf({ ...state, [key]: n, [otherKey]: o }) === target);
  const down = takeWhile(COUNTS.filter((n) => n < state[key]).reverse(), works);
  const up = takeWhile(COUNTS.filter((n) => n > state[key]), works);
  return { min: down.at(-1) ?? state[key], max: up.at(-1) ?? state[key] };
}

// One step per replayed chapter. The Aerith range is fixed first, then the
// Tifa range is widened over all of it.
function stepsFor(replay, target, state) {
  const aerithRange = replay.includes(8) ? countRange("aerith", target, state, "tifa", [state.tifa]) : null;
  const aeriths = aerithRange ? countsBetween(aerithRange) : [state.aerith];
  const tifaRange = replay.includes(3) ? countRange("tifa", target, state, "aerith", aeriths) : null;
  return [
    ...(tifaRange ? [{ chapter: 3, kind: "jobs", who: "Tifa", ...tifaRange }] : []),
    ...(aerithRange ? [{ chapter: 8, kind: "jobs", who: "Aerith", ...aerithRange }] : []),
    ...(replay.includes(10) ? [{ chapter: 10, kind: "checkFirst", who: state.first === "aerith" ? "Aerith" : "Tifa" }] : []),
  ];
}

// The easiest state these replays can reach that gives the target, or undefined.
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
  const ways = REPLAY_SETS
    .map((replay) => ({ replay, state: leastEffort(replay, target, current) }))
    .filter(({ state }) => state);
  const fewest = ways.filter(({ replay }) => replay.length === ways[0].replay.length);
  const already = ways[0].replay.length === 0;
  return { visitor: target, already, options: already ? [] : fewest.map(({ replay, state }) => stepsFor(replay, target, state)) };
}

/** A plan for each of the three visitors, the one the save gives now first. */
export function planAll(current) {
  const now = visitorOf(current);
  return [now, ...VISITORS.filter((v) => v !== now)].map((visitor) => planFor(visitor, current));
}
