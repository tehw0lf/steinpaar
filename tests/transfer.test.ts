import { test } from "node:test";
import assert from "node:assert/strict";

import { LocalAdapter } from "../src/lib/adapter/local.ts";
import type { Snapshot } from "../src/lib/adapter/types.ts";
import { generateDeal } from "../src/lib/engine/generator.ts";
import { getLayout } from "../src/lib/engine/layouts/index.ts";
import { noHelps } from "../src/lib/engine/types.ts";
import { LANGS, TRANSLATIONS } from "../src/lib/i18n.ts";
import { campaignLevel } from "../src/lib/progression/catalog.ts";
import { emptyProfile, type Profile } from "../src/lib/progression/profile.ts";
import { SAVE_KEY, type Storage } from "../src/lib/storage/store.ts";
import {
  createExport,
  exportFileName,
  IMPORT_ERRORS,
  isBackupDue,
  MAX_FILE_BYTES,
  readExport,
} from "../src/lib/storage/transfer.ts";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2027, 2, 5, 12).getTime();

const profile: Profile = {
  xp: 420,
  nextBonus: 2,
  levels: { "1-1": { stars: 3, clears: 2, bestScore: 9000 } },
  inventory: { ...noHelps(), hint: 1, peek: 3 },
  daily: { lastDate: "2027-03-04", streak: 2, bestStreak: 5, attempted: "2027-03-05" },
  timeAttack: { pagode: 42_000 },
};

function memoryStorage(): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const failure = (text: string) => {
  const result = readExport(text);
  return result.ok ? "ok" : result.error;
};

test("Sicherung: Export und Import ergeben denselben Fortschritt", () => {
  const text = createExport(profile, NOW);
  assert.deepEqual(readExport(text), { ok: true, profile, exportedAt: NOW });
  // neu formatiert, etwa durch einen Editor, bleibt sie gültig
  assert.equal(failure(JSON.stringify(JSON.parse(text), null, 2)), "ok");
  assert.equal(exportFileName(NOW), "steinpaar-2027-03-05.json");
});

test("Import: fremde, zu große, neuere und veränderte Dateien werden abgelehnt", () => {
  const file = JSON.parse(createExport(profile, NOW));
  const altered = (change: object) => failure(JSON.stringify({ ...file, ...change }));
  assert.equal(failure(""), "notSave");
  assert.equal(failure("null"), "notSave");
  assert.equal(failure("[1]"), "notSave");
  assert.equal(failure(JSON.stringify({ schema: 1, profile })), "notSave");
  assert.equal(altered({ kind: "anderes" }), "notSave");
  assert.equal(failure(" ".repeat(MAX_FILE_BYTES + 1)), "tooLarge");
  assert.equal(altered({ schema: 5 }), "newer");
  assert.equal(altered({ profile: { ...profile, xp: 999_999 } }), "damaged");
  assert.equal(altered({ exportedAt: NOW + 1 }), "damaged");
  assert.equal(altered({ checksum: "00000000" }), "damaged");
  assert.equal(altered({ checksum: undefined }), "damaged");
});

test("Import: auch mit passender Prüfsumme gelten nur gültige Felder", () => {
  const invalid = { ...profile, inventory: { ...noHelps(), hint: 99 } };
  assert.equal(failure(createExport(invalid, NOW)), "damaged");
  const extra = { ...profile, admin: true } as Profile;
  const result = readExport(createExport(extra, NOW));
  assert.ok(result.ok);
  assert.ok(!("admin" in result.profile));
});

test("Erinnerung: erst nach zwei Wochen und nur bei neuem Fortschritt", () => {
  const saved = { at: NOW, xp: 400 };
  assert.ok(!isBackupDue(profile, null, NOW));
  assert.ok(!isBackupDue(profile, saved, NOW + 14 * DAY));
  assert.ok(isBackupDue(profile, saved, NOW + 14 * DAY + 1));
  assert.ok(!isBackupDue(profile, { at: NOW, xp: 420 }, NOW + 99 * DAY));
});

function latest(adapter: LocalAdapter): () => Snapshot {
  let snapshot!: Snapshot;
  adapter.subscribe((s) => (snapshot = s));
  return () => snapshot;
}

test("Adapter: der erste Sieg beginnt die Frist, ein Export setzt sie zurück", () => {
  let today = NOW;
  const storage = memoryStorage();
  const adapter = new LocalAdapter(storage, () => 0, () => today);
  const state = latest(adapter);
  assert.equal(state().backup, null);
  adapter.newGame({ type: "campaign", id: "1-1" }, 5);
  const level = campaignLevel("1-1")!;
  for (const pair of generateDeal(getLayout(level.layoutId), 5, level.difficulty).solution) {
    for (const tile of pair) adapter.dispatch({ type: "tap", tile });
  }
  assert.deepEqual(state().backup, { at: NOW, xp: 0 });

  today += 20 * DAY;
  const { text, backup } = adapter.exportProgress();
  assert.deepEqual(backup, { at: today, xp: 150 });
  assert.deepEqual(state().backup, { at: NOW, xp: 0 }, "erzeugen allein sichert noch nichts");
  assert.ok(state().game!.events.some((event) => event.type === "won"));
  adapter.markBackedUp(backup);
  assert.deepEqual(state().backup, backup);
  assert.deepEqual(state().game!.events, [], "der Sieg wird nicht erneut gemeldet");
  assert.equal(readExport(text).ok, true);
  assert.deepEqual(latest(new LocalAdapter(storage))().backup, state().backup);
});

test("Adapter: Import ersetzt den Fortschritt und verwirft die Partie", () => {
  const storage = memoryStorage();
  const adapter = new LocalAdapter(storage, () => 0, () => NOW);
  const state = latest(adapter);
  adapter.newGame({ type: "campaign", id: "1-1" }, 1);
  assert.equal(adapter.importProgress(profile), true);
  assert.equal(state().game, null);
  assert.equal(state().mode, null);
  assert.deepEqual(state().profile, profile);
  assert.deepEqual(state().backup, { at: NOW, xp: 420 });
  assert.equal(adapter.elapsed(), 0);
  adapter.pause();
  adapter.resume();
  const reloaded = latest(new LocalAdapter(storage))();
  assert.deepEqual(reloaded.profile, profile);
  assert.equal(reloaded.game, null);
});

test("Adapter: Import rettet aus einem unlesbaren Stand, überschreibt aber keinen neueren", () => {
  const broken = memoryStorage();
  broken.setItem(SAVE_KEY, "{");
  const recovering = new LocalAdapter(broken);
  assert.equal(recovering.importProgress(profile), true);
  assert.equal(latest(recovering)().notice, null);

  const newer = memoryStorage();
  newer.setItem(SAVE_KEY, JSON.stringify({ schema: 9 }));
  const refused = new LocalAdapter(newer);
  assert.equal(refused.importProgress(profile), false);
  assert.equal(newer.data.get(SAVE_KEY), JSON.stringify({ schema: 9 }));
  assert.deepEqual(latest(refused)().profile, emptyProfile());
});

test("ein unbrauchbares Sicherungsdatum kostet keinen Fortschritt", () => {
  const storage = memoryStorage();
  storage.setItem(
    SAVE_KEY,
    JSON.stringify({ schema: 4, profile, game: null, backup: { at: "gestern" } }),
  );
  const snapshot = latest(new LocalAdapter(storage))();
  assert.equal(snapshot.notice, null);
  assert.equal(snapshot.backup, null);
  assert.deepEqual(snapshot.profile, profile);
});

test("jede Sprache erklärt jeden Importfehler", () => {
  for (const lang of LANGS) {
    for (const error of IMPORT_ERRORS) assert.ok(TRANSLATIONS[lang].importErrors[error]);
  }
});
