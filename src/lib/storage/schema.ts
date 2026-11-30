/**
 * Das gespeicherte Dokument. Alles, was von außen kommt (Speicher, später eine
 * importierte Datei), wird hier streng geprüft.
 */
import { LAYOUTS } from "../engine/layouts/index.ts";
import { HELPS, type Action, type Budget } from "../engine/types.ts";
import { CAMPAIGN, FREE_LAYOUT, type GameMode } from "../progression/catalog.ts";
import { LEVEL_IDS } from "../progression/levels.ts";
import { BONUS_HELPS, MAX_BONUS, emptyProfile, type Profile, type Reward } from "../progression/profile.ts";

/**
 * 1: bis 0.1.8
 * 2: freies Spiel mit wählbarem Brett, Zen
 */
export const SCHEMA = 2;

export interface SavedGame {
  generator: number;
  mode: GameMode;
  layoutId: string;
  seed: number;
  /** Startwerte werden mitgespeichert: spätere Änderungen am Katalog brechen nichts */
  difficulty: number;
  budget: Budget;
  reserve: Budget;
  retry: boolean;
  elapsed: number;
  actions: Action[];
  /** gesetzt, sobald ein Sieg verbucht ist */
  reward: Reward | null;
}

/** Der zuletzt gesicherte Stand; vor der ersten Sicherung der Beginn mit 0 XP. */
export interface Backup {
  at: number;
  xp: number;
}

export interface SaveData {
  schema: typeof SCHEMA;
  profile: Profile;
  game: SavedGame | null;
  backup: Backup | null;
}

export const emptySave = (): SaveData => ({
  schema: SCHEMA,
  profile: emptyProfile(),
  game: null,
  backup: null,
});

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Hebt ein Dokument mit Schema 1 auf den aktuellen Stand; anderes bleibt, wie es
 * ist. Damals lief das freie Spiel immer auf demselben Brett. Das Profil hat sich
 * nicht geändert, deshalb gilt das auch für Sicherungsdateien.
 */
export function upgrade(value: unknown): unknown {
  if (!isRecord(value) || value.schema !== 1) return value;
  let { game } = value;
  if (isRecord(game) && isRecord(game.mode) && game.mode.type === "free") {
    game = { ...game, mode: { ...game.mode, layoutId: FREE_LAYOUT } };
  }
  return { ...value, schema: SCHEMA, game };
}

export const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

export const isBudget = (value: unknown): value is Budget =>
  isRecord(value) && HELPS.every((help) => isCount(value[help]));

export const isBackup = (value: unknown): value is Backup =>
  isRecord(value) && isCount(value.at) && isCount(value.xp);

/** Baut das Profil aus geprüften Feldern neu auf; `null`, wenn etwas nicht stimmt. */
export function readProfile(value: unknown): Profile | null {
  if (!isRecord(value) || !isRecord(value.levels) || !isBudget(value.inventory)) return null;
  const { xp, nextBonus, inventory } = value;
  if (!isCount(xp) || !isCount(nextBonus) || nextBonus >= BONUS_HELPS.length) return null;
  if (inventory.shuffle !== 0 || BONUS_HELPS.some((help) => inventory[help] > MAX_BONUS)) return null;

  const levels: Profile["levels"] = {};
  for (const [id, record] of Object.entries(value.levels)) {
    if (!CAMPAIGN.some((level) => level.id === id) || !isRecord(record)) return null;
    const { stars, clears, bestScore } = record;
    if (stars !== 1 && stars !== 2 && stars !== 3) return null;
    if (!isCount(clears) || clears < 1 || !isCount(bestScore)) return null;
    levels[id] = { stars, clears, bestScore };
  }
  const { hint, undo, peek } = inventory;
  return { xp, nextBonus, levels, inventory: { hint, undo, peek, shuffle: 0 } };
}

function isMode(value: unknown): value is GameMode {
  if (!isRecord(value)) return false;
  if (value.type === "free" || value.type === "zen") {
    return (
      LEVEL_IDS.some((id) => id === value.level) &&
      LAYOUTS.some((layout) => layout.id === value.layoutId)
    );
  }
  return value.type === "campaign" && CAMPAIGN.some((level) => level.id === value.id);
}

function isReward(value: unknown): value is Reward {
  return (
    isRecord(value) &&
    isCount(value.xp) &&
    (value.levelUp === null || isCount(value.levelUp)) &&
    Array.isArray(value.bonuses) &&
    value.bonuses.every((bonus) => BONUS_HELPS.some((help) => help === bonus)) &&
    // fehlt in älteren Ständen; Unbekanntes zeigt die Oberfläche nicht an
    (value.unlocked === undefined ||
      (Array.isArray(value.unlocked) && value.unlocked.every((key) => typeof key === "string")))
  );
}

/** Prüft die Form; ob die Aktionen zum Brett passen, zeigt erst das Nachspielen. */
export function isSavedGame(value: unknown): value is SavedGame {
  return (
    isRecord(value) &&
    isCount(value.generator) &&
    isMode(value.mode) &&
    typeof value.layoutId === "string" &&
    Number.isSafeInteger(value.seed) &&
    typeof value.difficulty === "number" &&
    isBudget(value.budget) &&
    isBudget(value.reserve) &&
    typeof value.retry === "boolean" &&
    isCount(value.elapsed) &&
    Array.isArray(value.actions) &&
    value.actions.every(isRecord) &&
    (value.reward === null || isReward(value.reward))
  );
}
