import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { faceColor, TOP_FACE } from "../src/lib/components/depth.ts";
import { LAYOUTS } from "../src/lib/engine/layouts/index.ts";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};
const deepest = Math.max(...LAYOUTS.flatMap((l) => l.positions.map((p) => p.z)));

test("die oberste Ebene ist am hellsten, jede tiefere etwas dunkler", () => {
  assert.equal(faceColor(0), TOP_FACE);
  for (let depth = 1; depth <= deepest; depth++) {
    assert.ok(luminance(faceColor(depth)) < luminance(faceColor(depth - 1)));
  }
});

test("die Motive bleiben auch auf der tiefsten Ebene gut zu sehen", () => {
  const svg = readFileSync(new URL("../src/lib/components/TileFace.svelte", import.meta.url), "utf8");
  // das Gelb der Blütenmitte liegt auf Rosa, nicht auf der Steinfläche
  const colours = new Set([...svg.matchAll(/"(#[0-9a-f]{6})"/g)].map((m) => m[1]));
  colours.delete("#ffb300");
  assert.ok(colours.size >= 6);
  for (const colour of colours) {
    const ratio = contrast(colour, faceColor(deepest));
    assert.ok(ratio >= 3, `${colour}: ${ratio.toFixed(2)}`);
  }
});
