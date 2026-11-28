import { test } from "node:test";
import assert from "node:assert/strict";

import { LocalAdapter, SAVE_KEY, type Storage } from "../src/lib/adapter/local.ts";
import { generateDeal } from "../src/lib/engine/generator.ts";
import { getLayout } from "../src/lib/engine/layouts/index.ts";
import { ENGINE_ERROR_CODES, type GameState } from "../src/lib/engine/types.ts";
import { faceName, LANGS, TRANSLATIONS } from "../src/lib/i18n.ts";
import { DEFAULT_SETTINGS, parseSettings } from "../src/lib/settings.ts";
import { tileGroups } from "../src/lib/engine/tiles.ts";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const options = { layoutId: "pagode", seed: 11, difficulty: 0.3 };
const solution = generateDeal(getLayout("pagode"), 11, 0.3).solution;

function latestState(adapter: LocalAdapter): () => GameState | null {
  let latest: GameState | null = null;
  adapter.subscribe((s) => (latest = s));
  return () => latest;
}

test("Adapter: eine laufende Partie übersteht den Neustart", () => {
  const storage = memoryStorage();
  const first = new LocalAdapter(storage);
  assert.equal(first.hasGame, false);
  const before = latestState(first);
  first.newGame(options);
  for (const tile of [...solution[0], solution[1][0]]) first.tap(tile);

  const second = new LocalAdapter(storage);
  assert.equal(second.hasGame, true);
  assert.deepEqual(latestState(second)(), { ...before()!, events: [] });
});

test("Adapter: kaputte oder veraltete Spielstände werden verworfen", () => {
  const saves = [
    "{",
    "null",
    JSON.stringify({ ...options, generator: -1, taps: [] }),
    JSON.stringify({ ...options, generator: 1, taps: [9999] }),
    JSON.stringify({ ...options, layoutId: "nope", generator: 1, taps: [] }),
  ];
  for (const raw of saves) {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, raw);
    assert.equal(new LocalAdapter(storage).hasGame, false, raw);
  }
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
  adapter.tap(solution[0][0]);
  adapter.tap(solution[0][1]);
  adapter.tap(solution[0][0]);
  assert.equal(state()!.history.length, 1);
  assert.deepEqual(errors, ["tileRemoved"]);
});

test("Jede Sprache übersetzt jeden Fehlercode und benennt jeden Stein", () => {
  for (const lang of LANGS) {
    const t = TRANSLATIONS[lang];
    for (const code of ENGINE_ERROR_CODES) assert.ok(t.errors[code], `${lang} ${code}`);
    const faces = [...new Set(tileGroups().flat(2))];
    assert.equal(new Set(faces.map((f) => faceName(t, f))).size, faces.length, lang);
    assert.ok(faces.every((f) => !faceName(t, f).includes("undefined")));
  }
});

test("Einstellungen: ungültige Eingaben fallen auf den Standard zurück", () => {
  for (const raw of [null, "{", "null", '{"theme":1,"lang":"fr"}']) {
    assert.deepEqual(parseSettings(raw), DEFAULT_SETTINGS);
  }
  assert.deepEqual(parseSettings('{"theme":"dark","lang":"en"}'), { theme: "dark", lang: "en" });
});
