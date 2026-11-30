/** Fortschritt: Freischaltungen, Erfahrung und Boni. Rein und ohne Zufall. */
import { noHelps, type Budget, type Help } from "../engine/types.ts";
import { CHAPTERS, type CampaignLevel } from "./catalog.ts";
import { emptyDaily, type DailyRecord } from "./daily.ts";
import type { BestTimes } from "./timeAttack.ts";

/** Reihenfolge, in der Boni vergeben werden; Mischen gibt es nie. */
export const BONUS_HELPS = ["hint", "undo", "peek"] as const satisfies readonly Help[];
export const MAX_BONUS = 3;
/** XP-Anteil für schon erreichte Sterne beim 1., 2. und jedem weiteren Wiederholen */
const REPEAT_FACTORS = [0.5, 0.25, 0.1] as const;

export type Stars = 1 | 2 | 3;

export interface LevelRecord {
  stars: Stars;
  clears: number;
  bestScore: number;
}

export interface Profile {
  xp: number;
  /** nur gewonnene Level, Schlüssel ist die Level-ID */
  levels: Record<string, LevelRecord>;
  inventory: Budget;
  /** Index in `BONUS_HELPS` für den nächsten Bonus */
  nextBonus: number;
  /** Serie des Tagesbretts; bringt weder XP noch Boni */
  daily: DailyRecord;
  /** beste Restzeiten im Zeitangriff */
  timeAttack: BestTimes;
}

export interface Reward {
  xp: number;
  /** neues Spielerlevel, falls es gestiegen ist */
  levelUp: number | null;
  bonuses: Help[];
  /** neu freigeschaltete Kosmetik, z. B. "table:wood" */
  unlocked?: string[];
}

export function emptyProfile(): Profile {
  return { xp: 0, levels: {}, inventory: noHelps(), nextBonus: 0, daily: emptyDaily(), timeAttack: {} };
}

export function totalStars(profile: Profile): number {
  return Object.values(profile.levels).reduce((sum, record) => sum + record.stars, 0);
}

export function chapterStars(profile: Profile, chapter: number): number {
  return Object.entries(profile.levels)
    .filter(([id]) => id.startsWith(`${chapter}-`))
    .reduce((sum, [, record]) => sum + record.stars, 0);
}

export function isChapterOpen(profile: Profile, chapter: number): boolean {
  const rules = CHAPTERS[chapter - 1];
  return rules !== undefined && totalStars(profile) >= rules.requiredStars;
}

export function isLevelOpen(profile: Profile, level: CampaignLevel): boolean {
  if (!isChapterOpen(profile, level.chapter)) return false;
  return level.number === 1 || `${level.chapter}-${level.number - 1}` in profile.levels;
}

/** Von Level `n` zu `n + 1` braucht es `200 + 100·(n−1)` XP. */
export function playerLevel(xp: number): { level: number; into: number; needed: number } {
  let level = 1;
  let into = xp;
  let needed = 200;
  while (into >= needed) {
    into -= needed;
    level++;
    needed += 100;
  }
  return { level, into, needed };
}

export function experience(level: CampaignLevel, stars: Stars, record?: LevelRecord): number {
  const base = 40 + 10 * level.chapter;
  if (!record) return base * stars;
  const fresh = Math.max(0, stars - record.stars);
  const repeated = Math.min(stars, record.stars);
  const factor = REPEAT_FACTORS[Math.min(record.clears, REPEAT_FACTORS.length) - 1];
  return Math.round(base * fresh + base * repeated * factor);
}

/** Vergibt reihum Boni; volle Sorten werden übersprungen. */
function grant(profile: Profile, count: number): { profile: Profile; bonuses: Help[] } {
  const inventory = { ...profile.inventory };
  const bonuses: Help[] = [];
  let next = profile.nextBonus;
  for (let given = 0; given < count; given++) {
    const offset = BONUS_HELPS.findIndex(
      (_, i) => inventory[BONUS_HELPS[(next + i) % BONUS_HELPS.length]] < MAX_BONUS,
    );
    if (offset < 0) break;
    const index = (next + offset) % BONUS_HELPS.length;
    inventory[BONUS_HELPS[index]]++;
    bonuses.push(BONUS_HELPS[index]);
    next = (index + 1) % BONUS_HELPS.length;
  }
  return { profile: { ...profile, inventory, nextBonus: next }, bonuses };
}

/** Verbucht einen Sieg. Der Aufrufer stellt sicher, dass das nur einmal geschieht. */
export function applyWin(
  profile: Profile,
  level: CampaignLevel,
  stars: Stars,
  score: number,
): { profile: Profile; reward: Reward } {
  const record = profile.levels[level.id];
  const xp = experience(level, stars, record);
  const before = playerLevel(profile.xp).level;
  const after = playerLevel(profile.xp + xp).level;
  const firstPerfect = stars === 3 && (record?.stars ?? 0) < 3;
  const won: Profile = {
    ...profile,
    xp: profile.xp + xp,
    levels: {
      ...profile.levels,
      [level.id]: {
        stars: Math.max(stars, record?.stars ?? 0) as Stars,
        clears: (record?.clears ?? 0) + 1,
        bestScore: Math.max(score, record?.bestScore ?? 0),
      },
    },
  };
  const granted = grant(won, after - before + (firstPerfect ? 1 : 0));
  return {
    profile: granted.profile,
    reward: { xp, levelUp: after > before ? after : null, bonuses: granted.bonuses },
  };
}
