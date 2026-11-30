import { test } from "node:test";
import assert from "node:assert/strict";

import { LocalAdapter } from "../src/lib/adapter/local.ts";
import type { Snapshot } from "../src/lib/adapter/types.ts";
import { createGame } from "../src/lib/engine/engine.ts";
import { generateDeal } from "../src/lib/engine/generator.ts";
import { getLayout, LAYOUTS } from "../src/lib/engine/layouts/index.ts";
import { createRandom } from "../src/lib/engine/rng.ts";
import { freePairs } from "../src/lib/engine/status.ts";
import { tileGroups } from "../src/lib/engine/tiles.ts";
import { ENGINE_ERROR_CODES, HELPS, noHelps, type Command } from "../src/lib/engine/types.ts";
import { faceName, LANGS, TRANSLATIONS } from "../src/lib/i18n.ts";
import { CAMPAIGN, campaignLevel, CHAPTERS, type GameMode } from "../src/lib/progression/catalog.ts";
import { LEVEL_IDS, LEVELS } from "../src/lib/progression/levels.ts";
import { emptyProfile } from "../src/lib/progression/profile.ts";
import { DEFAULT_SETTINGS, parseSettings } from "../src/lib/settings.ts";
import { emptySave } from "../src/lib/storage/schema.ts";
import { BACKUP_KEY, LEGACY_KEY, SAVE_KEY, type Storage } from "../src/lib/storage/store.ts";

function memoryStorage(initial: Record<string, string> = {}): Storage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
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
const medium: GameMode = { type: "free", level: "medium", layoutId: "pagode" };
const first: GameMode = { type: "campaign", id: "1-1" };
const SEED = 11;
const solution = generateDeal(pagode, SEED, LEVELS.medium.difficulty).solution;

function latest(adapter: LocalAdapter): () => Snapshot {
  let snapshot!: Snapshot;
  adapter.subscribe((s) => (snapshot = s));
  return () => snapshot;
}

const tap = (adapter: LocalAdapter, ...tiles: number[]) =>
  tiles.forEach((tile) => adapter.dispatch({ type: "tap", tile }));

/** Räumt die laufende Partie nach dem bekannten Lösungsweg ab. */
function win(adapter: LocalAdapter, id: string, seed: number) {
  const level = campaignLevel(id)!;
  const deal = generateDeal(getLayout(level.layoutId), seed, level.difficulty);
  for (const pair of deal.solution) tap(adapter, ...pair);
}

test("Adapter: Partie samt Hilfen und Zeit übersteht den Neustart", () => {
  const storage = memoryStorage();
  const clock = fakeClock();
  const one = new LocalAdapter(storage, clock.read);
  const before = latest(one);
  assert.equal(before().game, null);
  one.newGame(medium, SEED);
  tap(one, ...solution[0]);
  clock.wait(2000);
  one.dispatch({ type: "undo" });
  one.dispatch({ type: "hint" });
  one.dispatch({ type: "shuffle" });
  const top = pagode.positions.findIndex((p) => p.z === 3);
  one.dispatch({ type: "peek", tile: top });

  const two = new LocalAdapter(storage, clock.read);
  assert.deepEqual(latest(two)().mode, medium);
  assert.deepEqual(latest(two)().game, { ...before().game!, events: [] });
  assert.equal(two.elapsed(), 2000);
});

test("Adapter: die Uhr pausiert und stoppt am Spielende", () => {
  const storage = memoryStorage();
  const clock = fakeClock();
  const adapter = new LocalAdapter(storage, clock.read);
  const state = latest(adapter);
  adapter.newGame(medium, SEED);
  clock.wait(3000);
  adapter.pause();
  clock.wait(60_000);
  assert.equal(adapter.elapsed(), 3000);
  assert.equal(new LocalAdapter(storage, clock.read).elapsed(), 3000);
  adapter.resume();
  adapter.resume();
  clock.wait(1000);
  for (const pair of solution) tap(adapter, ...pair);
  assert.equal(state().game!.status, "won");
  clock.wait(60_000);
  assert.equal(adapter.elapsed(), 4000);
  assert.equal(state().game!.elapsed, 4000);
});

test("Adapter: ein neues Spiel in der Pause startet die Uhr erst beim Fortsetzen", () => {
  const clock = fakeClock();
  const adapter = new LocalAdapter(memoryStorage(), clock.read);
  adapter.pause();
  adapter.newGame(medium, SEED);
  clock.wait(5000);
  assert.equal(adapter.elapsed(), 0);
  adapter.resume();
  clock.wait(700);
  assert.equal(adapter.elapsed(), 700);
});

test("Adapter: Wiederholung gibt denselben Deal mit frischem Budget", () => {
  const adapter = new LocalAdapter(memoryStorage());
  const state = latest(adapter);
  adapter.newGame(medium, SEED);
  const start = state().game!;
  adapter.dispatch({ type: "shuffle" });
  adapter.dispatch({ type: "giveUp" });
  adapter.retry();
  assert.equal(state().game!.retry, true);
  assert.equal(state().game!.status, "playing");
  assert.deepEqual(state().game!.faces, start.faces);
  assert.deepEqual(state().game!.budget, LEVELS.medium.budget);
});

test("Kampagne: Sieg wird einmal verbucht und öffnet das nächste Level", () => {
  const storage = memoryStorage();
  const adapter = new LocalAdapter(storage, fakeClock().read);
  const state = latest(adapter);
  adapter.newGame({ type: "campaign", id: "1-2" }, 1);
  assert.equal(state().game, null, "gesperrtes Level startet nicht");
  adapter.newGame({ type: "campaign", id: "2-1" }, 1);
  assert.equal(state().game, null, "gesperrtes Kapitel startet nicht");

  adapter.newGame(first, 5);
  assert.equal(state().game!.layoutId, "garten");
  win(adapter, "1-1", 5);
  assert.deepEqual(state().profile.levels["1-1"].stars, 3);
  assert.deepEqual(state().reward, { xp: 150, levelUp: null, bonuses: ["hint"] });
  assert.equal(state().profile.inventory.hint, 1);

  for (let reloads = 0; reloads < 3; reloads++) {
    const again = latest(new LocalAdapter(storage))();
    assert.equal(again.profile.xp, 150);
    assert.deepEqual(again.reward, state().reward);
  }
  adapter.newGame({ type: "campaign", id: "1-2" }, 1);
  assert.equal(state().game!.status, "playing");
  assert.equal(state().reward, null);
});

test("Kampagne: freies Spiel bringt weder Fortschritt noch Boni", () => {
  const profile = { ...emptyProfile(), inventory: { ...noHelps(), hint: 2 } };
  const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify({ ...emptySave(), profile }) });
  const adapter = new LocalAdapter(storage);
  const state = latest(adapter);
  adapter.newGame(medium, SEED);
  assert.deepEqual(state().game!.reserve, noHelps());
  for (const pair of solution) tap(adapter, ...pair);
  assert.deepEqual(state().profile, profile);
  assert.equal(state().reward, null);
});

test("Kampagne: ein genommener Bonus verlässt das Inventar sofort und dauerhaft", () => {
  const profile = { ...emptyProfile(), inventory: { ...noHelps(), hint: 2 } };
  const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify({ ...emptySave(), profile }) });
  const adapter = new LocalAdapter(storage);
  const state = latest(adapter);
  adapter.newGame(first, 3);
  const errors: string[] = [];
  adapter.onError = (code) => errors.push(code);
  const take: Command = { type: "bonus", help: "hint" };
  adapter.dispatch(take);
  assert.deepEqual(errors, ["noBonus"], "erst bei leerem Budget");
  for (let i = 0; i < 3; i++) {
    adapter.dispatch({ type: "hint" });
    tap(adapter, ...state().game!.hinted!);
  }
  adapter.dispatch(take);
  assert.equal(state().profile.inventory.hint, 1);
  assert.equal(state().game!.budget.hint, 1);
  assert.equal(state().game!.reserve.hint, 1);

  const reloaded = latest(new LocalAdapter(storage))();
  assert.equal(reloaded.profile.inventory.hint, 1);
  assert.deepEqual(reloaded.game, { ...state().game!, events: [] });
  // Aufgeben gibt den Bonus nicht zurück
  adapter.newGame(first, 4);
  assert.equal(state().game!.reserve.hint, 1);
});

/** Spielt zufällig, bis kein freies Paar mehr da ist. */
function deadEndTaps(seed: number): number[] {
  const adapter = new LocalAdapter(null);
  const state = latest(adapter);
  adapter.newGame(medium, seed);
  const random = createRandom(seed);
  const taps: number[] = [];
  while (state().game!.status === "playing") {
    const pairs = freePairs(pagode, state().game!);
    const pair = pairs[random.int(pairs.length)];
    taps.push(...pair);
    tap(adapter, ...pair);
  }
  assert.equal(state().game!.status, "stuck", `Seed ${seed} endet in einer Sackgasse`);
  return taps;
}

test("Migration: Spielstand von 0.1.0 wird übernommen, auch ein hängender", () => {
  const taps = deadEndTaps(SEED);
  const old = { layoutId: "pagode", seed: SEED, difficulty: 0.3, generator: 1 };
  // Version 0.1.0 ließ nach der Sackgasse weitertippen
  const storage = memoryStorage({
    [LEGACY_KEY]: JSON.stringify({ ...old, taps: [...taps, taps.at(-1), 0] }),
  });
  const adapter = new LocalAdapter(storage);
  assert.deepEqual(latest(adapter)().mode, medium);
  assert.equal(latest(adapter)().game!.status, "stuck");
  adapter.dispatch({ type: "undo" });
  assert.equal(storage.data.has(LEGACY_KEY), false);
  assert.equal(latest(new LocalAdapter(storage))().game!.status, "playing");
});

test("Migration: Spielstand von 0.1.2 wird zur freien Partie", () => {
  const old = {
    version: 2,
    generator: 1,
    level: "hard",
    layoutId: "pagode",
    seed: SEED,
    difficulty: 0.75,
    budget: LEVELS.hard.budget,
    retry: true,
    elapsed: 9000,
    actions: [{ type: "tap", tile: 0, at: 100 }],
  };
  const storage = memoryStorage({ [LEGACY_KEY]: JSON.stringify(old) });
  const adapter = new LocalAdapter(storage, fakeClock().read);
  const state = latest(adapter)();
  assert.deepEqual(state.mode, { type: "free", level: "hard", layoutId: "pagode" });
  assert.equal(state.game!.retry, true);
  assert.equal(adapter.elapsed(), 9000);
  assert.equal(state.notice, null);
});

test("Speicher: kaputte Partie wird verworfen, der Fortschritt bleibt", () => {
  const adapter = new LocalAdapter(memoryStorage());
  adapter.newGame(first, 2);
  const storage = memoryStorage();
  const valid = {
    generator: 1,
    mode: first,
    layoutId: "garten",
    seed: 2,
    difficulty: 0,
    budget: CHAPTERS[0].budget,
    reserve: noHelps(),
    retry: false,
    elapsed: 0,
    actions: [],
    reward: null,
  };
  const profile = { ...emptyProfile(), xp: 777 };
  const load = (game: unknown) => {
    storage.setItem(SAVE_KEY, JSON.stringify({ schema: 1, profile, game }));
    const snapshot = latest(new LocalAdapter(storage))();
    assert.equal(snapshot.profile.xp, 777);
    assert.equal(snapshot.notice, null);
    return snapshot.game !== null;
  };
  assert.equal(load(valid), true);
  for (const change of [
    { generator: -1 },
    { mode: { type: "campaign", id: "9-9" } },
    { mode: { type: "free", level: "nope", layoutId: "pagode" } },
    { layoutId: "nope" },
    { budget: { hint: -1 } },
    { reserve: undefined },
    { elapsed: "x" },
    { actions: null },
    { actions: [{ type: "tap", tile: 9999, at: 0 }] },
    { actions: [{ type: "nope", at: 0 }] },
    { actions: [null] },
    { reward: { xp: "x" } },
  ]) {
    assert.equal(load({ ...valid, ...change }), false, JSON.stringify(change));
  }
});

test("Speicher: Unlesbares wird aufgehoben und gemeldet", () => {
  const broken = [
    "{",
    "null",
    JSON.stringify({ schema: 1 }),
    ...[
      { xp: -1 },
      { nextBonus: 3 },
      { levels: { "9-9": { stars: 1, clears: 1, bestScore: 0 } } },
      { levels: { "1-1": { stars: 4, clears: 1, bestScore: 0 } } },
      { inventory: { ...noHelps(), hint: 4 } },
      { inventory: { ...noHelps(), shuffle: 1 } },
    ].map((change) => JSON.stringify({ ...emptySave(), profile: { ...emptyProfile(), ...change } })),
  ];
  for (const raw of broken) {
    const storage = memoryStorage({ [SAVE_KEY]: raw });
    const adapter = new LocalAdapter(storage);
    assert.equal(latest(adapter)().notice, "corrupt", raw);
    assert.equal(storage.data.get(BACKUP_KEY), raw);
    adapter.newGame(first, 1);
    assert.equal(storage.data.get(BACKUP_KEY), raw, "die Sicherung bleibt");
  }
});

test("Speicher: ohne Platz für die Sicherung wird nichts überschrieben", () => {
  const storage = memoryStorage({ [SAVE_KEY]: "{" });
  const adapter = new LocalAdapter({
    ...storage,
    setItem: (key, value) => {
      if (key === BACKUP_KEY) throw new Error("quota");
      storage.setItem(key, value);
    },
  });
  adapter.newGame(first, 1);
  assert.equal(storage.data.get(SAVE_KEY), "{");
});

test("Speicher: ein neuerer Stand wird nie überschrieben", () => {
  const raw = JSON.stringify({ schema: 5, anything: true });
  const storage = memoryStorage({ [SAVE_KEY]: raw });
  const adapter = new LocalAdapter(storage);
  assert.equal(latest(adapter)().notice, "newer");
  adapter.newGame(first, 1);
  tap(adapter, 0);
  adapter.pause();
  assert.equal(storage.data.get(SAVE_KEY), raw);
});

test("Speicher: Änderungen aus einem zweiten Tab werden übernommen", () => {
  const storage = memoryStorage();
  const one = new LocalAdapter(storage);
  const state = latest(one);
  const two = new LocalAdapter(storage);
  two.newGame(first, 5);
  win(two, "1-1", 5);
  assert.equal(state().profile.xp, 0);
  one.reload();
  assert.equal(state().profile.xp, 150);
  assert.equal(state().game!.status, "won");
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
  const state = latest(adapter);
  adapter.newGame(medium, SEED);
  tap(adapter, ...solution[0], solution[0][0]);
  assert.equal(state().game!.history.length, 1);
  assert.deepEqual(errors, ["tileRemoved"]);
});

test("Jede Sprache übersetzt Fehlercodes, Hilfen, Stufen, Kapitel und alle Steine", () => {
  for (const lang of LANGS) {
    const t = TRANSLATIONS[lang];
    for (const code of ENGINE_ERROR_CODES) assert.ok(t.errors[code], `${lang} ${code}`);
    for (const help of HELPS) assert.ok(t.helps[help], `${lang} ${help}`);
    for (const level of LEVEL_IDS) assert.ok(t.levels[level], `${lang} ${level}`);
    for (const layout of LAYOUTS) assert.ok(t.layouts[layout.id], `${lang} ${layout.id}`);
    const faces = [...new Set(tileGroups().flat(2))];
    assert.equal(new Set(faces.map((f) => faceName(t, f))).size, faces.length, lang);
    assert.ok(faces.every((f) => !faceName(t, f).includes("undefined")));
  }
});

test("jedes Level der Kampagne lässt sich starten", () => {
  assert.equal(CAMPAIGN.length, 60);
  for (const level of CAMPAIGN) {
    const options = { ...level, seed: 9 };
    assert.equal(createGame(options).status, "playing", level.id);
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
    layout: "pagode",
    festive: true,
    sound: true,
    table: "felt",
    tileBack: "sand",
  });
});
