/** Reiner Reducer: kein DOM, keine Timer, keine Seiteneffekte. */
import { generateDeal, reshuffle } from "./generator.ts";
import { getLayout } from "./layouts/index.ts";
import { createRandom } from "./rng.ts";
import { isFree, tilesBelow } from "./rules.ts";
import { evaluate, freePairs, timeLeft } from "./status.ts";
import { matches } from "./tiles.ts";
import {
  EngineError,
  type Action,
  type Budget,
  type Clock,
  type GameEvent,
  type GameState,
  type Help,
  type Layout,
  noHelps,
} from "./types.ts";

export interface NewGame {
  layoutId: string;
  seed: number;
  difficulty: number;
  budget: Budget;
  retry?: boolean;
  /** Boni, die in diesem Spiel zur Verfügung stehen */
  reserve?: Budget;
  /** Zurück ist unbegrenzt */
  endlessUndo?: boolean;
  /** Zeitlimit des Zeitangriffs */
  clock?: Clock;
}

export function createGame(options: NewGame): GameState {
  const { layoutId, seed, difficulty, budget, retry = false, reserve = noHelps() } = options;
  const { endlessUndo = false, clock } = options;
  const { faces } = generateDeal(getLayout(layoutId), seed, difficulty);
  return {
    layoutId,
    seed,
    difficulty,
    retry,
    faces,
    removed: faces.map(() => false),
    selected: null,
    hinted: null,
    history: [],
    mismatches: 0,
    blockedTaps: 0,
    clock: clock ? { ...clock } : null,
    endlessUndo,
    budget: { ...budget },
    used: noHelps(),
    // Mischen gibt es nie als Bonus
    reserve: { ...reserve, shuffle: 0 },
    bonuses: 0,
    elapsed: 0,
    status: "playing",
    events: [],
  };
}

/** Bucht eine Hilfe ab. */
function spend(state: GameState, help: Help): GameState {
  if (state.budget[help] <= 0) throw new EngineError("noBudget", `No ${help} left`);
  return {
    ...state,
    budget: { ...state.budget, [help]: state.budget[help] - 1 },
    used: { ...state.used, [help]: state.used[help] + 1 },
  };
}

/** Setzt den Status nach einer Änderung am Brett und meldet Übergänge. */
function settle(layout: Layout, state: GameState, events: GameEvent[]): GameState {
  const status = evaluate(layout, state);
  const change: GameEvent[] = status === "playing" ? [] : [{ type: status }];
  return { ...state, status, events: [...events, ...change] };
}

function checkTile(state: GameState, tile: number): void {
  if (!Number.isInteger(tile) || tile < 0 || tile >= state.faces.length) {
    throw new EngineError("unknownTile", `No tile at index ${tile}`);
  }
  if (state.removed[tile]) throw new EngineError("tileRemoved", `Tile ${tile} is already gone`);
}

function tap(layout: Layout, state: GameState, tile: number): GameState {
  checkTile(state, tile);
  if (!isFree(layout, state.removed, tile)) {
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
  const next: GameState = {
    ...state,
    removed,
    selected: null,
    hinted: null,
    history: [...state.history, { tiles: [first, tile], at: state.elapsed }],
  };
  return settle(layout, next, [{ type: "matched", tiles: [first, tile] }]);
}

function hint(layout: Layout, state: GameState): GameState {
  // Solange ein Hinweis sichtbar ist, kostet erneutes Fragen nichts.
  if (state.hinted) return { ...state, events: [{ type: "hint", tiles: state.hinted }] };
  const paid = spend(state, "hint");
  const pairs = freePairs(layout, state);
  const tiles = pairs[createRandom(state.seed + paid.used.hint).int(pairs.length)];
  return { ...paid, selected: null, hinted: tiles, events: [{ type: "hint", tiles }] };
}

function undo(layout: Layout, state: GameState): GameState {
  const last = state.history.at(-1);
  if (!last) throw new EngineError("nothingToUndo", "No match to take back");
  // unbegrenzt: gezählt wird trotzdem, abgebucht nichts
  const paid = state.endlessUndo
    ? { ...state, used: { ...state.used, undo: state.used.undo + 1 } }
    : spend(state, "undo");
  const removed = state.removed.slice();
  for (const tile of last.tiles) removed[tile] = false;
  const next: GameState = {
    ...paid,
    removed,
    selected: null,
    hinted: null,
    history: state.history.slice(0, -1),
  };
  return settle(layout, next, [{ type: "undone", tiles: last.tiles }]);
}

function peek(layout: Layout, state: GameState, tile: number): GameState {
  checkTile(state, tile);
  const below = tilesBelow(layout, state.removed, tile);
  if (below.length === 0) throw new EngineError("nothingBelow", `Nothing below tile ${tile}`);
  return { ...spend(state, "peek"), events: [{ type: "peek", tile, below }] };
}

function shuffle(layout: Layout, state: GameState): GameState {
  const paid = spend(state, "shuffle");
  const seed = (state.seed + Math.imul(paid.used.shuffle, 0x9e3779b9)) | 0;
  const deal = reshuffle(layout, state.removed, state.faces, seed, state.difficulty);
  if (!deal) throw new EngineError("cannotShuffle", "The remaining shape cannot be cleared");
  const next: GameState = { ...paid, faces: deal.faces, selected: null, hinted: null };
  return settle(layout, next, [{ type: "shuffled" }]);
}

/** Holt eine Einheit aus dem Vorrat ins Budget, aber erst, wenn es leer ist. */
function bonus(state: GameState, help: Help): GameState {
  if (!(state.reserve[help] > 0) || state.budget[help] > 0) {
    throw new EngineError("noBonus", `No bonus ${help} to take`);
  }
  return {
    ...state,
    reserve: { ...state.reserve, [help]: state.reserve[help] - 1 },
    budget: { ...state.budget, [help]: 1 },
    bonuses: state.bonuses + 1,
    events: [{ type: "bonus", help }],
  };
}

const lose = (state: GameState, events: GameEvent[] = []): GameState => ({
  ...state,
  status: "lost",
  selected: null,
  hinted: null,
  events: [...events, { type: "lost" }],
});

/** Ist nach dieser Änderung noch Zeit? Fehlgriffe und Zurück können sie aufbrauchen. */
function expire(state: GameState): GameState {
  if (state.status === "won" || state.status === "lost") return state;
  const left = timeLeft(state, state.elapsed);
  if (left === null || left > 0) return state;
  return lose(state, state.events.filter((event) => event.type !== "stuck"));
}

export function reduce(state: GameState, action: Action): GameState {
  if (state.status === "won" || state.status === "lost") {
    throw new EngineError("gameOver", "The game is over");
  }
  const rescue =
    action.type === "undo" ||
    action.type === "shuffle" ||
    action.type === "giveUp" ||
    action.type === "timeUp" ||
    (action.type === "bonus" && action.help === "undo");
  if (state.status === "stuck" && !rescue) {
    throw new EngineError("gameStuck", "No move left: undo, shuffle or give up");
  }
  if (!Number.isFinite(action.at)) throw new EngineError("invalidAction", "Action without time");

  const layout = getLayout(state.layoutId);
  // Die Zeit läuft nie rückwärts.
  const timed = { ...state, elapsed: Math.max(state.elapsed, action.at) };
  const left = timeLeft(timed, timed.elapsed);
  if (action.type === "timeUp") {
    if (left === null) throw new EngineError("invalidAction", "Game without a clock");
    if (left > 0) throw new EngineError("timeLeft", "There is still time left");
    return lose(timed);
  }
  if (left !== null && left <= 0) throw new EngineError("timeOver", "Time is up");
  return expire(apply(layout, timed, action));
}

function apply(layout: Layout, timed: GameState, action: Exclude<Action, { type: "timeUp" }>): GameState {
  switch (action.type) {
    case "tap":
      return tap(layout, timed, action.tile);
    case "hint":
      return hint(layout, timed);
    case "undo":
      return undo(layout, timed);
    case "peek":
      return peek(layout, timed, action.tile);
    case "shuffle":
      return shuffle(layout, timed);
    case "bonus":
      return bonus(timed, action.help);
    case "giveUp":
      return lose(timed);
    default:
      throw new EngineError("invalidAction", "Unknown action");
  }
}
