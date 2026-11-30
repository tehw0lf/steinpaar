/**
 * Zeitangriff: ein Countdown mit Zeitgutschrift je Paar. Gewertet wird die
 * Restzeit; je Brett bleibt der beste Wert, XP gibt es keine.
 */
import type { Clock } from "../engine/types.ts";

export const TIME_ATTACK_CLOCK: Clock = { startMs: 90_000, perPairMs: 4000, slipMs: 3000 };
export const TIME_ATTACK_LEVEL = "medium";

/** Restzeit in Millisekunden je Brett */
export type BestTimes = Record<string, number>;

/** `bests` mit der neuen Restzeit; dasselbe Objekt, wenn sie nicht besser ist. */
export function bestTime(bests: BestTimes, layoutId: string, left: number): BestTimes {
  return left > (bests[layoutId] ?? 0) ? { ...bests, [layoutId]: left } : bests;
}
