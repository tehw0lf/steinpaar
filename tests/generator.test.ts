import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import { generateDeal, isClearable, reshuffle } from "../src/lib/engine/generator.ts";
import { block } from "../src/lib/engine/layouts/block.ts";
import { getLayout } from "../src/lib/engine/layouts/index.ts";
import { freeTiles, isFree } from "../src/lib/engine/rules.ts";
import { matches, matchKey } from "../src/lib/engine/tiles.ts";
import type { Layout } from "../src/lib/engine/types.ts";

const pagode = getLayout("pagode");

/** Gespeicherte Spiele werden aus dem Seed nachgespielt: Erstdeals dürfen sich nicht ändern.
 *  Schlägt das fehl, muss GENERATOR_VERSION erhöht werden. */
test("Erstdeals sind für feste Seeds unverändert", () => {
  const expected: [number, number, string][] = [
    [1, 0, "ef61acaa107faccc"],
    [42, 0.3, "fc9e161d3a2725eb"],
    [-7, 0.75, "90c296fea0ca0da6"],
    [123456789, 1, "db53b0930b615c16"],
  ];
  for (const [seed, difficulty, hash] of expected) {
    const deal = JSON.stringify(generateDeal(pagode, seed, difficulty));
    assert.equal(createHash("sha256").update(deal).digest("hex").slice(0, 16), hash, `${seed}`);
  }
});

test("jedes Layout liefert für einen festen Seed denselben Deal", () => {
  const expected = [
    ["garten", "59116bf5c8ada526"],
    ["pagode", "91877ba0987f26aa"],
    ["bruecke", "a16d7e669af07c4a"],
    ["terrassen", "65c4a99c8da344a7"],
    ["hof", "33c44e3b22364f60"],
    ["festung", "96b4ec983ea6f06d"],
    ["teich", "5fa7233553f870cc"],
    ["kreuz", "c4b8cb6a59c10768"],
    ["inseln", "eccf5646cc9d6fe0"],
  ];
  for (const [id, hash] of expected) {
    const deal = JSON.stringify(generateDeal(getLayout(id), 42, 0.5));
    assert.equal(createHash("sha256").update(deal).digest("hex").slice(0, 16), hash, id);
  }
});

/** Vollständige Suche: lässt sich die Form in freien Paaren abräumen? */
function exhaustive(layout: Layout, removed: boolean[], seen = new Map<string, boolean>()): boolean {
  if (removed.every(Boolean)) return true;
  const key = removed.map(Number).join("");
  const known = seen.get(key);
  if (known !== undefined) return known;
  const free = freeTiles(layout, removed);
  const result = free.some((a, i) =>
    free.slice(i + 1).some((b) => {
      const next = removed.slice();
      next[a] = next[b] = true;
      return exhaustive(layout, next, seen);
    }),
  );
  seen.set(key, result);
  return result;
}

test("isClearable stimmt mit der vollständigen Suche auf kleinen Restformen überein", () => {
  const results = new Set<boolean>();
  for (let sample = 0; sample < 300; sample++) {
    const removed = pagode.positions.map(() => false);
    const keep = 2 + 2 * (sample % 6);
    for (let left = removed.length; left > keep; left--) {
      const free = freeTiles(pagode, removed);
      removed[free[(sample * 31 + left * 17) % free.length]] = true;
    }
    const expected = exhaustive(pagode, removed);
    assert.equal(isClearable(pagode, removed), expected, `sample ${sample}`);
    results.add(expected);
  }
  assert.equal(results.size, 2, "die Stichprobe enthält lösbare und unlösbare Formen");
});

test("Zwei Steine genau übereinander sind nicht abräumbar", () => {
  const tower: Layout = { id: "tower", positions: [...block(0, 0, 0, 1, 1), ...block(1, 0, 0, 1, 1)] };
  assert.equal(isClearable(tower, [false, false]), false);
  assert.equal(isClearable(tower, [true, true]), true);
  assert.equal(reshuffle(tower, [false, false], ["dots-1", "dots-1"], 1, 0), null);
});

test("Mischen behält Motive und abgeräumte Plätze und bleibt lösbar", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const { faces, solution } = generateDeal(pagode, seed, 0.75);
    const removed = pagode.positions.map(() => false);
    for (const [a, b] of solution.slice(0, seed % 40)) removed[a] = removed[b] = true;

    const result = reshuffle(pagode, removed, faces, seed + 1000, 0.75);
    assert.ok(result, `seed ${seed}`);
    const present = (list: string[]) => list.filter((_, i) => !removed[i]).sort();
    assert.deepEqual(present(result.faces), present(faces));
    result.faces.forEach((face, i) => removed[i] && assert.equal(face, faces[i]));

    const board = removed.slice();
    for (const [a, b] of result.solution) {
      assert.ok(isFree(pagode, board, a) && isFree(pagode, board, b));
      assert.ok(matches(result.faces[a], result.faces[b]), matchKey(result.faces[a]));
      board[a] = board[b] = true;
    }
    assert.ok(board.every(Boolean));
  }
});
