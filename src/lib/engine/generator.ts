/**
 * Lösbare Deals: Zuerst wird die leere Form paarweise abgeräumt (nur freie
 * Positionen), danach bekommt jedes dieser Paare ein passendes Steinpaar.
 * Die Abräumreihenfolge ist damit immer ein gültiger Lösungsweg.
 *
 * Schwierigkeit = Anteil der „Fallen“: Von vier passenden Steinen liegen dann
 * zwei unter den beiden anderen, sodass die Wahl des Paares zählt.
 */
import { createRandom } from "./rng.ts";
import { freeTiles, neighbors } from "./rules.ts";
import { tileGroups } from "./tiles.ts";
import { EngineError, type Face, type Layout } from "./types.ts";

/** Wird erhöht, sobald derselbe Seed einen anderen Deal ergibt. */
export const GENERATOR_VERSION = 1;

const MAX_ATTEMPTS = 1000;

export interface Deal {
  faces: Face[];
  /** Positionspaare in einer Reihenfolge, die das Brett vollständig räumt */
  solution: [number, number][];
}

type Random = ReturnType<typeof createRandom>;

function removalOrder(layout: Layout, random: Random): [number, number][] | null {
  const removed = layout.positions.map(() => false);
  const steps: [number, number][] = [];
  for (let left = removed.length; left > 0; left -= 2) {
    const free = freeTiles(layout, removed);
    if (free.length < 2) return null;
    const [a, b] = random.shuffle(free);
    removed[a] = removed[b] = true;
    steps.push([a, b]);
  }
  return steps;
}

/** Liegt ein Stein aus Schritt `lower` direkt unter einem Stein aus Schritt `upper`? */
export function covers(layout: Layout, upper: [number, number], lower: [number, number]): boolean {
  const n = neighbors(layout);
  return lower.some((tile) => n[tile].above.some((i) => upper.includes(i)));
}

function assignFaces(
  layout: Layout,
  steps: [number, number][],
  difficulty: number,
  random: Random,
): Face[] {
  const faces: Face[] = new Array(layout.positions.length);
  const groups = random.shuffle(tileGroups()).slice(0, Math.ceil(steps.length / 2));
  const open = new Set(steps.keys());
  const place = (step: number, pair: [Face, Face]) => {
    const [a, b] = random.shuffle([...pair]);
    faces[steps[step][0]] = a;
    faces[steps[step][1]] = b;
    open.delete(step);
  };

  let trapsLeft = Math.round(difficulty * Math.floor(steps.length / 2));
  let next = 0;
  for (const upper of random.shuffle([...steps.keys()])) {
    if (trapsLeft === 0) break;
    if (!open.has(upper)) continue;
    const below = [...open].filter((i) => i !== upper && covers(layout, steps[upper], steps[i]));
    if (below.length === 0) continue;
    const [first, second] = groups[next++];
    place(upper, first);
    place(below[random.int(below.length)], second);
    trapsLeft--;
  }

  const remaining = groups.slice(next).flat();
  for (const step of random.shuffle([...open])) place(step, remaining.shift()!);
  return faces;
}

export function generateDeal(layout: Layout, seed: number, difficulty: number): Deal {
  const count = layout.positions.length;
  const maxCount = tileGroups().length * 4;
  if (count === 0 || count % 2 !== 0 || count > maxCount) {
    throw new EngineError("invalidLayout", `Layout needs an even tile count up to ${maxCount}`);
  }
  const clamped = Math.min(1, Math.max(0, difficulty));
  const random = createRandom(seed);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const solution = removalOrder(layout, random);
    if (solution) return { faces: assignFaces(layout, solution, clamped, random), solution };
  }
  throw new EngineError("noDeal", `No solvable deal found for layout ${layout.id}`);
}
