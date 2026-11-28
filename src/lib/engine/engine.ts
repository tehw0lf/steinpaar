/** Reiner Reducer: kein DOM, keine Timer, keine Seiteneffekte. */
import { generateDeal } from "./generator.ts";
import { getLayout } from "./layouts/index.ts";
import { isFree } from "./rules.ts";
import { matches } from "./tiles.ts";
import { EngineError, type Action, type GameState } from "./types.ts";

export interface NewGame {
  layoutId: string;
  seed: number;
  difficulty: number;
}

export function createGame({ layoutId, seed, difficulty }: NewGame): GameState {
  const { faces } = generateDeal(getLayout(layoutId), seed, difficulty);
  return {
    layoutId,
    seed,
    difficulty,
    faces,
    removed: faces.map(() => false),
    selected: null,
    history: [],
    mismatches: 0,
    blockedTaps: 0,
    status: "playing",
    events: [],
  };
}

export function reduce(state: GameState, action: Action): GameState {
  const { tile } = action;
  if (state.status !== "playing") throw new EngineError("gameOver", "The game is over");
  if (!Number.isInteger(tile) || tile < 0 || tile >= state.faces.length) {
    throw new EngineError("unknownTile", `No tile at index ${tile}`);
  }
  if (state.removed[tile]) throw new EngineError("tileRemoved", `Tile ${tile} is already gone`);

  if (!isFree(getLayout(state.layoutId), state.removed, tile)) {
    return { ...state, blockedTaps: state.blockedTaps + 1, events: [{ type: "blocked", tile }] };
  }

  const first = state.selected;
  if (first === null) {
    return { ...state, selected: tile, events: [{ type: "selected", tile }] };
  }
  if (first === tile) {
    return { ...state, selected: null, events: [{ type: "deselected", tile }] };
  }
  if (!matches(state.faces[first], state.faces[tile])) {
    // Die Auswahl wandert zum neuen Stein; nie zeigt das Spiel den Partner an.
    return {
      ...state,
      selected: tile,
      mismatches: state.mismatches + 1,
      events: [{ type: "mismatch", tiles: [first, tile] }],
    };
  }

  const removed = state.removed.slice();
  removed[first] = removed[tile] = true;
  const won = removed.every(Boolean);
  return {
    ...state,
    removed,
    selected: null,
    history: [...state.history, [first, tile]],
    status: won ? "won" : "playing",
    events: [
      { type: "matched", tiles: [first, tile] },
      ...(won ? [{ type: "won" } as const] : []),
    ],
  };
}
