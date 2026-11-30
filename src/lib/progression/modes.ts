/** Welche Bretter und Modi das Profil freigeschaltet hat. */
import { LAYOUTS } from "../engine/layouts/index.ts";
import { campaignLevel, CHAPTERS, FREE_LAYOUT, type GameMode } from "./catalog.ts";
import { isDate } from "./daily.ts";
import { isChapterOpen, isLevelOpen, type Profile } from "./profile.ts";

/** Dieses Kapitel muss für das Tagesbrett offen sein. */
export const DAILY_CHAPTER = 2;
/** Dieses Kapitel muss für den Zeitangriff offen sein. */
export const TIME_ATTACK_CHAPTER = 3;

/** Kampagnenbretter erst mit ihrem Kapitel; das Startbrett des freien Spiels immer. */
export function isLayoutOpen(profile: Profile, layoutId: string): boolean {
  if (!LAYOUTS.some((layout) => layout.id === layoutId)) return false;
  const chapter = CHAPTERS.find((c) => c.layoutId === layoutId);
  return !chapter || layoutId === FREE_LAYOUT || isChapterOpen(profile, chapter.number);
}

export function isModeOpen(profile: Profile, mode: GameMode): boolean {
  if (mode.type === "daily") return isDate(mode.date) && isChapterOpen(profile, DAILY_CHAPTER);
  if (mode.type === "timeAttack" && !isChapterOpen(profile, TIME_ATTACK_CHAPTER)) return false;
  if (mode.type !== "campaign") return isLayoutOpen(profile, mode.layoutId);
  const level = campaignLevel(mode.id);
  return level !== undefined && isLevelOpen(profile, level);
}
