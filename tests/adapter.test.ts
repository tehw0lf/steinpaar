import { test } from "node:test";
import assert from "node:assert/strict";

import { LocalAdapter, SAVE_KEY, type Storage } from "../src/lib/adapter/local.ts";
import { generateDeal } from "../src/lib/engine/generator.ts";
import { getLayout } from "../src/lib/engine/layouts/index.ts";
import { createRandom } from "../src/lib/engine/rng.ts";
import { freePairs } from "../src/lib/engine/status.ts";
import { tileGroups } from "../src/lib/engine/tiles.ts";
import { ENGINE_ERROR_CODES, HELPS, type GameState } from "../src/lib/engine/types.ts";
import { faceName, LANGS, TRANSLATIONS } from "../src/lib/i18n.ts";
import { LEVEL_IDS, LEVELS } from "../src/lib/progression/levels.ts";
import { DEFAULT_SETTINGS, parseSettings } from "../src/lib/settings.ts";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

function fakeClock() {
  let now = 1000;
  return { read: () => now, wait: (ms: number) => (now += ms) };
}

const pagode = getLayout("pagode");
const options = { layoutId: "pagode", seed: 11, level: "medium" } as const;
const solution = generateDeal(pagode, 11, LEVELS.medium.difficulty).solution;

function latestState(adapter: LocalAdapter): () => GameState | null {
  let latest: GameState | null = null;
  adapter.subscribe((s) => (latest = s));
  return () => latest;
}

const tap = (adapter: LocalAdapter, ...tiles: number[]) =>
  tiles.forEach((tile) => adapter.dispatch({ type: "tap", tile }));

test("Adapter: Partie samt Hilfen und Zeit übersteht den Neustart", () => {
  const storage = memoryStorage();
  const clock = fakeClock();
  const first = new LocalAdapter(storage, clock.read);
  assert.equal(first.level, null);
  const before = latestState(first);
  first.newGame(options);
  tap(first, ...solution[0]);
  clock.wait(2000);
  first.dispatch({ type: "undo" });
  first.dispatch({ type: "hint" });
  first.dispatch({ type: "shuffle" });
  const top = pagode.positions.findIndex((p) => p.z === 3);
  first.dispatch({ type: "peek", tile: top });

  const second = new LocalAdapter(storage, clock.read);
  assert.equal(second.level, "medium");
  assert.deepEqual(latestState(second)(), { ...before()!, events: [] });
  assert.equal(second.elapsed(), 2000);
});

test("Adapter: die Uhr pausiert und stoppt am Spielende", () => {
  const storage = memoryStorage();
  const clock = fakeClock();
  const adapter = new LocalAdapter(storage, clock.read);
  const state = latestState(adapter);
  adapter.newGame(options);
  clock.wait(3000);
  adapter.pause();
  clock.wait(60_000);
  assert.equal(adapter.elapsed(), 3000);
  assert.equal(new LocalAdapter(storage, clock.read).elapsed(), 3000);
  adapter.resume();
  adapter.resume();
  clock.wait(1000);
  for (const pair of solution) tap(adapter, ...pair);
  assert.equal(state()!.status, "won");
  clock.wait(60_000);
  assert.equal(adapter.elapsed(), 4000);
  assert.equal(state()!.elapsed, 4000);
});

test("Adapter: ein neues Spiel in der Pause startet die Uhr erst beim Fortsetzen", () => {
  const clock = fakeClock();
  const adapter = new LocalAdapter(memoryStorage(), clock.read);
  adapter.pause();
  adapter.newGame(options);
  clock.wait(5000);
  assert.equal(adapter.elapsed(), 0);
  adapter.resume();
  clock.wait(700);
  assert.equal(adapter.elapsed(), 700);
});

test("Adapter: Wiederholung gibt denselben Deal mit frischem Budget", () => {
  const adapter = new LocalAdapter(memoryStorage());
  const state = latestState(adapter);
  adapter.newGame(options);
  const first = state()!;
  adapter.dispatch({ type: "shuffle" });
  adapter.dispatch({ type: "giveUp" });
  adapter.retry();
  assert.equal(state()!.retry, true);
  assert.equal(state()!.status, "playing");
  assert.deepEqual(state()!.faces, first.faces);
  assert.deepEqual(state()!.budget, LEVELS.medium.budget);
});

/** Tippfolge, die zufällig spielt, bis kein freies Paar mehr da ist. */
function deadEndTaps(seed: number): number[] | null {
  const adapter = new LocalAdapter(null);
  const state = latestState(adapter);
  adapter.newGame({ ...options, seed });
  const random = createRandom(seed);
  const taps: number[] = [];
  while (state()!.status === "playing") {
    const pairs = freePairs(pagode, state()!);
    const pair = pairs[random.int(pairs.length)];
    taps.push(...pair);
    tap(adapter, ...pair);
  }
  return state()!.status === "stuck" ? taps : null;
}

test("Adapter: alter Spielstand wird übernommen, auch ein hängender", () => {
  const taps = deadEndTaps(options.seed)!;
  assert.ok(taps, "Seed 11 endet in einer Sackgasse");
  const storage = memoryStorage();
  const old = { layoutId: "pagode", seed: options.seed, difficulty: 0.3, generator: 1 };
  // Version 0.1 ließ nach der Sackgasse weitertippen
  storage.setItem(SAVE_KEY, JSON.stringify({ ...old, taps: [...taps, taps.at(-1), 0] }));
  const adapter = new LocalAdapter(storage);
  assert.equal(adapter.level, "medium");
  assert.equal(latestState(adapter)()!.status, "stuck");
  adapter.dispatch({ type: "undo" });
  assert.equal(new LocalAdapter(storage).level, "medium");
  assert.equal(latestState(new LocalAdapter(storage))()!.status, "playing");
});

test("Adapter: kaputte oder veraltete Spielstände werden verworfen", () => {
  const valid = {
    version: 2,
    generator: 1,
    ...options,
    difficulty: 0.3,
    budget: LEVELS.medium.budget,
    retry: false,
    elapsed: 0,
    actions: [],
  };
  const load = (raw: string) => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, raw);
    return new LocalAdapter(storage).level;
  };
  assert.equal(load(JSON.stringify(valid)), "medium");
  const broken = [
    "{",
    "null",
    ...[
      { generator: -1 },
      { version: 3 },
      { level: "nope" },
      { layoutId: "nope" },
      { budget: { hint: -1 } },
      { budget: undefined },
      { elapsed: "x" },
      { actions: null },
      { actions: [{ type: "tap", tile: 9999, at: 0 }] },
      { actions: [{ type: "nope", at: 0 }] },
      { actions: [null] },
    ].map((change) => JSON.stringify({ ...valid, ...change })),
  ];
  for (const raw of broken) assert.equal(load(raw), null, raw);
});

test("Adapter: spielt auch ohne nutzbaren Speicher und meldet Engine-Fehler", () => {
  const broken: Storage = {
    getItem: () => {
      throw new Error("denied");
    },
    setItem: () => {
      throw new Error("quota");
    },
    removeItem: () => {},
  };
  const adapter = new LocalAdapter(broken);
  const errors: string[] = [];
  adapter.onError = (code) => errors.push(code);
  const state = latestState(adapter);
  adapter.newGame(options);
  tap(adapter, ...solution[0], solution[0][0]);
  assert.equal(state()!.history.length, 1);
  assert.deepEqual(errors, ["tileRemoved"]);
});

test("Jede Sprache übersetzt Fehlercodes, Hilfen, Stufen und alle Steine", () => {
  for (const lang of LANGS) {
    const t = TRANSLATIONS[lang];
    for (const code of ENGINE_ERROR_CODES) assert.ok(t.errors[code], `${lang} ${code}`);
    for (const help of HELPS) assert.ok(t.helps[help], `${lang} ${help}`);
    for (const level of LEVEL_IDS) assert.ok(t.levels[level], `${lang} ${level}`);
    const faces = [...new Set(tileGroups().flat(2))];
    assert.equal(new Set(faces.map((f) => faceName(t, f))).size, faces.length, lang);
    assert.ok(faces.every((f) => !faceName(t, f).includes("undefined")));
  }
});

test("Einstellungen: ungültige Eingaben fallen auf den Standard zurück", () => {
  for (const raw of [null, "{", "null", '{"theme":1,"lang":"fr","level":"x"}']) {
    assert.deepEqual(parseSettings(raw), DEFAULT_SETTINGS);
  }
  assert.deepEqual(parseSettings('{"theme":"dark","lang":"en","level":"hard"}'), {
    theme: "dark",
    lang: "en",
    level: "hard",
  });
});
