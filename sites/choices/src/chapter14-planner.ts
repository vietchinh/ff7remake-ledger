// Chapter 14 visitor rule and replay planner. After the ending, Chapter Select
// lets you replay Chapters 3, 8 and 10, and a replay replaces that chapter's
// record (its odd-job count, or who Cloud checked on first). The visitor is
// then decided from whatever the save holds when Chapter 14 starts. For each
// visitor this finds the fewest chapters to replay, and what to do in each.
import { CHAPTER_14_VISITOR, type Visitor, type VisitorRule } from "./data/catalogue.ts";

/** Who Cloud checked on first in the Chapter 10 sewers, if anyone yet. */
export type CheckedFirst = "aerith" | "tifa" | null;

/** What the visitor rule reads from a save: the two odd-job counts and the Chapter 10 pick. */
export interface VisitorState {
  readonly tifa: number;
  readonly aerith: number;
  readonly first: CheckedFirst;
}

/** Replay Chapter 3 or 8 and clear between `min` and `max` of that person's odd jobs. */
export interface JobsStep {
  readonly chapter: 3 | 8;
  readonly kind: "jobs";
  readonly who: "Tifa" | "Aerith";
  readonly min: number;
  readonly max: number;
}

/** Replay Chapter 10 and check on `who` first in the sewers. */
export interface CheckFirstStep {
  readonly chapter: 10;
  readonly kind: "checkFirst";
  readonly who: "Tifa" | "Aerith";
}

export type Step = JobsStep | CheckFirstStep;

export interface Plan {
  readonly visitor: Visitor;
  /** The save already gives this visitor. */
  readonly already: boolean;
  /** Every way that needs the fewest replays; one step per chapter to replay. */
  readonly options: readonly (readonly Step[])[];
}

type ReplayChapter = 3 | 8 | 10;
type Replay = readonly ReplayChapter[];
type CountKey = "tifa" | "aerith";

interface CountRange {
  readonly min: number;
  readonly max: number;
}

/** One count being varied, while the other count takes each of `otherValues`. */
interface Varying {
  readonly key: CountKey;
  readonly otherValues: readonly number[];
}

interface MatchedRule {
  readonly index: number;
  readonly rule: VisitorRule;
}

interface Way {
  readonly replay: Replay;
  readonly state: VisitorState;
}

const JOB_COUNT = 6;
const COUNTS = Array.from({ length: JOB_COUNT + 1 }, (_, n) => n);
const VISITORS: readonly Visitor[] = ["Tifa", "Aerith", "Barret"];

// Replay sets, fewest chapters first.
const REPLAY_SETS: readonly Replay[] = [[], [3], [8], [10], [3, 8], [3, 10], [8, 10], [3, 8, 10]];

// The first rule that matches. The catalogue's last rule matches every state,
// so a miss means the catalogue is broken, not the save.
function matchingRule({ tifa, aerith, first }: VisitorState): MatchedRule {
  const { rules } = CHAPTER_14_VISITOR;
  const index = rules.findIndex((rule) => rule.test({ tifa, aerith, aerithFirst: first === "aerith", tifaFirst: first === "tifa" }));
  const rule = rules[index];
  if (rule === undefined) throw new Error("The Chapter 14 visitor rules must end with a rule that matches every state.");
  return { index, rule };
}

/** Which of the game's rules decides a save state (the first that matches): an index into CHAPTER_14_VISITOR.rules. */
export const ruleIndexOf = (state: VisitorState): number => matchingRule(state).index;

/** Who visits for this state. */
export const visitorOf = (state: VisitorState): Visitor => matchingRule(state).rule.visitor;

// Every state reachable by replaying exactly these chapters.
function statesAfter(state: VisitorState, replay: Replay): VisitorState[] {
  const tifas = replay.includes(3) ? COUNTS : [state.tifa];
  const aeriths = replay.includes(8) ? COUNTS : [state.aerith];
  const firsts: readonly CheckedFirst[] = replay.includes(10) ? ["aerith", "tifa"] : [state.first];
  return tifas.flatMap((tifa) => aeriths.flatMap((aerith) => firsts.map((first) => ({ tifa, aerith, first }))));
}

// Least effort first: fewest odd jobs to clear across the replayed chapters.
const effort = (replay: Replay) => (s: VisitorState): number =>
  (replay.includes(3) ? s.tifa : 0) + (replay.includes(8) ? s.aerith : 0);

function takeWhile<T>(list: readonly T[], keep: (item: T) => boolean): readonly T[] {
  const stop = list.findIndex((item) => !keep(item));
  return stop === -1 ? list : list.slice(0, stop);
}

const countsBetween = ({ min, max }: CountRange): number[] => COUNTS.filter((n) => n >= min && n <= max);

const otherCount = (key: CountKey): CountKey => (key === "tifa" ? "aerith" : "tifa");

// Does this value of the varied count give the target for every value of the other?
const keepsVisitor = (target: Visitor, state: VisitorState, { key, otherValues }: Varying) => (n: number): boolean =>
  otherValues.every((o) => visitorOf({ ...state, [key]: n, [otherCount(key)]: o }) === target);

// The widest run of counts around `from` that all still work.
function widestRange(from: number, works: (n: number) => boolean): CountRange {
  const down = takeWhile(COUNTS.filter((n) => n < from).toReversed(), works);
  const up = takeWhile(COUNTS.filter((n) => n > from), works);
  return { min: down.at(-1) ?? from, max: up.at(-1) ?? from };
}

// The widest range of one count that keeps the result, with the other count
// allowed anywhere in its own range: a plan the player can follow loosely.
const countRange = (target: Visitor, state: VisitorState, varying: Varying): CountRange =>
  widestRange(state[varying.key], keepsVisitor(target, state, varying));

// One step per replayed chapter. The Aerith range is fixed first, then the
// Tifa range is widened over all of it.
function stepsFor(replay: Replay, target: Visitor, state: VisitorState): Step[] {
  const aerithRange = replay.includes(8) ? countRange(target, state, { key: "aerith", otherValues: [state.tifa] }) : null;
  const aeriths = aerithRange ? countsBetween(aerithRange) : [state.aerith];
  const tifaRange = replay.includes(3) ? countRange(target, state, { key: "tifa", otherValues: aeriths }) : null;
  const tifaSteps: JobsStep[] = tifaRange ? [{ chapter: 3, kind: "jobs", who: "Tifa", ...tifaRange }] : [];
  const aerithSteps: JobsStep[] = aerithRange ? [{ chapter: 8, kind: "jobs", who: "Aerith", ...aerithRange }] : [];
  const sewerSteps: CheckFirstStep[] = replay.includes(10) ? [{ chapter: 10, kind: "checkFirst", who: state.first === "aerith" ? "Aerith" : "Tifa" }] : [];
  return [...tifaSteps, ...aerithSteps, ...sewerSteps];
}

// The easiest state these replays can reach that gives the target, or undefined.
const leastEffort = (replay: Replay, target: Visitor, current: VisitorState): VisitorState | undefined =>
  statesAfter(current, replay)
    .filter((s) => visitorOf(s) === target)
    .toSorted((a, b) => effort(replay)(a) - effort(replay)(b))[0];

// This replay set as a way to the target, if it is one.
function waysWith(replay: Replay, target: Visitor, current: VisitorState): Way[] {
  const state = leastEffort(replay, target, current);
  return state ? [{ replay, state }] : [];
}

/**
 * How to get one visitor from this save: every way that needs the fewest
 * replays, each as a list of steps (one per chapter to replay).
 */
export function planFor(target: Visitor, current: VisitorState): Plan {
  const ways = REPLAY_SETS.flatMap((replay) => waysWith(replay, target, current));
  // Replaying all three chapters reaches every state, so some way always exists.
  const easiest = ways[0];
  if (easiest === undefined) throw new Error(`No replay gives ${target}.`);
  const fewest = ways.filter(({ replay }) => replay.length === easiest.replay.length);
  const already = easiest.replay.length === 0;
  return { visitor: target, already, options: already ? [] : fewest.map(({ replay, state }) => stepsFor(replay, target, state)) };
}

/** A plan for each of the three visitors, the one the save gives now first. */
export function planAll(current: VisitorState): Plan[] {
  const now = visitorOf(current);
  return [now, ...VISITORS.filter((v) => v !== now)].map((visitor) => planFor(visitor, current));
}
