/** Die Kampagne als Daten: sechs Kapitel mit je zehn Leveln. */
import { LAYOUTS } from "../engine/layouts/index.ts";
import type { Budget } from "../engine/types.ts";
import { DAILY_LEVEL, dailyDeal, isDate } from "./daily.ts";
import { LEVELS, type Level, type LevelId } from "./levels.ts";
import { TIME_ATTACK_LEVEL } from "./timeAttack.ts";

export const LEVELS_PER_CHAPTER = 10;

export interface Chapter {
  /** 1 bis 6 */
  number: number;
  layoutId: string;
  /** so viele Sterne insgesamt öffnen das Kapitel */
  requiredStars: number;
  budget: Budget;
  parPerPairMs: number;
  maxSlips: number;
}

export interface CampaignLevel extends Level {
  /** "Kapitel-Level", z. B. "2-7" */
  id: string;
  chapter: number;
  number: number;
  layoutId: string;
}

const chapter = (
  number: number,
  layoutId: string,
  requiredStars: number,
  [hint, undo, peek, shuffle]: [number, number, number, number],
  parSeconds: number,
  maxSlips: number,
): Chapter => ({
  number,
  layoutId,
  requiredStars,
  budget: { hint, undo, peek, shuffle },
  parPerPairMs: parSeconds * 1000,
  maxSlips,
});

/** Startwerte; Zeiten und Budgets werden nach dem Testen angepasst. */
export const CHAPTERS: readonly Chapter[] = [
  chapter(1, "garten", 0, [3, 5, 3, 1], 7, 8),
  chapter(2, "pagode", 15, [3, 4, 2, 1], 6.5, 7),
  chapter(3, "bruecke", 34, [2, 3, 2, 1], 6, 6),
  chapter(4, "terrassen", 57, [2, 2, 2, 1], 5.5, 5),
  chapter(5, "hof", 84, [1, 2, 1, 0], 5.5, 4),
  chapter(6, "festung", 115, [1, 1, 1, 0], 5, 3),
];

export const CAMPAIGN: readonly CampaignLevel[] = CHAPTERS.flatMap((c) =>
  Array.from({ length: LEVELS_PER_CHAPTER }, (_, i) => ({
    id: `${c.number}-${i + 1}`,
    chapter: c.number,
    number: i + 1,
    layoutId: c.layoutId,
    difficulty: Math.round((10 * (c.number - 1) + 4 * i)) / 100,
    budget: c.budget,
    parPerPairMs: c.parPerPairMs,
    maxSlips: c.maxSlips,
  })),
);

export function campaignLevel(id: string): CampaignLevel | undefined {
  return CAMPAIGN.find((level) => level.id === id);
}

/**
 * Ein Level der Kampagne oder eine der drei Stufen auf einem wählbaren Brett:
 * als freies Spiel oder als Zen (ohne Uhr und Wertung, Zurück unbegrenzt), das
 * Tagesbrett eines Datums oder der Zeitangriff auf einem wählbaren Brett.
 */
export type GameMode =
  | { type: "free" | "zen"; level: LevelId; layoutId: string }
  | { type: "campaign"; id: string }
  | { type: "daily"; date: string }
  | { type: "timeAttack"; layoutId: string };

/** Brett des freien Spiels, solange kein anderes gewählt ist */
export const FREE_LAYOUT = "pagode";

/** Regeln und Brett zu einem Modus; `undefined`, wenn es ihn nicht gibt. */
export function rulesFor(mode: GameMode): (Level & { layoutId: string }) | undefined {
  if (mode.type === "campaign") return campaignLevel(mode.id);
  if (mode.type === "daily") {
    if (!isDate(mode.date)) return undefined;
    return { ...LEVELS[DAILY_LEVEL], layoutId: dailyDeal(mode.date).layoutId };
  }
  const level = LEVELS[mode.type === "timeAttack" ? TIME_ATTACK_LEVEL : mode.level];
  if (!level || !LAYOUTS.some((layout) => layout.id === mode.layoutId)) return undefined;
  return { ...level, layoutId: mode.layoutId };
}
