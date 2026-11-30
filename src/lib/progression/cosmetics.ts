/**
 * Kosmetik: Tischfarben und Farben der Steinränder. Freigeschaltet wird nur
 * durch Spielen und ohne Zufall; alles folgt aus dem Profil.
 */
import { LEVELS_PER_CHAPTER } from "./catalog.ts";
import { chapterStars, playerLevel, type Profile } from "./profile.ts";

/** Der erste Eintrag ist jeweils der Standard und immer frei. */
export const TABLE_IDS = ["felt", "wood", "slate", "plum"] as const;
export const TILE_BACK_IDS = ["sand", "jade", "cherry", "sea"] as const;
export type TableId = (typeof TABLE_IDS)[number];
export type TileBackId = (typeof TILE_BACK_IDS)[number];

export interface Look {
  table: TableId;
  tileBack: TileBackId;
}
export type Kind = keyof Look;

/** ein Spielerlevel oder alle Sterne eines Kapitels */
export type Requirement = { level: number } | { chapter: number } | null;

export interface Cosmetic<K extends Kind = Kind> {
  kind: K;
  id: Look[K];
  requires: Requirement;
}

const REQUIREMENTS: readonly Requirement[] = [null, { level: 3 }, { level: 6 }, { chapter: 2 }];

const items = <K extends Kind>(kind: K, ids: readonly Look[K][]): Cosmetic<K>[] =>
  ids.map((id, i) => ({ kind, id, requires: REQUIREMENTS[i] }));

export const COSMETICS: { [K in Kind]: readonly Cosmetic<K>[] } = {
  table: items("table", TABLE_IDS),
  tileBack: items("tileBack", TILE_BACK_IDS),
};

export const DEFAULT_LOOK: Look = { table: TABLE_IDS[0], tileBack: TILE_BACK_IDS[0] };

export function isUnlocked(profile: Profile, { requires }: Cosmetic): boolean {
  if (!requires) return true;
  if ("level" in requires) return playerLevel(profile.xp).level >= requires.level;
  return chapterStars(profile, requires.chapter) >= 3 * LEVELS_PER_CHAPTER;
}

/** Die Auswahl, wenn sie freigeschaltet ist, sonst der Standard. */
export function wearable(profile: Profile, wanted: Look): Look {
  const pick = <K extends Kind>(kind: K): Look[K] =>
    COSMETICS[kind].some((item) => item.id === wanted[kind] && isUnlocked(profile, item))
      ? wanted[kind]
      : DEFAULT_LOOK[kind];
  return { table: pick("table"), tileBack: pick("tileBack") };
}

/** z. B. "table:wood"; so steht eine Freischaltung in der Belohnung */
export const cosmeticKey = ({ kind, id }: Cosmetic) => `${kind}:${id}`;

export function newlyUnlocked(before: Profile, after: Profile): string[] {
  return [...COSMETICS.table, ...COSMETICS.tileBack]
    .filter((item) => isUnlocked(after, item) && !isUnlocked(before, item))
    .map(cosmeticKey);
}
