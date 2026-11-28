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
import { matchKey, tileGroups } from "./tiles.ts";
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

/** Räumt die Form ab `start` zufällig in freien Paaren; `null` bei Sackgasse. */
function removalOrder(
  layout: Layout,
  random: Random,
  start: readonly boolean[],
): [number, number][] | null {
  const removed = start.slice();
  const steps: [number, number][] = [];
  for (let left = removed.filter((r) => !r).length; left > 0; left -= 2) {
    const free = freeTiles(layout, removed);
    if (free.length < 2) return null;
    const [a, b] = random.shuffle(free);
    removed[a] = removed[b] = true;
    steps.push([a, b]);
  }
  return steps;
}

function findOrder(layout: Layout, random: Random, start: readonly boolean[]) {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const steps = removalOrder(layout, random, start);
    if (steps) return steps;
  }
  return null;
}

/** Lässt sich die verbliebene Form überhaupt noch abräumen, unabhängig von den Motiven? */
export function isClearable(layout: Layout, removed: readonly boolean[]): boolean {
  return findOrder(layout, createRandom(1), removed) !== null;
}

/** Liegt ein Stein aus Schritt `lower` direkt unter einem Stein aus Schritt `upper`? */
export function covers(layout: Layout, upper: [number, number], lower: [number, number]): boolean {
  const n = neighbors(layout);
  return lower.some((tile) => n[tile].above.some((i) => upper.includes(i)));
}

/** Passende Motive: ein oder zwei Paare, die untereinander zusammenpassen. */
type Group = [Face, Face][];

/** Verteilt die Gruppen auf die Schritte und schreibt die Motive in `faces`. */
function assignFaces(
  layout: Layout,
  faces: Face[],
  steps: [number, number][],
  groups: Group[],
  difficulty: number,
  random: Random,
): Face[] {
  const open = new Set(steps.keys());
  const place = (step: number, pair: [Face, Face]) => {
    const [a, b] = random.shuffle([...pair]);
    faces[steps[step][0]] = a;
    faces[steps[step][1]] = b;
    open.delete(step);
  };

  const doubles = groups.filter((group) => group.length === 2);
  const singles = groups.filter((group) => group.length === 1);
  let trapsLeft = Math.round(difficulty * Math.min(doubles.length, Math.floor(steps.length / 2)));
  let next = 0;
  for (const upper of random.shuffle([...steps.keys()])) {
    if (trapsLeft === 0) break;
    if (!open.has(upper)) continue;
    const below = [...open].filter((i) => i !== upper && covers(layout, steps[upper], steps[i]));
    if (below.length === 0) continue;
    const [first, second] = doubles[next++];
    place(upper, first);
    place(below[random.int(below.length)], second);
    trapsLeft--;
  }

  const remaining = [...doubles.slice(next), ...singles].flat();
  for (const step of random.shuffle([...open])) place(step, remaining.shift()!);
  return faces;
}

const clamp = (difficulty: number) => Math.min(1, Math.max(0, difficulty));

export function generateDeal(layout: Layout, seed: number, difficulty: number): Deal {
  const count = layout.positions.length;
  const maxCount = tileGroups().length * 4;
  if (count === 0 || count % 2 !== 0 || count > maxCount) {
    throw new EngineError("invalidLayout", `Layout needs an even tile count up to ${maxCount}`);
  }
  const random = createRandom(seed);
  const solution = findOrder(layout, random, new Array<boolean>(count).fill(false));
  if (!solution) throw new EngineError("noDeal", `No solvable deal found for layout ${layout.id}`);
  const groups = random.shuffle(tileGroups()).slice(0, Math.ceil(solution.length / 2));
  const faces = assignFaces(layout, new Array<Face>(count), solution, groups, clamp(difficulty), random);
  return { faces, solution };
}

/**
 * Verteilt die verbliebenen Motive lösbar neu. `null`, wenn die Form selbst
 * nicht mehr abräumbar ist.
 */
export function reshuffle(
  layout: Layout,
  removed: readonly boolean[],
  faces: readonly Face[],
  seed: number,
  difficulty: number,
): Deal | null {
  const random = createRandom(seed);
  const solution = findOrder(layout, random, removed);
  if (!solution) return null;

  const byKey = new Map<string, Face[]>();
  faces.forEach((face, i) => {
    if (removed[i]) return;
    byKey.set(matchKey(face), [...(byKey.get(matchKey(face)) ?? []), face]);
  });
  const groups = [...byKey.values()].map((list): Group => {
    const mixed = random.shuffle(list);
    return Array.from({ length: mixed.length / 2 }, (_, i) => [mixed[2 * i], mixed[2 * i + 1]]);
  });
  const next = assignFaces(
    layout,
    faces.slice(),
    solution,
    random.shuffle(groups),
    clamp(difficulty),
    random,
  );
  return { faces: next, solution };
}
