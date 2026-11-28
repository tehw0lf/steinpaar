/** Was auf dem Brett noch geht: freie Paare, Rettungen und daraus der Spielstatus. */
import { isClearable } from "./generator.ts";
import { freeTiles } from "./rules.ts";
import { matches } from "./tiles.ts";
import type { GameState, GameStatus, Layout } from "./types.ts";

type Board = Pick<GameState, "removed" | "faces">;
type Rescue = Pick<GameState, "removed" | "budget" | "history">;

export function freePairs(layout: Layout, { removed, faces }: Board): [number, number][] {
  const free = freeTiles(layout, removed);
  return free.flatMap((a, i) =>
    free
      .slice(i + 1)
      .filter((b) => matches(faces[a], faces[b]))
      .map((b): [number, number] => [a, b]),
  );
}

export function canUndo({ budget, history }: Rescue): boolean {
  return budget.undo > 0 && history.length > 0;
}

export function canShuffle(layout: Layout, { budget, removed }: Rescue): boolean {
  return budget.shuffle > 0 && isClearable(layout, removed);
}

export function evaluate(layout: Layout, state: Board & Rescue): GameStatus {
  if (state.removed.every(Boolean)) return "won";
  if (freePairs(layout, state).length > 0) return "playing";
  return canUndo(state) || canShuffle(layout, state) ? "stuck" : "lost";
}
