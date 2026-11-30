import assert from "node:assert/strict";
import { test } from "node:test";
import { LocalAdapter } from "../src/lib/adapter/local.ts";
import type { Snapshot } from "../src/lib/adapter/types.ts";
import { generateDeal } from "../src/lib/engine/generator.ts";
import { getLayout, LAYOUTS } from "../src/lib/engine/layouts/index.ts";
import { noHelps } from "../src/lib/engine/types.ts";
import { rulesFor, type GameMode } from "../src/lib/progression/catalog.ts";
import {
  currentStreak,
  dailyDeal,
  dailyStatus,
  emptyDaily,
  isCountable,
  isDate,
  localDate,
  solveDaily,
  type DailyRecord,
} from "../src/lib/progression/daily.ts";
import { isModeOpen } from "../src/lib/progression/modes.ts";
import { emptyProfile, type Profile } from "../src/lib/progression/profile.ts";
import { emptySave, SCHEMA } from "../src/lib/storage/schema.ts";
import { SAVE_KEY, type Storage } from "../src/lib/storage/store.ts";
import { createExport, readExport } from "../src/lib/storage/transfer.ts";

const record = (lastDate: string, streak: number, attempted = lastDate): DailyRecord => ({
  lastDate,
  streak,
  bestStreak: Math.max(streak, 4),
  attempted,
});

test("der Tag wechselt um Mitternacht der Gerätezeit", () => {
  assert.equal(localDate(new Date(2026, 11, 31, 23, 59, 59)), "2026-12-31");
  assert.equal(localDate(new Date(2027, 0, 1, 0, 0, 0)), "2027-01-01");
});

test("nur echte Kalendertage gelten als Datum", () => {
  for (const date of ["2026-02-28", "2028-02-29", "2026-12-31"]) assert.ok(isDate(date), date);
  for (const date of ["2026-02-29", "2026-13-01", "2026-1-1", "gestern", 5, null]) {
    assert.ok(!isDate(date), String(date));
  }
});

test("gleicher Tag, gleiches Brett; andere Tage andere Verteilungen", () => {
  assert.deepEqual(dailyDeal("2026-12-24"), dailyDeal("2026-12-24"));
  const seeds = new Set<number>();
  const boards = new Set<string>();
  for (let day = 1; day <= 31; day++) {
    const { seed, layoutId } = dailyDeal(`2026-12-${String(day).padStart(2, "0")}`);
    assert.ok(LAYOUTS.some((layout) => layout.id === layoutId), layoutId);
    seeds.add(seed);
    boards.add(layoutId);
  }
  assert.equal(seeds.size, 31);
  assert.equal(boards.size, 9);
});

/** Ändert sich das, sehen alte und neue Versionen am selben Tag verschiedene Bretter. */
test("das Brett eines festen Tages bleibt unverändert", () => {
  assert.deepEqual(dailyDeal("2026-12-24"), { layoutId: "kreuz", seed: -821892205 });
});

test("jeder Tag eines Jahres hat eine lösbare Verteilung", () => {
  for (let day = 0; day < 366; day++) {
    const date = localDate(new Date(2027, 0, 1 + day, 12));
    const { layoutId, seed } = dailyDeal(date);
    const { difficulty } = rulesFor({ type: "daily", date })!;
    assert.ok(generateDeal(getLayout(layoutId), seed, difficulty).solution.length > 0, date);
  }
});

test("Serie: wächst an Folgetagen, auch über Monats- und Jahreswechsel", () => {
  let daily = emptyDaily();
  for (const date of ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]) {
    daily = solveDaily(daily, date);
  }
  assert.deepEqual([daily.streak, daily.bestStreak, daily.lastDate], [4, 4, "2027-01-02"]);
  assert.equal(solveDaily(record("2027-02-28", 2), "2027-03-01").streak, 3);
  // Sommerzeit ändert nichts an der Zählung
  assert.equal(solveDaily(record("2027-03-27", 2), "2027-03-28").streak, 3);
});

test("Serie: ein verpasster Tag beginnt sie neu, die beste bleibt", () => {
  const next = solveDaily(record("2027-01-01", 6), "2027-01-03");
  assert.deepEqual([next.streak, next.bestStreak], [1, 6]);
});

test("Serie: derselbe oder ein früherer Tag zählt nicht", () => {
  const daily = record("2027-01-05", 3);
  assert.equal(solveDaily(daily, "2027-01-05"), daily);
  assert.equal(solveDaily(daily, "2027-01-04"), daily);
  assert.ok(!isCountable(daily, "2027-01-05"));
  assert.ok(!isCountable(daily, "2027-01-04"));
  assert.ok(isCountable(daily, "2027-01-06"));
});

test("Stand und Serie von heute", () => {
  const yesterday = record("2027-01-04", 3);
  assert.equal(dailyStatus(yesterday, "2027-01-05", false), "open");
  assert.equal(currentStreak(yesterday, "2027-01-05", false), 3);
  assert.equal(currentStreak(yesterday, "2027-01-06", false), 0);
  const started = { ...yesterday, attempted: "2027-01-05" };
  assert.equal(dailyStatus(started, "2027-01-05", true), "running");
  assert.equal(currentStreak(started, "2027-01-05", true), 3);
  assert.equal(dailyStatus(started, "2027-01-05", false), "missed");
  assert.equal(currentStreak(started, "2027-01-05", false), 0);
  assert.equal(dailyStatus(record("2027-01-05", 4), "2027-01-05", false), "solved");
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

function latest(adapter: LocalAdapter): () => Snapshot {
  let snapshot!: Snapshot;
  adapter.subscribe((s) => (snapshot = s));
  return () => snapshot;
}

/** Kapitel 2 ist offen (15 Sterne in Kapitel 1). */
const opened: Profile = {
  ...emptyProfile(),
  levels: Object.fromEntries(
    [1, 2, 3, 4, 5].map((n) => [`1-${n}`, { stars: 3 as const, clears: 1, bestScore: 0 }]),
  ),
};

function setup(profile: Profile = opened) {
  const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify({ ...emptySave(), profile }) });
  const adapter = new LocalAdapter(storage);
  return { storage, adapter, state: latest(adapter) };
}

const today: GameMode = { type: "daily", date: "2027-01-05" };

function solve(adapter: LocalAdapter, date: string, from = 0) {
  const { layoutId, seed } = dailyDeal(date);
  const { difficulty } = rulesFor({ type: "daily", date })!;
  const { solution } = generateDeal(getLayout(layoutId), seed, difficulty);
  for (const pair of solution.slice(from)) {
    for (const tile of pair) adapter.dispatch({ type: "tap", tile });
  }
}

test("Adapter: das Tagesbrett erst ab Kapitel 2, mit der Verteilung des Datums", () => {
  assert.ok(!isModeOpen(emptyProfile(), today));
  const locked = setup(emptyProfile());
  locked.adapter.newGame(today, 1);
  assert.equal(locked.state().game, null);

  const { adapter, state } = setup();
  adapter.newGame(today, 999);
  assert.equal(state().game!.seed, dailyDeal("2027-01-05").seed);
  assert.deepEqual(state().game!.reserve, noHelps());
});

test("Adapter: der Versuch zählt ab dem ersten Zug", () => {
  const { adapter, state } = setup();
  adapter.newGame(today, 0);
  assert.equal(state().profile.daily.attempted, null);
  assert.equal(state().ranked, false);
  // Ohne Zug verworfen: Der Versuch ist noch frei.
  adapter.newGame(today, 0);
  adapter.dispatch({ type: "tap", tile: 0 });
  assert.equal(state().profile.daily.attempted, "2027-01-05");
  assert.equal(state().ranked, true);
});

test("Adapter: Sieg im gewerteten Versuch zählt einmal, ohne XP, auch nach dem Neustart", () => {
  const { storage, adapter, state } = setup({ ...opened, daily: record("2027-01-04", 2) });
  adapter.newGame(today, 0);
  solve(adapter, "2027-01-05");
  assert.equal(state().game!.status, "won");
  assert.equal(state().profile.daily.streak, 3);
  assert.equal(state().reward, null);
  assert.equal(state().profile.xp, 0);
  const again = latest(new LocalAdapter(storage))();
  assert.equal(again.profile.daily.streak, 3);
  assert.equal(again.ranked, true);
});

test("Adapter: nach Aufgeben ist jede weitere Partie des Tages Übung", () => {
  const { adapter, state } = setup({ ...opened, daily: record("2027-01-04", 2) });
  adapter.newGame(today, 0);
  adapter.dispatch({ type: "giveUp" });
  adapter.retry();
  solve(adapter, "2027-01-05");
  assert.equal(state().game!.status, "won");
  assert.equal(state().ranked, false);
  assert.equal(state().profile.daily.lastDate, "2027-01-04");
});

test("Adapter: nach Mitternacht beendet, zählt der Versuch für seinen Tag", () => {
  const { storage, adapter } = setup();
  adapter.newGame(today, 0);
  adapter.dispatch({ type: "tap", tile: 0 });
  adapter.dispatch({ type: "tap", tile: 0 });
  const later = new LocalAdapter(storage);
  solve(later, "2027-01-05");
  assert.equal(latest(later)().profile.daily.lastDate, "2027-01-05");
});

test("Schema 2: Fortschritt bekommt eine leere Serie, auch aus einer Sicherungsdatei", () => {
  const profile: Record<string, unknown> = { ...emptyProfile(), xp: 55 };
  delete profile.daily;
  const storage = memoryStorage({
    [SAVE_KEY]: JSON.stringify({ schema: 2, profile, game: null, backup: null }),
  });
  const adapter = new LocalAdapter(storage);
  assert.equal(latest(adapter)().notice, null);
  assert.deepEqual(latest(adapter)().profile.daily, emptyDaily());
  assert.equal(latest(adapter)().profile.xp, 55);

  // erzeugt mit Version 0.1.10
  const file =
    '{"kind":"steinpaar-progress","schema":2,"exportedAt":1795900000000,"profile":{"xp":150,"nextBonus":0,"levels":{"1-1":{"stars":3,"clears":1,"bestScore":4200}},"inventory":{"hint":1,"undo":0,"peek":0,"shuffle":0}},"checksum":"b4df8cb0"}';
  const result = readExport(file);
  assert.ok(result.ok);
  assert.deepEqual(result.profile.daily, emptyDaily());
  assert.equal(result.profile.xp, 150);
});

test("Sicherung: die Serie kommt mit, Unsinniges wird abgelehnt", () => {
  const daily = record("2027-01-04", 2);
  const good = readExport(createExport({ ...opened, daily }, 5));
  assert.ok(good.ok);
  assert.deepEqual(good.profile.daily, daily);
  for (const change of [
    { lastDate: "2027-02-30" },
    { attempted: 5 },
    { streak: -1 },
    { streak: 9, bestStreak: 1 },
  ]) {
    const bad = { ...opened, daily: { ...daily, ...change } } as Profile;
    assert.equal(readExport(createExport(bad, 5)).ok, false, JSON.stringify(change));
  }
  assert.equal(SCHEMA, 3);
});
