import { test } from "node:test";
import assert from "node:assert/strict";

import { createGame, reduce } from "../src/lib/engine/engine.ts";
import { evaluate } from "../src/lib/engine/status.ts";
import { block } from "../src/lib/engine/layouts/block.ts";
import { EngineError, noHelps, type Command, type Face, type Layout } from "../src/lib/engine/types.ts";
import { CAMPAIGN, campaignLevel, CHAPTERS } from "../src/lib/progression/catalog.ts";
import {
  applyWin,
  chapterStars,
  emptyProfile,
  experience,
  isChapterOpen,
  isLevelOpen,
  MAX_BONUS,
  playerLevel,
  totalStars,
  type Profile,
  type Stars,
} from "../src/lib/progression/profile.ts";
import { stars } from "../src/lib/progression/scoring.ts";

const level = (id: string) => campaignLevel(id)!;
/** Profil mit den ersten `count` Leveln gewonnen. */
const cleared = (count: number, earned: Stars): Profile => ({
  ...emptyProfile(),
  levels: Object.fromEntries(
    CAMPAIGN.slice(0, count).map((l) => [l.id, { stars: earned, clears: 1, bestScore: 0 }]),
  ),
});

test("Katalog: Schwierigkeit steigt, Schwellen sind erreichbar, Mischen verschwindet", () => {
  assert.deepEqual(CHAPTERS.map((c) => c.requiredStars), [0, 15, 34, 57, 84, 115]);
  for (const chapter of CHAPTERS) {
    assert.ok(chapter.requiredStars <= 30 * (chapter.number - 1));
  }
  assert.equal(level("1-1").difficulty, 0);
  assert.equal(level("1-10").difficulty, 0.36);
  assert.equal(level("6-10").difficulty, 0.86);
  assert.deepEqual(CHAPTERS.map((c) => c.budget.shuffle), [1, 1, 1, 1, 0, 0]);
  assert.ok(CHAPTERS.every((c) => c.budget.hint && c.budget.undo && c.budget.peek));
});

test("Level öffnen sich nacheinander, Kapitel über Sterne", () => {
  const start = emptyProfile();
  assert.ok(isLevelOpen(start, level("1-1")));
  assert.ok(!isLevelOpen(start, level("1-2")));
  assert.ok(isLevelOpen(cleared(1, 1), level("1-2")));
  assert.ok(!isChapterOpen(cleared(10, 1), 2));
  const half = { ...cleared(10, 1) };
  for (let i = 1; i <= 5; i++) half.levels[`1-${i}`] = { stars: 2, clears: 1, bestScore: 0 };
  assert.equal(totalStars(half), 15);
  assert.equal(chapterStars(half, 1), 15);
  assert.ok(isChapterOpen(half, 2));
  assert.ok(isLevelOpen(half, level("2-1")));
  assert.ok(!isLevelOpen(half, level("2-2")));
  assert.ok(!isChapterOpen(half, 3));
  assert.ok(!isChapterOpen(half, 7));
});

test("Spielerlevel kosten immer mehr", () => {
  assert.deepEqual(playerLevel(0), { level: 1, into: 0, needed: 200 });
  assert.deepEqual(playerLevel(199), { level: 1, into: 199, needed: 200 });
  assert.deepEqual(playerLevel(200), { level: 2, into: 0, needed: 300 });
  assert.deepEqual(playerLevel(600), { level: 3, into: 100, needed: 400 });
});

test("XP: neue Sterne voll, Wiederholen immer weniger", () => {
  const two = level("2-1");
  assert.equal(experience(two, 2), 120);
  const record = (clears: number, earned: Stars) => ({ stars: earned, clears, bestScore: 0 });
  assert.equal(experience(two, 3, record(1, 2)), 60 + 60);
  assert.equal(experience(two, 2, record(1, 2)), 60);
  assert.equal(experience(two, 2, record(2, 3)), 30);
  assert.equal(experience(two, 2, record(3, 2)), 12);
  assert.equal(experience(two, 2, record(99, 2)), 12);
});

test("Sieg: beste Werte bleiben, Boni bei Level-Up und erstem 3-Sterne-Sieg", () => {
  const start = emptyProfile();
  const one = applyWin(start, level("1-1"), 3, 500);
  assert.deepEqual(one.reward, { xp: 150, levelUp: null, bonuses: ["hint"] });
  const two = applyWin(one.profile, level("1-1"), 1, 100);
  assert.deepEqual(two.profile.levels["1-1"], { stars: 3, clears: 2, bestScore: 500 });
  assert.deepEqual(two.reward, { xp: 25, levelUp: null, bonuses: [] });
  const three = applyWin(two.profile, level("1-2"), 3, 1);
  assert.deepEqual(three.reward, { xp: 150, levelUp: 2, bonuses: ["undo", "peek"] });
  assert.deepEqual(three.profile.inventory, { hint: 1, undo: 1, peek: 1, shuffle: 0 });
  assert.equal(start.xp, 0, "das alte Profil bleibt unverändert");
});

test("Boni: gedeckelt, volle Sorten werden übersprungen", () => {
  let profile = emptyProfile();
  const given: string[] = [];
  for (const l of CAMPAIGN.slice(0, 20)) {
    const result = applyWin(profile, l, 3, 0);
    profile = result.profile;
    given.push(...result.reward.bonuses);
  }
  assert.equal(given.length, 3 * MAX_BONUS);
  assert.deepEqual(profile.inventory, { hint: 3, undo: 3, peek: 3, shuffle: 0 });
  const spent = { ...profile, inventory: { ...profile.inventory, undo: 2 } };
  assert.deepEqual(applyWin(spent, level("3-1"), 3, 0).reward.bonuses, ["undo"]);
});

const run = (state: ReturnType<typeof createGame>, command: Command) =>
  reduce(state, { ...command, at: 0 });
const hasCode = (code: string) => (e: unknown) => e instanceof EngineError && e.code === code;

test("Bonus: nur bei leerem Budget, nie Mischen, begrenzt auf den Vorrat", () => {
  const start = createGame({
    layoutId: "garten",
    seed: 1,
    difficulty: 0,
    budget: { hint: 0, undo: 1, peek: 0, shuffle: 0 },
    reserve: { hint: 1, undo: 1, peek: 0, shuffle: 5 },
  });
  assert.equal(start.reserve.shuffle, 0);
  assert.throws(() => run(start, { type: "bonus", help: "shuffle" }), hasCode("noBonus"));
  assert.throws(() => run(start, { type: "bonus", help: "undo" }), hasCode("noBonus"));
  assert.throws(() => run(start, { type: "bonus", help: "peek" }), hasCode("noBonus"));
  const taken = run(start, { type: "bonus", help: "hint" });
  assert.equal(taken.budget.hint, 1);
  assert.equal(taken.reserve.hint, 0);
  assert.equal(taken.bonuses, 1);
  assert.deepEqual(taken.events, [{ type: "bonus", help: "hint" }]);
  assert.throws(() => run(taken, { type: "bonus", help: "hint" }), hasCode("noBonus"));
});

test("Bonus: Rückgängig aus dem Vorrat hält eine Sackgasse offen", () => {
  const stacks: Layout = {
    id: "stacks",
    positions: [...block(0, 0, 0, 1, 1), ...block(1, 0, 0, 1, 1), ...block(0, 6, 0, 1, 1), ...block(1, 6, 0, 1, 1)],
  };
  const faces: Face[] = ["dots-1", "dots-1", "dots-2", "dots-2"];
  const board = {
    removed: [false, false, false, false],
    faces,
    budget: noHelps(),
    reserve: { ...noHelps(), undo: 1 },
    endlessUndo: false,
    history: [{ tiles: [0, 0] as [number, number], at: 0 }],
  };
  assert.equal(evaluate(stacks, board), "stuck");
  assert.equal(evaluate(stacks, { ...board, reserve: noHelps() }), "lost");
});

test("Sterne: ein Bonus nach verbrauchtem Budget lässt höchstens einen Stern zu", () => {
  const rules = level("1-1");
  const state = {
    ...createGame({ ...rules, seed: 1 }),
    status: "won" as const,
    // eine Hilfe aus dem Budget und eine aus dem Bonus
    used: { ...noHelps(), hint: 2 },
    bonuses: 1,
  };
  assert.equal(stars(state, rules), 1);
});
