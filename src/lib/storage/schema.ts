/**
 * Das gespeicherte Dokument. Alles, was von außen kommt (Speicher, später eine
 * importierte Datei), wird hier streng geprüft.
 */
import { LAYOUTS } from "../engine/layouts/index.ts";
import { HELPS, type Action, type Budget } from "../engine/types.ts";
import { CAMPAIGN, FREE_LAYOUT, type GameMode } from "../progression/catalog.ts";
import { emptyDaily, isDate, type DailyRecord } from "../progression/daily.ts";
import { LEVEL_IDS } from "../progression/levels.ts";
import { BONUS_HELPS, MAX_BONUS, emptyProfile, type Profile, type Reward } from "../progression/profile.ts";

/**
 * 1: bis 0.1.8
 * 2: bis 0.1.10; freies Spiel mit wählbarem Brett, Zen
 * 3: Tagesbrett mit Serie
 */
export const SCHEMA = 3;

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
  /** der gewertete Versuch eines Tagesbretts */
  ranked?: boolean;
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
 * Hebt ein älteres Dokument auf den aktuellen Stand; anderes bleibt, wie es ist.
 * Gilt für den Speicher und für Sicherungsdateien (ohne laufende Partie).
 */
export function upgrade(value: unknown): unknown {
  if (!isRecord(value) || (value.schema !== 1 && value.schema !== 2)) return value;
  let { game, profile } = value;
  // Bei Schema 1 lief das freie Spiel immer auf demselben Brett.
  if (value.schema === 1 && isRecord(game) && isRecord(game.mode) && game.mode.type === "free") {
    game = { ...game, mode: { ...game.mode, layoutId: FREE_LAYOUT } };
  }
  if (isRecord(profile)) profile = { ...profile, daily: emptyDaily() };
  return { ...value, schema: SCHEMA, game, profile };
}

export const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

export const isBudget = (value: unknown): value is Budget =>
  isRecord(value) && HELPS.every((help) => isCount(value[help]));

export const isBackup = (value: unknown): value is Backup =>
  isRecord(value) && isCount(value.at) && isCount(value.xp);

function readDaily(value: unknown): DailyRecord | null {
  if (!isRecord(value)) return null;
  const { lastDate, streak, bestStreak, attempted } = value;
  if (lastDate !== null && !isDate(lastDate)) return null;
  if (attempted !== null && !isDate(attempted)) return null;
  if (!isCount(streak) || !isCount(bestStreak) || streak > bestStreak) return null;
  return { lastDate, streak, bestStreak, attempted };
}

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
  const daily = readDaily(value.daily);
  if (!daily) return null;
  const { hint, undo, peek } = inventory;
  return { xp, nextBonus, levels, inventory: { hint, undo, peek, shuffle: 0 }, daily };
}

function isMode(value: unknown): value is GameMode {
  if (!isRecord(value)) return false;
  if (value.type === "daily") return isDate(value.date);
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
    (value.ranked === undefined || typeof value.ranked === "boolean") &&
    isCount(value.elapsed) &&
    Array.isArray(value.actions) &&
    value.actions.every(isRecord) &&
    (value.reward === null || isReward(value.reward))
  );
}
