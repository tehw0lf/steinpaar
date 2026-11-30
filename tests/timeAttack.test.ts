import assert from "node:assert/strict";
import { test } from "node:test";
import { LocalAdapter, type Timers } from "../src/lib/adapter/local.ts";
import type { Snapshot } from "../src/lib/adapter/types.ts";
import { createGame, reduce } from "../src/lib/engine/engine.ts";
import { generateDeal } from "../src/lib/engine/generator.ts";
import { formatRemaining } from "../src/lib/format.ts";
import { getLayout } from "../src/lib/engine/layouts/index.ts";
import { freeTiles } from "../src/lib/engine/rules.ts";
import { timeLeft } from "../src/lib/engine/status.ts";
import { matches } from "../src/lib/engine/tiles.ts";
import { EngineError, noHelps, type Command, type GameState } from "../src/lib/engine/types.ts";
import type { GameMode } from "../src/lib/progression/catalog.ts";
import { emptyDaily } from "../src/lib/progression/daily.ts";
import { LEVELS } from "../src/lib/progression/levels.ts";
import { isModeOpen } from "../src/lib/progression/modes.ts";
import { emptyProfile, type Profile } from "../src/lib/progression/profile.ts";
import { TIME_ATTACK_CLOCK } from "../src/lib/progression/timeAttack.ts";
import { emptySave, isSavedGame } from "../src/lib/storage/schema.ts";
import { SAVE_KEY, type Storage } from "../src/lib/storage/store.ts";
import { createExport, readExport } from "../src/lib/storage/transfer.ts";

const clock = { startMs: 10_000, perPairMs: 4000, slipMs: 3000 };
const SEED = 7;
const budget = { hint: 2, undo: 3, peek: 2, shuffle: 1 };
const { solution } = generateDeal(getLayout("pagode"), SEED, 0.3);

const start = () =>
  createGame({ layoutId: "pagode", seed: SEED, difficulty: 0.3, budget, clock });
const run = (state: GameState, command: Command, at: number) => reduce(state, { ...command, at });
const pair = (state: GameState, index: number, at: number) =>
  solution[index].reduce((s, tile) => run(s, { type: "tap", tile }, at), state);
const code = (expected: string) => (error: unknown) =>
  error instanceof EngineError && error.code === expected;

/** zwei freie Steine, die nicht zueinander passen */
function slipPair(state: GameState): [number, number] {
  const free = freeTiles(getLayout("pagode"), state.removed);
  const other = free.find((tile) => !matches(state.faces[free[0]], state.faces[tile]))!;
  return [free[0], other];
}

test("jedes Paar schreibt Zeit gut, ein Fehlgriff kostet welche", () => {
  let state = start();
  assert.equal(timeLeft(state, 0), 10_000);
  state = pair(state, 0, 2000);
  assert.equal(timeLeft(state, 2000), 12_000);
  const [a, b] = slipPair(state);
  state = run(run(state, { type: "tap", tile: a }, 3000), { type: "tap", tile: b }, 3000);
  assert.equal(timeLeft(state, 3000), 8000);
});

test("Zurück nimmt auch die Gutschrift zurück: Zeit lässt sich nicht vermehren", () => {
  let state = pair(start(), 0, 1000);
  state = run(state, { type: "undo" }, 1000);
  assert.equal(timeLeft(state, 1000), 9000);
  state = pair(state, 0, 1000);
  assert.equal(timeLeft(state, 1000), 13_000);
});

test("die Restzeit wird aufgerundet angezeigt, nie unter null", () => {
  assert.equal(formatRemaining(61_000), "1:01");
  assert.equal(formatRemaining(60_001), "1:01");
  assert.equal(formatRemaining(1), "0:01");
  assert.equal(formatRemaining(0), "0:00");
  assert.equal(formatRemaining(-500), "0:00");
});

test("die Engine glaubt „Zeit abgelaufen“ erst, wenn es stimmt", () => {
  assert.throws(() => run(start(), { type: "timeUp" }, 9999), code("timeLeft"));
  const over = run(start(), { type: "timeUp" }, 10_000);
  assert.equal(over.status, "lost");
  assert.deepEqual(over.events, [{ type: "lost" }]);
  const plain = createGame({ layoutId: "pagode", seed: SEED, difficulty: 0.3, budget });
  assert.equal(timeLeft(plain, 5), null);
  assert.throws(() => run(plain, { type: "timeUp" }, 10_000_000), code("invalidAction"));
});

test("nach Ablauf zählt kein Zug mehr", () => {
  assert.throws(() => pair(start(), 0, 10_000), code("timeOver"));
});

test("verbraucht ein Fehlgriff den Rest, ist das Spiel verloren", () => {
  const state = start();
  const [a, b] = slipPair(state);
  const next = run(run(state, { type: "tap", tile: a }, 8000), { type: "tap", tile: b }, 8000);
  assert.equal(next.status, "lost");
  assert.deepEqual(next.events.map((event) => event.type), ["mismatch", "lost"]);
});

function memoryStorage(initial: Record<string, string> = {}): Storage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

/** Spieluhr und Wecker von Hand */
function fakeTime() {
  let now = 0;
  let next = 0;
  const alarms = new Map<number, { callback: () => void; at: number }>();
  const timers: Timers = {
    set: (callback, ms) => (alarms.set(++next, { callback, at: now + ms }), next),
    clear: (handle) => void alarms.delete(handle as number),
  };
  return {
    timers,
    clock: () => now,
    /** verbleibende Zeit bis zu jedem gestellten Wecker */
    pending: () => [...alarms.values()].map((alarm) => alarm.at - now),
    wait(ms: number) {
      now += ms;
      // Kopie: Ein Wecker darf beim Klingeln den nächsten stellen
      for (const [id, alarm] of [...alarms]) {
        if (alarm.at <= now) {
          alarms.delete(id);
          alarm.callback();
        }
      }
    },
    ringEarly() {
      for (const [id, alarm] of [...alarms]) {
        alarms.delete(id);
        alarm.callback();
      }
    },
  };
}

/** Kapitel 3 ist offen (36 Sterne). */
const opened: Profile = {
  ...emptyProfile(),
  levels: Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [
      `${i < 10 ? 1 : 2}-${(i % 10) + 1}`,
      { stars: 3 as const, clears: 1, bestScore: 0 },
    ]),
  ),
};
const mode: GameMode = { type: "timeAttack", layoutId: "pagode" };
const full = TIME_ATTACK_CLOCK.startMs;

function setup(profile: Profile = opened) {
  const time = fakeTime();
  const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify({ ...emptySave(), profile }) });
  const open = () => {
    const adapter = new LocalAdapter(storage, time.clock, () => 0, time.timers);
    let snapshot!: Snapshot;
    adapter.subscribe((s) => (snapshot = s));
    return { adapter, state: () => snapshot };
  };
  return { time, storage, open, ...open() };
}

function solve(adapter: LocalAdapter) {
  const deal = generateDeal(getLayout("pagode"), SEED, LEVELS.medium.difficulty);
  for (const tiles of deal.solution) {
    for (const tile of tiles) adapter.dispatch({ type: "tap", tile });
  }
}

test("Zeitangriff erst ab Kapitel 3", () => {
  assert.ok(!isModeOpen(emptyProfile(), mode));
  assert.ok(isModeOpen(opened, mode));
  assert.ok(!isModeOpen(opened, { type: "timeAttack", layoutId: "festung" }));
});

test("Adapter: der Wecker beendet die Partie, ohne Boni und XP", () => {
  const { adapter, state, time } = setup();
  adapter.newGame(mode, SEED);
  assert.deepEqual(state().game!.reserve, noHelps());
  assert.deepEqual(time.pending(), [full]);
  time.wait(full - 1);
  assert.equal(state().game!.status, "playing");
  time.wait(1);
  assert.equal(state().game!.status, "lost");
  assert.deepEqual(time.pending(), []);
});

test("Adapter: Pause hält den Countdown an, Züge stellen den Wecker neu", () => {
  const { adapter, time, state } = setup();
  adapter.newGame(mode, SEED);
  time.wait(1000);
  adapter.pause();
  assert.deepEqual(time.pending(), []);
  time.wait(full);
  assert.equal(state().game!.status, "playing");
  adapter.resume();
  assert.deepEqual(time.pending(), [full - 1000]);
  const [first] = generateDeal(getLayout("pagode"), SEED, 0.3).solution;
  for (const tile of first) adapter.dispatch({ type: "tap", tile });
  assert.deepEqual(time.pending(), [full - 1000 + TIME_ATTACK_CLOCK.perPairMs]);
  time.ringEarly();
  assert.equal(state().game!.status, "playing");
  assert.equal(time.pending().length, 1);
});

test("Adapter: nach dem Neuladen läuft der Countdown weiter", () => {
  const { adapter, time, open } = setup();
  adapter.newGame(mode, SEED);
  time.wait(30_000);
  adapter.pause();
  const again = open();
  assert.equal(again.state().game!.status, "playing");
  assert.ok(time.pending().includes(full - 30_000));
});

test("Adapter: ein verspäteter Zug beendet die Partie statt zu zählen", () => {
  const silent: Timers = { set: () => 1, clear: () => {} };
  let now = 0;
  const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify({ ...emptySave(), profile: opened }) });
  const adapter = new LocalAdapter(storage, () => now, () => 0, silent);
  let snapshot!: Snapshot;
  adapter.subscribe((s) => (snapshot = s));
  adapter.newGame(mode, SEED);
  now = full + 5;
  adapter.dispatch({ type: "tap", tile: 0 });
  assert.equal(snapshot.game!.status, "lost");
});

test("Bestzeit: je Brett die höchste Restzeit, eine Wiederholung zählt nicht", () => {
  const { adapter, state, time, open } = setup();
  adapter.newGame(mode, SEED);
  time.wait(20_000);
  solve(adapter);
  assert.equal(state().game!.status, "won");
  const first = state().profile.timeAttack.pagode;
  assert.equal(first, timeLeft(state().game!, state().game!.elapsed));
  assert.equal(state().profile.xp, 0);
  assert.equal(state().reward, null);
  assert.equal(open().state().profile.timeAttack.pagode, first);

  adapter.retry();
  solve(adapter);
  assert.equal(state().profile.timeAttack.pagode, first);

  adapter.newGame(mode, SEED);
  time.wait(40_000);
  solve(adapter);
  assert.equal(state().profile.timeAttack.pagode, first, "schlechtere Zeit");
  adapter.newGame(mode, SEED);
  solve(adapter);
  assert.equal(state().profile.timeAttack.pagode, first! + 20_000);
});

test("Speicher: nur der Zeitangriff hat eine Uhr", () => {
  const { adapter, storage } = setup();
  adapter.newGame(mode, SEED);
  const game = JSON.parse(storage.data.get(SAVE_KEY)!).game;
  assert.ok(isSavedGame(game));
  assert.ok(!isSavedGame({ ...game, clock: undefined }));
  assert.ok(!isSavedGame({ ...game, clock: { startMs: -1 } }));
  assert.ok(!isSavedGame({ ...game, mode: { type: "free", level: "medium", layoutId: "pagode" } }));
});

test("Schema 3: die Serie bleibt, die Bestzeiten beginnen leer", () => {
  const daily = { lastDate: "2027-01-04", streak: 2, bestStreak: 5, attempted: "2027-01-04" };
  const profile: Record<string, unknown> = { ...emptyProfile(), xp: 60, daily };
  delete profile.timeAttack;
  const storage = memoryStorage({
    [SAVE_KEY]: JSON.stringify({ schema: 3, profile, game: null, backup: null }),
  });
  let snapshot!: Snapshot;
  new LocalAdapter(storage).subscribe((s) => (snapshot = s));
  assert.equal(snapshot.notice, null);
  assert.deepEqual(snapshot.profile.daily, daily);
  assert.deepEqual(snapshot.profile.timeAttack, {});
  assert.notDeepEqual(daily, emptyDaily());
});

test("Sicherung: Bestzeiten kommen mit, Unsinniges wird abgelehnt", () => {
  const good = readExport(createExport({ ...opened, timeAttack: { teich: 12_000 } }, 5));
  assert.ok(good.ok);
  assert.deepEqual(good.profile.timeAttack, { teich: 12_000 });
  for (const timeAttack of [{ nope: 1 }, { teich: -1 }, { teich: "1" }, null]) {
    const bad = { ...opened, timeAttack } as unknown as Profile;
    assert.equal(readExport(createExport(bad, 5)).ok, false, JSON.stringify(timeAttack));
  }
});
