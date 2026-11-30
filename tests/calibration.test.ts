import { test } from "node:test";
import assert from "node:assert/strict";

import { LAYOUTS } from "../src/lib/engine/layouts/index.ts";
import { CAMPAIGN } from "../src/lib/progression/catalog.ts";
import { LEVEL_IDS, LEVELS } from "../src/lib/progression/levels.ts";
import {
  TIME_ATTACK_CLOCK,
  TIME_ATTACK_LEVEL,
} from "../src/lib/progression/timeAttack.ts";
import { winRate } from "../tools/calibrate.ts";

test("kein Level ist ohne Hilfen praktisch unlösbar", () => {
  for (const level of CAMPAIGN) {
    const rate = winRate(level.layoutId, level.difficulty, 200);
    assert.ok(rate >= 0.25, `${level.id}: ${Math.round(rate * 100)} %`);
  }
});

test("freies Spiel und Zen: jedes Brett ist in jeder Stufe gewinnbar", () => {
  for (const { id } of LAYOUTS) {
    for (const level of LEVEL_IDS) {
      const rate = winRate(id, LEVELS[level].difficulty, 200);
      assert.ok(rate >= 0.25, `${id} ${level}: ${Math.round(rate * 100)} %`);
    }
  }
});

test("Zeitangriff: bei 5 s je Paar ist jedes Brett gewinnbar, bei 7 s das größte nicht", () => {
  const { difficulty } = LEVELS[TIME_ATTACK_LEVEL];
  for (const { id } of LAYOUTS) {
    const rate = winRate(id, difficulty, 200, TIME_ATTACK_CLOCK);
    assert.ok(rate >= 0.25, `${id}: ${Math.round(rate * 100)} %`);
  }
  assert.equal(winRate("festung", difficulty, 20, TIME_ATTACK_CLOCK, 7000), 0);
});
