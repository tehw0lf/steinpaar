import { test } from "node:test";
import assert from "node:assert/strict";

import { createGame, reduce } from "../src/lib/engine/engine.ts";
import { covers, generateDeal } from "../src/lib/engine/generator.ts";
import { block } from "../src/lib/engine/layouts/block.ts";
import { getLayout, LAYOUTS } from "../src/lib/engine/layouts/index.ts";
import { createRandom } from "../src/lib/engine/rng.ts";
import { isFree } from "../src/lib/engine/rules.ts";
import { matches, matchKey, tileGroups } from "../src/lib/engine/tiles.ts";
import { EngineError, type GameState, type Layout } from "../src/lib/engine/types.ts";

const tap = (state: GameState, tile: number) => reduce(state, { type: "tap", tile, at: 0 });
const budget = { hint: 0, undo: 0, peek: 0, shuffle: 0 };
const hasCode = (code: string) => (e: unknown) => e instanceof EngineError && e.code === code;

test("Steinsatz: 144 Steine, jedes Paar passt, Gruppen sind untereinander verschieden", () => {
  const groups = tileGroups();
  assert.equal(groups.flat(2).length, 144);
  for (const [first, second] of groups) {
    assert.ok(matches(first[0], first[1]));
    assert.ok(matches(first[0], second[1]));
  }
  assert.equal(new Set(groups.map(([first]) => matchKey(first[0]))).size, groups.length);
});

test("Blumen und Jahreszeiten passen nur innerhalb ihrer Gruppe", () => {
  assert.ok(matches("flower-1", "flower-4"));
  assert.ok(matches("season-2", "season-3"));
  assert.ok(!matches("flower-1", "season-1"));
  assert.ok(!matches("dots-1", "bamboo-1"));
});

test("Layouts: gerade Anzahl, keine Überlappung, jeder obere Stein liegt auf", () => {
  for (const layout of LAYOUTS) {
    const { positions, id } = layout;
    assert.equal(positions.length % 2, 0, id);
    positions.forEach((a, i) => {
      const touches = (b: typeof a) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
      assert.ok(!positions.some((b, j) => i !== j && a.z === b.z && touches(b)), `${id} ${i}`);
      assert.ok(a.z === 0 || positions.some((b) => b.z === a.z - 1 && touches(b)), `${id} ${i}`);
    });
  }
  assert.deepEqual(
    LAYOUTS.map((l) => l.positions.length),
    [72, 96, 108, 120, 132, 144, 76, 72, 72],
  );
  for (const { id, positions } of LAYOUTS) {
    // schmal und niedrig genug für ein Handy im Hochformat
    assert.ok(Math.max(...positions.map((p) => p.x)) <= 12, id);
    assert.ok(Math.max(...positions.map((p) => p.y)) <= 16, id);
  }
});

test("isFree: Mitte einer Reihe und verdeckte Steine sind blockiert", () => {
  const layout: Layout = { id: "t", positions: [...block(0, 0, 0, 3, 1), ...block(1, 0, 0, 1, 1)] };
  const removed = [false, false, false, false];
  assert.deepEqual(removed.map((_, i) => isFree(layout, removed, i)), [false, false, true, true]);
  assert.ok(isFree(layout, [false, false, false, true], 0));
  assert.ok(isFree(layout, [false, false, true, false], 1));
  assert.ok(!isFree(layout, [true, false, false, false], 0));
});

test("Massensimulation: jeder Deal ist über die Engine vollständig lösbar", () => {
  for (const layout of LAYOUTS) {
    for (const difficulty of [0, 0.5, 1]) {
      for (let seed = 1; seed <= 1000; seed++) {
        const { solution } = generateDeal(layout, seed, difficulty);
        let state = createGame({ layoutId: layout.id, seed, difficulty, budget });
        for (const [a, b] of solution) state = tap(tap(state, a), b);
        assert.equal(state.status, "won", `${layout.id} seed ${seed} d ${difficulty}`);
        assert.equal(state.mismatches + state.blockedTaps, 0);
      }
    }
  }
});

test("Generator ist deterministisch und hängt vom Seed ab", () => {
  const layout = getLayout("pagode");
  assert.deepEqual(generateDeal(layout, 42, 0.5), generateDeal(layout, 42, 0.5));
  assert.notDeepEqual(generateDeal(layout, 42, 0.5).faces, generateDeal(layout, 43, 0.5).faces);
});

test("Jeder Stein hat auf dem Brett eine gerade Anzahl passender Steine", () => {
  const counts = new Map<string, number>();
  for (const face of generateDeal(getLayout("pagode"), 7, 1).faces) {
    counts.set(matchKey(face), (counts.get(matchKey(face)) ?? 0) + 1);
  }
  for (const [key, count] of counts) assert.ok(count === 4 || count === 2, key);
});

test("Höhere Schwierigkeit erzeugt mehr Fallen", () => {
  const layout = getLayout("pagode");
  const traps = (difficulty: number) => {
    let total = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { faces, solution } = generateDeal(layout, seed, difficulty);
      for (const upper of solution) {
        total += solution.filter(
          (lower) =>
            lower !== upper &&
            matches(faces[upper[0]], faces[lower[0]]) &&
            covers(layout, upper, lower),
        ).length;
      }
    }
    return total;
  };
  const [easy, medium, hard] = [traps(0), traps(0.5), traps(1)];
  assert.ok(easy < medium && medium < hard, `${easy} < ${medium} < ${hard}`);
});

test("Ungültige Layouts werden abgelehnt", () => {
  assert.throws(
    () => generateDeal({ id: "odd", positions: block(0, 0, 0, 3, 1) }, 1, 0),
    hasCode("invalidLayout"),
  );
  // zwei Steine übereinander: nie sind zwei gleichzeitig frei
  const tower = [...block(0, 0, 0, 1, 1), ...block(1, 0, 0, 1, 1)];
  assert.throws(() => generateDeal({ id: "tower", positions: tower }, 1, 0), hasCode("noDeal"));
  assert.throws(() => getLayout("nope"), hasCode("invalidLayout"));
});

test("Reducer: wählen, abwählen, Fehlgriff, blockiert, Paar", () => {
  const options = { layoutId: "pagode", seed: 5, difficulty: 0, budget };
  const start = createGame(options);
  const layout = getLayout("pagode");
  const { solution } = generateDeal(layout, 5, 0);
  const [a, b] = solution[0];

  const selected = tap(start, a);
  assert.equal(selected.selected, a);
  assert.equal(start.selected, null, "Ausgangszustand bleibt unverändert");
  assert.equal(tap(selected, a).selected, null);

  const blocked = layout.positions.findIndex((_, i) => !isFree(layout, start.removed, i));
  const afterBlocked = tap(selected, blocked);
  assert.equal(afterBlocked.blockedTaps, 1);
  assert.equal(afterBlocked.selected, a);

  const other = layout.positions.findIndex(
    (_, i) => isFree(layout, start.removed, i) && !matches(start.faces[a], start.faces[i]),
  );
  const mismatch = tap(selected, other);
  assert.equal(mismatch.mismatches, 1);
  assert.equal(mismatch.selected, other);
  assert.deepEqual(mismatch.events, [{ type: "mismatch", tiles: [a, other] }]);

  const matched = tap(selected, b);
  assert.deepEqual(matched.history, [{ tiles: [a, b], at: 0 }]);
  assert.ok(matched.removed[a] && matched.removed[b]);
  assert.throws(() => tap(matched, a), hasCode("tileRemoved"));
  assert.throws(() => tap(matched, -1), hasCode("unknownTile"));
  assert.throws(() => tap({ ...matched, status: "won" }, 0), hasCode("gameOver"));
});

/** Zweite Fassung der Frei-Regel über belegte Rasterzellen, unabhängig von `rules.ts`. */
function freeByCells(layout: Layout, removed: readonly boolean[]): boolean[] {
  const taken = new Set<string>();
  layout.positions.forEach((p, i) => {
    if (removed[i]) return;
    for (const dx of [0, 1]) for (const dy of [0, 1]) taken.add(`${p.x + dx},${p.y + dy},${p.z}`);
  });
  const top = Math.max(...layout.positions.map((p) => p.z));
  return layout.positions.map((p, i) => {
    if (removed[i]) return false;
    for (let z = p.z + 1; z <= top; z++) {
      for (const dx of [0, 1]) {
        for (const dy of [0, 1]) if (taken.has(`${p.x + dx},${p.y + dy},${z}`)) return false;
      }
    }
    const side = (x: number) => [0, 1].some((dy) => taken.has(`${x},${p.y + dy},${p.z}`));
    return !(side(p.x - 1) && side(p.x + 2));
  });
}

test("frei ist genau, was unbedeckt und an einer Seite offen ist, auf jedem Brett", () => {
  const random = createRandom(1);
  for (const layout of LAYOUTS) {
    for (let round = 0; round < 200; round++) {
      const removed = layout.positions.map(() => random.int(200) < round);
      assert.deepEqual(
        layout.positions.map((_, i) => isFree(layout, removed, i)),
        freeByCells(layout, removed),
        `${layout.id}, Runde ${round}`,
      );
    }
  }
});
