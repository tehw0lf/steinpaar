/** Die drei Stufen. Die Levelkarte wird später auf dieser Tabelle aufbauen. */
import type { Budget } from "../engine/types.ts";

export const LEVEL_IDS = ["easy", "medium", "hard"] as const;
export type LevelId = (typeof LEVEL_IDS)[number];

export interface Level {
  difficulty: number;
  budget: Budget;
  /** Zeitvorgabe je Paar; Schätzwerte, nach dem Testen anpassen */
  parPerPairMs: number;
  /** so viele Fehlgriffe sind für den dritten Stern erlaubt */
  maxSlips: number;
}

export const LEVELS: Record<LevelId, Level> = {
  easy: {
    difficulty: 0,
    budget: { hint: 3, undo: 5, peek: 3, shuffle: 1 },
    parPerPairMs: 7000,
    maxSlips: 8,
  },
  medium: {
    difficulty: 0.3,
    budget: { hint: 2, undo: 3, peek: 2, shuffle: 1 },
    parPerPairMs: 6000,
    maxSlips: 5,
  },
  hard: {
    difficulty: 0.75,
    budget: { hint: 1, undo: 1, peek: 1, shuffle: 0 },
    parPerPairMs: 5000,
    maxSlips: 3,
  },
};

export function parTimeMs(level: Level, tiles: number): number {
  return level.parPerPairMs * (tiles / 2);
}
