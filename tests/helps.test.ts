import { test } from "node:test";
import assert from "node:assert/strict";

import { createGame, reduce } from "../src/lib/engine/engine.ts";
import { generateDeal } from "../src/lib/engine/generator.ts";
import { block } from "../src/lib/engine/layouts/block.ts";
import { getLayout } from "../src/lib/engine/layouts/index.ts";
import { createRandom } from "../src/lib/engine/rng.ts";
import { isFree, tilesBelow } from "../src/lib/engine/rules.ts";
import { canShuffle, evaluate, freePairs } from "../src/lib/engine/status.ts";
import { matches } from "../src/lib/engine/tiles.ts";
import {
  EngineError,
  type Budget,
  type Command,
  type Face,
  type GameState,
  type Layout,
} from "../src/lib/engine/types.ts";

const pagode = getLayout("pagode");
const NONE: Budget = { hint: 0, undo: 0, peek: 0, shuffle: 0 };
const PLENTY: Budget = { hint: 9, undo: 9, peek: 9, shuffle: 9 };
const hasCode = (code: string) => (e: unknown) => e instanceof EngineError && e.code === code;
const run = (state: GameState, command: Command, at = state.elapsed) =>
  reduce(state, { ...command, at });
const game = (budget: Budget, seed = 3, reserve = NONE) =>
  createGame({ layoutId: "pagode", seed, difficulty: 0.75, budget, reserve });
const clearPair = (state: GameState, [a, b]: [number, number]) =>
  run(run(state, { type: "tap", tile: a }), { type: "tap", tile: b });

/** Spielt zufällig, bis kein freies Paar mehr da ist. */
function deadEnd(budget: Budget, reserve = NONE): GameState {
  for (let seed = 1; seed < 100; seed++) {
    const random = createRandom(seed);
    let state = game(budget, seed, reserve);
    while (state.status === "playing") {
      const pairs = freePairs(pagode, state);
      state = clearPair(state, pairs[random.int(pairs.length)]);
    }
    if (state.status !== "won") return state;
  }
  throw new Error("no dead end found");
}

/** Vier Steine in zwei Zweierstapeln, kein freies Paar: der Fall aus dem Testspiel. */
const twoStacks: Layout = {
  id: "two-stacks",
  positions: [
    ...block(0, 0, 0, 1, 1),
    ...block(1, 0, 0, 1, 1),
    ...block(0, 6, 0, 1, 1),
    ...block(1, 6, 0, 1, 1),
  ],
};
const mismatched: Face[] = ["dots-1", "dots-1", "dots-2", "dots-2"];
const board = (layout: Layout, faces: Face[], budget: Partial<Budget>, history = 0) => ({
  removed: layout.positions.map(() => false),
  faces,
  budget: { ...NONE, ...budget },
  reserve: NONE,
  endlessUndo: false,
  history: Array.from({ length: history }, () => ({ tiles: [0, 0] as [number, number], at: 0 })),
});

test("zwei Zweierstapel ohne Paar: nur eine Rettung verhindert die Niederlage", () => {
  assert.equal(evaluate(twoStacks, board(twoStacks, mismatched, {})), "lost");
  assert.equal(evaluate(twoStacks, board(twoStacks, mismatched, { hint: 3, peek: 3 })), "lost");
  assert.equal(evaluate(twoStacks, board(twoStacks, mismatched, { shuffle: 1 })), "stuck");
  assert.equal(evaluate(twoStacks, board(twoStacks, mismatched, { undo: 1 })), "lost");
  assert.equal(evaluate(twoStacks, board(twoStacks, mismatched, { undo: 1 }, 1)), "stuck");
});

test("ein einzelner Stapel ist auch mit Mischen verloren", () => {
  const tower: Layout = { id: "tower", positions: twoStacks.positions.slice(0, 2) };
  const state = board(tower, ["dots-1", "dots-1"], { shuffle: 1 });
  assert.equal(canShuffle(tower, state), false);
  assert.equal(evaluate(tower, state), "lost");
});

test("ein freies Paar oder ein leeres Brett entscheidet den Status", () => {
  const matching = board(twoStacks, ["dots-1", "dots-2", "dots-1", "dots-2"], {});
  assert.equal(evaluate(twoStacks, matching), "playing");
  assert.equal(evaluate(twoStacks, { ...matching, removed: [true, true, true, true] }), "won");
});

test("Sackgasse ohne Budget beendet das Spiel", () => {
  const state = deadEnd(NONE);
  assert.equal(state.status, "lost");
  assert.deepEqual(state.events.at(-1), { type: "lost" });
  assert.throws(() => run(state, { type: "tap", tile: 0 }), hasCode("gameOver"));
  assert.throws(() => run(state, { type: "undo" }), hasCode("gameOver"));
});

test("in der Sackgasse sind nur Rettungen und Aufgeben erlaubt", () => {
  const state = deadEnd(PLENTY);
  assert.equal(state.status, "stuck");
  for (const command of [{ type: "tap", tile: 0 }, { type: "hint" }] as Command[]) {
    assert.throws(() => run(state, command), hasCode("gameStuck"));
  }
  const undone = run(state, { type: "undo" });
  assert.equal(undone.status, "playing");
  assert.equal(undone.history.length, state.history.length - 1);
  assert.equal(undone.budget.undo, state.budget.undo - 1);

  const shuffled = run(state, { type: "shuffle" });
  assert.equal(shuffled.status, "playing");
  assert.deepEqual(shuffled.removed, state.removed);
  assert.deepEqual(shuffled.events, [{ type: "shuffled" }]);

  assert.equal(run(state, { type: "giveUp" }).status, "lost");
});

test("Rückgängig nach dem Mischen lässt gültige Paare zurück", () => {
  let state = deadEnd(PLENTY);
  state = run(run(state, { type: "shuffle" }), { type: "undo" });
  assert.equal(state.status, "playing");
  assert.ok(freePairs(pagode, state).length > 0);
});

test("Hinweis zeigt ein freies Paar und kostet nur einmal", () => {
  const start = game({ ...NONE, hint: 1 });
  const hinted = run(start, { type: "hint" });
  const [a, b] = hinted.hinted!;
  assert.ok(isFree(pagode, hinted.removed, a) && isFree(pagode, hinted.removed, b));
  assert.ok(matches(hinted.faces[a], hinted.faces[b]));
  const again = run(hinted, { type: "hint" });
  assert.deepEqual(again.hinted, hinted.hinted);
  assert.equal(again.used.hint, 1);
  const cleared = clearPair(again, [a, b]);
  assert.equal(cleared.hinted, null);
  assert.throws(() => run(cleared, { type: "hint" }), hasCode("noBudget"));
});

test("Rückgängig braucht ein Paar und Budget", () => {
  const start = game({ ...NONE, undo: 1 });
  assert.throws(() => run(start, { type: "undo" }), hasCode("nothingToUndo"));
  const pair = generateDeal(pagode, 3, 0.75).solution[0];
  const undone = run(clearPair(start, pair), { type: "undo" });
  assert.ok(undone.removed.every((r) => !r));
  assert.equal(undone.used.undo, 1);
  assert.throws(() => run(clearPair(undone, pair), { type: "undo" }), hasCode("noBudget"));
});

test("Lupe zeigt alles darunter und kostet ohne Ergebnis nichts", () => {
  const start = game({ ...NONE, peek: 1 });
  const top = pagode.positions.findIndex((p) => p.z === 3);
  const below = tilesBelow(pagode, start.removed, top);
  // der oberste Stein liegt versetzt und überlappt je Ebene zwei Steine
  assert.deepEqual(below.map((i) => pagode.positions[i].z), [2, 2, 1, 1, 0, 0]);
  const ground = pagode.positions.findIndex((p) => p.z === 0);
  assert.throws(() => run(start, { type: "peek", tile: ground }), hasCode("nothingBelow"));
  const peeked = run(start, { type: "peek", tile: top });
  assert.deepEqual(peeked.events, [{ type: "peek", tile: top, below }]);
  assert.equal(peeked.budget.peek, 0);
  assert.throws(() => run(peeked, { type: "peek", tile: top }), hasCode("noBudget"));
});

test("Mischen ist begrenzt und ändert die Verteilung", () => {
  const start = game({ ...NONE, shuffle: 1 });
  const shuffled = run(start, { type: "shuffle" });
  assert.notDeepEqual(shuffled.faces, start.faces);
  assert.throws(() => run(shuffled, { type: "shuffle" }), hasCode("noBudget"));
});

test("die gespielte Zeit läuft nie rückwärts", () => {
  const first = run(game(NONE), { type: "tap", tile: 0 }, 5000);
  assert.equal(run(first, { type: "tap", tile: 0 }, 100).elapsed, 5000);
  assert.throws(() => run(first, { type: "tap", tile: 0 }, NaN), hasCode("invalidAction"));
  assert.throws(
    () => reduce(first, { type: "nope", at: 0 } as never),
    hasCode("invalidAction"),
  );
});

test("in der Sackgasse rettet ein Rückgängig aus dem Bonusvorrat, ein Hinweis nicht", () => {
  const state = deadEnd(NONE, { ...NONE, hint: 1, undo: 1 });
  assert.equal(state.status, "stuck");
  assert.throws(() => run(state, { type: "undo" }), hasCode("noBudget"));
  assert.throws(() => run(state, { type: "bonus", help: "hint" }), hasCode("gameStuck"));
  const undone = run(run(state, { type: "bonus", help: "undo" }), { type: "undo" });
  assert.equal(undone.status, "playing");
  assert.equal(undone.history.length, state.history.length - 1);
  assert.equal(undone.reserve.undo, 0);
});
