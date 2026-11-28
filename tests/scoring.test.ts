import { test } from "node:test";
import assert from "node:assert/strict";

import { createGame } from "../src/lib/engine/engine.ts";
import type { GameState } from "../src/lib/engine/types.ts";
import { LEVELS, parTimeMs } from "../src/lib/progression/levels.ts";
import { helpsUsed, score, stars } from "../src/lib/progression/scoring.ts";

const level = LEVELS.medium;
const par = parTimeMs(level, 96);
const won: GameState = {
  ...createGame({ layoutId: "pagode", seed: 1, difficulty: 0.3, budget: level.budget }),
  status: "won",
  elapsed: par,
};
const used = (hint: number, undo = 0) => ({ hint, undo, peek: 0, shuffle: 0 });

test("Zielzeiten der Stufen", () => {
  assert.deepEqual(
    Object.values(LEVELS).map((l) => parTimeMs(l, 96) / 1000),
    [336, 288, 240],
  );
});

test("Sterne: Sieg, Zeit und Hilfen, makellos", () => {
  assert.equal(stars({ ...won, status: "lost" }, level), 0);
  assert.equal(stars(won, level), 3);
  assert.equal(stars({ ...won, elapsed: par + 1 }, level), 1);
  assert.equal(stars({ ...won, used: used(1) }, level), 2);
  assert.equal(stars({ ...won, used: used(1, 1) }, level), 1);
  assert.equal(stars({ ...won, mismatches: 3, blockedTaps: 2 }, level), 3);
  assert.equal(stars({ ...won, mismatches: 3, blockedTaps: 3 }, level), 2);
  assert.equal(stars({ ...won, retry: true }, level), 2);
  assert.equal(helpsUsed({ ...won, used: used(2, 1) }), 3);
});

test("Punkte: Paare, Combos, Fehlgriffe, Boni", () => {
  const history = [0, 5000, 10_000, 15_001].map((at) => ({ tiles: [0, 1] as [number, number], at }));
  const playing: GameState = { ...won, status: "playing", history };
  // 100 + 125 + 150 + 100 (Combo gerissen)
  assert.equal(score(playing, level), 475);
  assert.equal(score({ ...playing, mismatches: 2 }, level), 455);
  assert.equal(score({ ...playing, history: [], blockedTaps: 4 }, level), 0);
  const unused = 2 + 3 + 2 + 1;
  assert.equal(score({ ...playing, status: "won", elapsed: par - 10_500 }, level), 475 + unused * 50 + 50);
  assert.equal(score({ ...playing, status: "won", elapsed: par + 60_000 }, level), 475 + unused * 50);
});

test("die Combo ist gedeckelt", () => {
  const history = Array.from({ length: 8 }, (_, i) => ({ tiles: [0, 1] as [number, number], at: i }));
  assert.equal(score({ ...won, status: "playing", history }, level), 800 + 25 * (1 + 2 + 3 + 4 + 5 + 5 + 5));
});
