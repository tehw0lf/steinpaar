import { test } from "node:test";
import assert from "node:assert/strict";

import { CAMPAIGN } from "../src/lib/progression/catalog.ts";
import { winRate } from "../tools/calibrate.ts";

test("kein Level ist ohne Hilfen praktisch unlösbar", () => {
  for (const level of CAMPAIGN) {
    const rate = winRate(level.layoutId, level.difficulty, 200);
    assert.ok(rate >= 0.25, `${level.id}: ${Math.round(rate * 100)} %`);
  }
});
