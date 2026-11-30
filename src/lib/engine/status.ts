/** Was auf dem Brett noch geht: freie Paare, Rettungen und daraus der Spielstatus. */
import { isClearable } from "./generator.ts";
import { freeTiles } from "./rules.ts";
import { matches } from "./tiles.ts";
import type { GameState, GameStatus, Layout } from "./types.ts";

type Board = Pick<GameState, "removed" | "faces">;
type Timed = Pick<GameState, "clock" | "history" | "mismatches" | "blockedTaps">;
type Rescue = Pick<GameState, "removed" | "budget" | "reserve" | "history" | "endlessUndo">;

export function freePairs(layout: Layout, { removed, faces }: Board): [number, number][] {
  const free = freeTiles(layout, removed);
  return free.flatMap((a, i) =>
    free
      .slice(i + 1)
      .filter((b) => matches(faces[a], faces[b]))
      .map((b): [number, number] => [a, b]),
  );
}

/** Rückgängig unbegrenzt, aus dem Budget oder, nach `bonus`, aus dem Vorrat. */
export function canUndo({ budget, reserve, history, endlessUndo }: Rescue): boolean {
  return (endlessUndo || budget.undo + reserve.undo > 0) && history.length > 0;
}

export function canShuffle(
  layout: Layout,
  { budget, removed }: Pick<GameState, "removed" | "budget">,
): boolean {
  return budget.shuffle > 0 && isClearable(layout, removed);
}

/** Restzeit zum Zeitpunkt `at`; `null` ohne Zeitlimit. */
export function timeLeft(
  { clock, history, mismatches, blockedTaps }: Timed,
  at: number,
): number | null {
  if (!clock) return null;
  const { startMs, perPairMs, slipMs } = clock;
  return startMs + perPairMs * history.length - slipMs * (mismatches + blockedTaps) - at;
}

export function evaluate(layout: Layout, state: Board & Rescue): GameStatus {
  if (state.removed.every(Boolean)) return "won";
  if (freePairs(layout, state).length > 0) return "playing";
  return canUndo(state) || canShuffle(layout, state) ? "stuck" : "lost";
}
