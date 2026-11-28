/** Punkte und Sterne, vollständig aus dem Spielzustand abgeleitet. */
import { HELPS, type Budget, type GameState } from "../engine/types.ts";
import { parTimeMs, type Level } from "./levels.ts";

const PAIR_POINTS = 100;
const COMBO_WINDOW_MS = 5000;
const COMBO_POINTS = 25;
const MAX_COMBO = 5;
const SLIP_PENALTY = 10;
const UNUSED_HELP_POINTS = 50;
const SECOND_POINTS = 5;

const total = (budget: Budget) => HELPS.reduce((sum, help) => sum + budget[help], 0);

export const helpsUsed = (state: GameState): number => total(state.used);

export const slips = (state: GameState): number => state.mismatches + state.blockedTaps;

export function stars(state: GameState, level: Level): 0 | 1 | 2 | 3 {
  if (state.status !== "won") return 0;
  const inTime = state.elapsed <= parTimeMs(level, state.faces.length);
  if (!inTime || helpsUsed(state) > 1) return 1;
  const flawless = helpsUsed(state) === 0 && slips(state) <= level.maxSlips;
  return flawless && !state.retry ? 3 : 2;
}

export function score(state: GameState, level: Level): number {
  let points = 0;
  let combo = 0;
  state.history.forEach(({ at }, i) => {
    const quick = i > 0 && at - state.history[i - 1].at <= COMBO_WINDOW_MS;
    combo = quick ? Math.min(combo + 1, MAX_COMBO) : 0;
    points += PAIR_POINTS + COMBO_POINTS * combo;
  });
  points -= SLIP_PENALTY * slips(state);
  if (state.status === "won") {
    const spare = parTimeMs(level, state.faces.length) - state.elapsed;
    points += UNUSED_HELP_POINTS * total(state.budget);
    points += SECOND_POINTS * Math.max(0, Math.floor(spare / 1000));
  }
  return Math.max(0, points);
}
