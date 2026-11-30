/**
 * Das Tagesbrett: Aus dem Datum folgen Brett und Verteilung, alle Geräte
 * bekommen am selben Tag dasselbe. Gewertet wird nur der erste Versuch eines
 * Tages. Die Geräteuhr lässt sich verstellen; das trifft nur den eigenen Stand.
 */

export interface DailyRecord {
  /** zuletzt gelöster Tag, `YYYY-MM-DD` */
  lastDate: string | null;
  /** gelöste Tage in Folge bis `lastDate` */
  streak: number;
  bestStreak: number;
  /** letzter Tag, an dem der gewertete Versuch begonnen wurde */
  attempted: string | null;
}

export const emptyDaily = (): DailyRecord => ({
  lastDate: null,
  streak: 0,
  bestStreak: 0,
  attempted: null,
});

export const DAILY_LEVEL = "medium";

/**
 * Bewusst eine eigene, feste Liste: Ein neues Brett darf nicht ändern, was an
 * einem Tag liegt. Änderungen gelten auch für den laufenden Tag.
 */
const ROTATION = [
  "pagode",
  "teich",
  "bruecke",
  "kreuz",
  "terrassen",
  "inseln",
  "hof",
  "garten",
  "festung",
] as const;

const two = (n: number) => String(n).padStart(2, "0");

/** Kalendertag in der Zeitzone des Geräts */
export const localDate = (now: Date): string =>
  `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;

/** Tage seit 1970, unabhängig von Zeitzone und Sommerzeit */
function dayNumber(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = dayNumber(value);
  return Number.isInteger(day) && new Date(day * 86_400_000).toISOString().startsWith(value);
}

export function dailyDeal(date: string): { layoutId: string; seed: number } {
  // FNV-1a streut benachbarte Tage auf weit entfernte Seeds
  let hash = 0x811c9dc5;
  for (const char of `steinpaar-daily:${date}`) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  }
  const index = ((dayNumber(date) % ROTATION.length) + ROTATION.length) % ROTATION.length;
  return { layoutId: ROTATION[index], seed: hash | 0 };
}

/** Zählt ein Versuch an diesem Tag noch? Frühere Tage zählen nicht erneut. */
export const isCountable = (record: DailyRecord, date: string): boolean =>
  record.attempted === null || date > record.attempted;

/** Verbucht einen gelösten gewerteten Versuch; mehrfach aufgerufen ändert sich nichts. */
export function solveDaily(record: DailyRecord, date: string): DailyRecord {
  const { lastDate } = record;
  if (lastDate !== null && date <= lastDate) return record;
  const follows = lastDate !== null && dayNumber(date) - dayNumber(lastDate) === 1;
  const streak = follows ? record.streak + 1 : 1;
  return { ...record, lastDate: date, streak, bestStreak: Math.max(streak, record.bestStreak) };
}

export type DailyStatus = "open" | "running" | "solved" | "missed";

/** Stand eines Tages; `running`: Der gewertete Versuch läuft noch. */
export function dailyStatus(record: DailyRecord, today: string, running: boolean): DailyStatus {
  if (record.lastDate === today) return "solved";
  if (running) return "running";
  return isCountable(record, today) ? "open" : "missed";
}

/** Serie, wie sie heute gilt: gerissen, sobald ein Tag ungelöst vorbei oder verspielt ist. */
export function currentStreak(record: DailyRecord, today: string, running: boolean): number {
  if (record.lastDate === null) return 0;
  if (dailyStatus(record, today, running) === "missed") return 0;
  return dayNumber(today) - dayNumber(record.lastDate) <= 1 ? record.streak : 0;
}
