import { test } from "node:test";
import assert from "node:assert/strict";

import { LAYOUTS } from "../src/lib/engine/layouts/index.ts";
import { CAMPAIGN } from "../src/lib/progression/catalog.ts";
import { LEVEL_IDS, LEVELS } from "../src/lib/progression/levels.ts";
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
