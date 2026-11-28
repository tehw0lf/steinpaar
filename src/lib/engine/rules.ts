/**
 * Einzige Quelle der Wahrheit dafür, wann ein Stein frei ist.
 * Engine, Generator und UI leiten alles hiervon ab.
 */
import type { Layout, Pos } from "./types.ts";

export interface Neighbors {
  /** Steine, die diesen (auch nur teilweise) verdecken */
  above: number[];
  left: number[];
  right: number[];
}

const overlaps = (a: number, b: number): boolean => Math.abs(a - b) < 2;

function neighborsOf(positions: readonly Pos[], p: Pos): Neighbors {
  const result: Neighbors = { above: [], left: [], right: [] };
  positions.forEach((other, i) => {
    if (!overlaps(other.y, p.y)) return;
    if (other.z > p.z && overlaps(other.x, p.x)) result.above.push(i);
    else if (other.z === p.z && other.x === p.x - 2) result.left.push(i);
    else if (other.z === p.z && other.x === p.x + 2) result.right.push(i);
  });
  return result;
}

const cache = new WeakMap<Layout, Neighbors[]>();

export function neighbors(layout: Layout): Neighbors[] {
  let result = cache.get(layout);
  if (!result) {
    result = layout.positions.map((p) => neighborsOf(layout.positions, p));
    cache.set(layout, result);
  }
  return result;
}

/** Frei = liegt noch, nichts darauf und links oder rechts offen. */
export function isFree(layout: Layout, removed: readonly boolean[], tile: number): boolean {
  if (removed[tile] !== false) return false;
  const n = neighbors(layout)[tile];
  const present = (i: number) => !removed[i];
  if (n.above.some(present)) return false;
  return !n.left.some(present) || !n.right.some(present);
}

/** Liegt noch etwas auf dem Stein? */
export function isCovered(layout: Layout, removed: readonly boolean[], tile: number): boolean {
  return neighbors(layout)[tile].above.some((i) => !removed[i]);
}

/** Alle noch liegenden Steine unter `tile`, von oben nach unten. */
export function tilesBelow(layout: Layout, removed: readonly boolean[], tile: number): number[] {
  const p = layout.positions[tile];
  return layout.positions
    .map((other, i) => ({ other, i }))
    .filter(
      ({ other, i }) =>
        !removed[i] && other.z < p.z && overlaps(other.x, p.x) && overlaps(other.y, p.y),
    )
    .sort((a, b) => b.other.z - a.other.z || a.i - b.i)
    .map(({ i }) => i);
}

export function freeTiles(layout: Layout, removed: readonly boolean[]): number[] {
  return layout.positions.map((_, i) => i).filter((i) => isFree(layout, removed, i));
}
