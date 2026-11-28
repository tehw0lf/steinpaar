import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { firstAdvent, isFestive } from "../src/lib/season.ts";
import { parseSettings } from "../src/lib/settings.ts";

const day = (year: number, month: number, date: number, hour = 12) =>
  new Date(year, month - 1, date, hour);

test("erster Advent in mehreren Jahren", () => {
  const advent = (year: number) => [firstAdvent(year).getMonth() + 1, firstAdvent(year).getDate()];
  assert.deepEqual(advent(2026), [11, 29]);
  assert.deepEqual(advent(2027), [11, 28]);
  assert.deepEqual(advent(2028), [12, 3]);
  assert.deepEqual(advent(2022), [11, 27]);
  for (let year = 2024; year < 2060; year++) assert.equal(firstAdvent(year).getDay(), 0);
});

test("Weihnachtszeit: vom 1. Advent bis einschließlich 6. Januar", () => {
  assert.ok(!isFestive(day(2026, 11, 28, 23)));
  assert.ok(isFestive(day(2026, 11, 29, 0)));
  assert.ok(isFestive(day(2026, 12, 24)));
  assert.ok(isFestive(day(2026, 12, 31, 23)));
  assert.ok(isFestive(day(2027, 1, 6, 23)));
  assert.ok(!isFestive(day(2027, 1, 7, 0)));
  assert.ok(!isFestive(day(2027, 7, 1)));
  assert.ok(!isFestive(day(2028, 12, 2)));
  assert.ok(isFestive(day(2028, 12, 3)));
});

test("Einstellung: an, solange nicht ausdrücklich abgeschaltet", () => {
  assert.equal(parseSettings('{"theme":"dark"}').festive, true);
  assert.equal(parseSettings('{"festive":false}').festive, false);
});

/** Kontrast nach WCAG für zwei Farben in der Schreibweise #rrggbb */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

test("beide Winterfarben sind gut lesbar", () => {
  const css = readFileSync("src/app.css", "utf-8");
  for (const selector of [
    'html[data-season="winter"] {',
    'html[data-season="winter"][data-theme="dark"] {',
  ]) {
    const start = css.indexOf(selector);
    assert.ok(start >= 0, selector);
    const block = css.slice(start, css.indexOf("}", start));
    const color = (name: string) => block.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))![1];
    for (const [front, back] of [
      ["text", "bg"],
      ["muted", "bg"],
      ["on-surface", "surface"],
      ["accent-text", "accent"],
    ]) {
      const ratio = contrast(color(front), color(back));
      assert.ok(ratio >= 4.5, `${selector} ${front}/${back}: ${ratio.toFixed(2)}`);
    }
  }
});
