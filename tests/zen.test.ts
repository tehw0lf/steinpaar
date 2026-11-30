import assert from "node:assert/strict";
import { test } from "node:test";
import { LocalAdapter } from "../src/lib/adapter/local.ts";
import type { Snapshot } from "../src/lib/adapter/types.ts";
import { createGame, reduce } from "../src/lib/engine/engine.ts";
import { generateDeal } from "../src/lib/engine/generator.ts";
import { getLayout } from "../src/lib/engine/layouts/index.ts";
import { createRandom } from "../src/lib/engine/rng.ts";
import { freePairs } from "../src/lib/engine/status.ts";
import { noHelps, type GameState } from "../src/lib/engine/types.ts";
import { rulesFor, type GameMode } from "../src/lib/progression/catalog.ts";
import { LEVELS } from "../src/lib/progression/levels.ts";
import { isLayoutOpen, isModeOpen } from "../src/lib/progression/modes.ts";
import { emptyProfile, type Profile } from "../src/lib/progression/profile.ts";
import { emptySave, SCHEMA } from "../src/lib/storage/schema.ts";
import { SAVE_KEY, type Storage } from "../src/lib/storage/store.ts";
import { readExport } from "../src/lib/storage/transfer.ts";

const zen: GameMode = { type: "zen", level: "hard", layoutId: "pagode" };

function memoryStorage(initial: Record<string, string> = {}): Storage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

function latest(adapter: LocalAdapter): () => Snapshot {
  let snapshot!: Snapshot;
  adapter.subscribe((s) => (snapshot = s));
  return () => snapshot;
}

/** Spielt zufällig, bis kein Paar mehr frei ist. */
function deadEnd(endlessUndo: boolean): GameState {
  const layout = getLayout("pagode");
  const none = noHelps();
  for (let seed = 1; seed < 200; seed++) {
    const random = createRandom(seed);
    let state = createGame({ layoutId: "pagode", seed, difficulty: 0.75, budget: none, endlessUndo });
    while (state.status === "playing") {
      const pairs = freePairs(layout, state);
      for (const tile of pairs[random.int(pairs.length)]) {
        state = reduce(state, { type: "tap", tile, at: 0 });
      }
    }
    if (state.status !== "won") return state;
  }
  throw new Error("no dead end found");
}

test("Zurück ist auch ohne Budget und mehrfach möglich", () => {
  let state = deadEnd(true);
  assert.equal(state.status, "stuck");
  const pairs = state.history.length;
  while (state.history.length > 0) state = reduce(state, { type: "undo", at: 0 });
  assert.equal(state.used.undo, pairs);
  assert.equal(state.budget.undo, 0);
  assert.ok(state.removed.every((r) => !r));
});

test("ohne Zen bleibt dieselbe Sackgasse verloren", () => {
  assert.equal(deadEnd(false).status, "lost");
});

test("Adapter: Zen übersteht den Neustart, ohne Boni, Belohnung und XP", () => {
  const storage = memoryStorage();
  const profile: Profile = { ...emptyProfile(), inventory: { hint: 2, undo: 2, peek: 2, shuffle: 0 } };
  storage.setItem(SAVE_KEY, JSON.stringify({ ...emptySave(), profile }));
  const adapter = new LocalAdapter(storage);
  adapter.newGame(zen, 5);
  const state = latest(adapter);
  assert.equal(state().game!.endlessUndo, true);
  assert.deepEqual(state().game!.reserve, noHelps());

  const { solution } = generateDeal(getLayout("pagode"), 5, LEVELS.hard.difficulty);
  for (const tile of solution[0]) adapter.dispatch({ type: "tap", tile });
  // Stufe „Schwer“ hat nur ein Rückgängig im Budget
  for (let i = 0; i < 3; i++) {
    adapter.dispatch({ type: "undo" });
    for (const tile of solution[0]) adapter.dispatch({ type: "tap", tile });
  }
  const again = latest(new LocalAdapter(storage));
  assert.equal(again().game!.used.undo, 3);
  assert.deepEqual(again().mode, zen);

  for (const pair of solution.slice(1)) {
    for (const tile of pair) adapter.dispatch({ type: "tap", tile });
  }
  assert.equal(state().game!.status, "won");
  assert.equal(state().reward, null);
  assert.deepEqual(state().profile, profile);
});

test("freies Spiel hat weiterhin ein begrenztes Zurück", () => {
  const adapter = new LocalAdapter(memoryStorage());
  adapter.newGame({ type: "free", level: "hard", layoutId: "garten" }, 5);
  assert.equal(latest(adapter)().game!.endlessUndo, false);
});

test("Bretter: Garten und Pagode ab Start, die übrigen mit ihrem Kapitel", () => {
  const fresh = emptyProfile();
  assert.ok(isLayoutOpen(fresh, "garten"));
  assert.ok(isLayoutOpen(fresh, "pagode"));
  assert.ok(!isLayoutOpen(fresh, "bruecke"));
  assert.ok(!isLayoutOpen(fresh, "nope"));
  const levels = Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [
      `${i < 10 ? 1 : 2}-${(i % 10) + 1}`,
      { stars: 3 as const, clears: 1, bestScore: 0 },
    ]),
  );
  assert.ok(isLayoutOpen({ ...fresh, levels }, "bruecke"));
  assert.ok(!isModeOpen(fresh, { type: "zen", level: "easy", layoutId: "festung" }));

  const adapter = new LocalAdapter(memoryStorage());
  adapter.newGame({ type: "zen", level: "easy", layoutId: "festung" }, 1);
  assert.equal(latest(adapter)().game, null);
});

test("unbekannte Stufen oder Bretter ergeben keine Regeln", () => {
  assert.equal(rulesFor({ type: "zen", level: "medium", layoutId: "nope" }), undefined);
  assert.equal(rulesFor({ type: "free", level: "medium", layoutId: "garten" })!.layoutId, "garten");
});

test("Schema 1: freies Spiel läuft auf der Pagode weiter, der Fortschritt bleibt", () => {
  const profile: Profile = { ...emptyProfile(), xp: 321 };
  const game = {
    generator: 1,
    mode: { type: "free", level: "medium" },
    layoutId: "pagode",
    seed: 11,
    difficulty: LEVELS.medium.difficulty,
    budget: LEVELS.medium.budget,
    reserve: noHelps(),
    retry: false,
    elapsed: 4000,
    actions: [{ type: "tap", tile: 0, at: 100 }],
    reward: null,
  };
  const storage = memoryStorage({
    [SAVE_KEY]: JSON.stringify({ schema: 1, profile, game, backup: { at: 5, xp: 100 } }),
  });
  const adapter = new LocalAdapter(storage);
  const state = latest(adapter)();
  assert.equal(state.notice, null);
  assert.deepEqual(state.mode, { type: "free", level: "medium", layoutId: "pagode" });
  assert.equal(state.profile.xp, 321);
  assert.deepEqual(state.backup, { at: 5, xp: 100 });
  assert.equal(adapter.elapsed() >= 4000, true);
  adapter.pause();
  assert.equal(JSON.parse(storage.data.get(SAVE_KEY)!).schema, SCHEMA);
});

test("Sicherungsdatei mit Schema 1 lässt sich weiter laden", () => {
  // erzeugt mit Version 0.1.8
  const file =
    '{"kind":"steinpaar-progress","schema":1,"exportedAt":1795800000000,"profile":{"xp":150,"nextBonus":0,"levels":{"1-1":{"stars":3,"clears":1,"bestScore":4200}},"inventory":{"hint":1,"undo":0,"peek":0,"shuffle":0}},"checksum":"266dde4c"}';
  const result = readExport(file);
  assert.ok(result.ok);
  assert.equal(result.profile.xp, 150);
  assert.equal(result.profile.levels["1-1"].stars, 3);
});
