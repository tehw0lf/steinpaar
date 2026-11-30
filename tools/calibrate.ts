/**
 * Misst, wie oft eine einfache Spielstrategie ohne Hilfen gewinnt. Sie sieht nur,
 * was auch ein Mensch sieht: die Motive der freien Steine.
 *
 * Aufruf: node --experimental-strip-types tools/calibrate.ts
 */
import { pathToFileURL } from "node:url";
import { generateDeal } from "../src/lib/engine/generator.ts";
import { getLayout, LAYOUTS } from "../src/lib/engine/layouts/index.ts";
import { freeTiles } from "../src/lib/engine/rules.ts";
import { matchKey } from "../src/lib/engine/tiles.ts";
import type { Clock, Face, Layout } from "../src/lib/engine/types.ts";
import { CAMPAIGN } from "../src/lib/progression/catalog.ts";
import { LEVEL_IDS, LEVELS } from "../src/lib/progression/levels.ts";
import {
  TIME_ATTACK_CLOCK,
  TIME_ATTACK_LEVEL,
} from "../src/lib/progression/timeAttack.ts";

function bestPair(layout: Layout, faces: Face[], removed: boolean[]): [number, number] | null {
  const groups = new Map<string, number[]>();
  for (const tile of freeTiles(layout, removed)) {
    const key = matchKey(faces[tile]);
    groups.set(key, [...(groups.get(key) ?? []), tile]);
  }
  let best: [number, number] | null = null;
  let bestScore = -1;
  for (const group of groups.values()) {
    for (let a = 0; a < group.length; a++) {
      for (let b = a + 1; b < group.length; b++) {
        // Vier freie gleiche Steine kann man gefahrlos nehmen.
        let score = 1e6;
        if (group.length < 4) {
          const next = removed.slice();
          next[group[a]] = next[group[b]] = true;
          const height = layout.positions[group[a]].z + layout.positions[group[b]].z;
          score =
            freeTiles(layout, next).length * 10 + height * 15 + (group.length === 2 ? 5 : 0);
        }
        if (score > bestScore) {
          bestScore = score;
          best = [group[a], group[b]];
        }
      }
    }
  }
  return best;
}

/** angenommene Zeit eines Menschen je Paar im Zeitangriff */
export const PACE_MS = 5000;

/** Gewinnquote; mit `clock` muss auch die Zeit bei `PACE_MS` je Paar reichen. */
export function winRate(
  layoutId: string,
  difficulty: number,
  games: number,
  clock?: Clock,
  paceMs = PACE_MS,
): number {
  const layout = getLayout(layoutId);
  let won = 0;
  for (let seed = 1; seed <= games; seed++) {
    const { faces } = generateDeal(layout, seed, difficulty);
    const removed = faces.map(() => false);
    let left = faces.length;
    let pairs = 0;
    for (let pair = bestPair(layout, faces, removed); pair; ) {
      // Die Gutschrift kommt erst mit dem Paar, also muss die Zeit bis dahin reichen.
      const spent = paceMs * (pairs + 1);
      if (clock && clock.startMs + clock.perPairMs * pairs <= spent) break;
      removed[pair[0]] = removed[pair[1]] = true;
      left -= 2;
      pairs++;
      pair = bestPair(layout, faces, removed);
    }
    if (left === 0) won++;
  }
  return won / games;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = (name: string, layoutId: string, difficulty: number) => {
    const rate = winRate(layoutId, difficulty, 500);
    console.log(name.padEnd(8), layoutId.padEnd(10), difficulty, `${Math.round(rate * 100)} %`);
  };
  for (const level of CAMPAIGN) report(level.id, level.layoutId, level.difficulty);
  // freies Spiel und Zen: jedes Brett in jeder Stufe
  for (const { id } of LAYOUTS) {
    for (const level of LEVEL_IDS) report(level, id, LEVELS[level].difficulty);
  }
  const { difficulty } = LEVELS[TIME_ATTACK_LEVEL];
  for (const { id } of LAYOUTS) {
    const rate = winRate(id, difficulty, 500, TIME_ATTACK_CLOCK);
    console.log("time".padEnd(8), id.padEnd(10), `${PACE_MS} ms`, `${Math.round(rate * 100)} %`);
  }
}
