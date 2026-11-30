/**
 * Lesen und Schreiben des einen Dokuments. Fortschritt wird nie still
 * überschrieben: Unlesbares wird aufgehoben, Neueres nicht angefasst.
 */
import { createGame, reduce } from "../engine/engine.ts";
import { GENERATOR_VERSION } from "../engine/generator.ts";
import { noHelps, type Action } from "../engine/types.ts";
import { FREE_LAYOUT } from "../progression/catalog.ts";
import { LEVELS } from "../progression/levels.ts";
import {
  emptySave,
  isBackup,
  isRecord,
  isSavedGame,
  readProfile,
  SCHEMA,
  upgrade,
  type SaveData,
  type SavedGame,
} from "./schema.ts";

export const SAVE_KEY = "steinpaar-save";
export const BACKUP_KEY = "steinpaar-save-corrupt";
/** Spielstand der Versionen bis 0.1.2: nur die laufende Partie */
export const LEGACY_KEY = "steinpaar-game";

export type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

export type Notice = "corrupt" | "newer";

export interface Loaded {
  data: SaveData;
  notice: Notice | null;
  /** `false`: Es darf nichts geschrieben werden, sonst ginge ein Stand verloren. */
  writable: boolean;
}

/** `localStorage` kann schon beim Zugriff werfen (z. B. gesperrte Websitedaten). */
export function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/** Version 0.1.x: ohne `version` nur angetippte Steine, mit `version: 2` die Aktionsliste. */
function migrateLegacy(value: unknown): SavedGame | null {
  if (!isRecord(value) || value.generator !== GENERATOR_VERSION) return null;
  const shared = { generator: GENERATOR_VERSION, reserve: noHelps(), reward: null };
  if (value.version === 2) {
    const { level, ...rest } = value;
    const game = { ...rest, ...shared, mode: { type: "free", level, layoutId: FREE_LAYOUT } };
    delete (game as Record<string, unknown>).version;
    return isSavedGame(game) ? game : null;
  }
  if ("version" in value || !Array.isArray(value.taps)) return null;
  const game: unknown = {
    ...shared,
    mode: { type: "free", level: "medium", layoutId: FREE_LAYOUT },
    layoutId: value.layoutId ?? FREE_LAYOUT,
    seed: value.seed,
    difficulty: value.difficulty,
    budget: { ...LEVELS.medium.budget },
    retry: false,
    elapsed: 0,
    actions: [],
  };
  if (!isSavedGame(game)) return null;
  try {
    let state = createGame(game);
    for (const tile of value.taps) {
      // Version 0.1.0 ließ in der Sackgasse weitertippen; ab hier zählt das Ende.
      if (state.status !== "playing") break;
      const action: Action = { type: "tap", tile, at: 0 };
      state = reduce(state, action);
      game.actions.push(action);
    }
    return game;
  } catch {
    return null;
  }
}

export function load(storage: Storage | null): Loaded {
  const fresh: Loaded = { data: emptySave(), notice: null, writable: true };
  if (!storage) return fresh;
  let raw: string | null;
  let legacy: string | null;
  try {
    raw = storage.getItem(SAVE_KEY);
    legacy = storage.getItem(LEGACY_KEY);
  } catch {
    return { ...fresh, writable: false };
  }

  if (raw === null) {
    const game = legacy === null ? null : migrateLegacy(parse(legacy));
    return { ...fresh, data: { ...fresh.data, game } };
  }

  const value = parse(raw);
  if (isRecord(value) && typeof value.schema === "number" && value.schema > SCHEMA) {
    return { ...fresh, notice: "newer", writable: false };
  }
  const current = upgrade(value);
  const profile =
    isRecord(current) && current.schema === SCHEMA ? readProfile(current.profile) : null;
  if (!isRecord(current) || !profile) {
    try {
      storage.setItem(BACKUP_KEY, raw);
    } catch {
      return { ...fresh, notice: "corrupt", writable: false };
    }
    return { ...fresh, notice: "corrupt" };
  }
  const game = isSavedGame(current.game) ? current.game : null;
  const backup = isBackup(current.backup) ? current.backup : null;
  return { ...fresh, data: { schema: SCHEMA, profile, game, backup } };
}

export function write(storage: Storage | null, data: SaveData): void {
  try {
    storage?.setItem(SAVE_KEY, JSON.stringify(data));
    // erst entfernen, wenn das neue Dokument sicher geschrieben ist
    storage?.removeItem(LEGACY_KEY);
  } catch {
    /* Speicher voll oder gesperrt: Der Stand gilt für diese Sitzung */
  }
}
