/**
 * Misst, wie oft eine einfache Spielstrategie ohne Hilfen gewinnt. Sie sieht nur,
 * was auch ein Mensch sieht: die Motive der freien Steine.
 *
 * Aufruf: node --experimental-strip-types tools/calibrate.ts
 */
import { pathToFileURL } from "node:url";
import { generateDeal } from "../src/lib/engine/generator.ts";
import { getLayout } from "../src/lib/engine/layouts/index.ts";
import { freeTiles } from "../src/lib/engine/rules.ts";
import { matchKey } from "../src/lib/engine/tiles.ts";
import type { Face, Layout } from "../src/lib/engine/types.ts";
import { CAMPAIGN } from "../src/lib/progression/catalog.ts";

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

export function winRate(layoutId: string, difficulty: number, games: number): number {
  const layout = getLayout(layoutId);
  let won = 0;
  for (let seed = 1; seed <= games; seed++) {
    const { faces } = generateDeal(layout, seed, difficulty);
    const removed = faces.map(() => false);
    let left = faces.length;
    for (let pair = bestPair(layout, faces, removed); pair; ) {
      removed[pair[0]] = removed[pair[1]] = true;
      left -= 2;
      pair = bestPair(layout, faces, removed);
    }
    if (left === 0) won++;
  }
  return won / games;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const level of CAMPAIGN) {
    const rate = winRate(level.layoutId, level.difficulty, 500);
    console.log(level.id.padEnd(5), level.layoutId.padEnd(10), level.difficulty, `${Math.round(rate * 100)} %`);
  }
}
