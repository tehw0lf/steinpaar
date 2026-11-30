import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  COSMETICS,
  DEFAULT_LOOK,
  isUnlocked,
  newlyUnlocked,
  TABLE_IDS,
  TILE_BACK_IDS,
  wearable,
} from "../src/lib/progression/cosmetics.ts";
import { emptyProfile, type Profile } from "../src/lib/progression/profile.ts";
import { parseSettings } from "../src/lib/settings.ts";

/** Profil mit XP und Sternen in Kapitel 2 */
function profile(xp: number, stars = 0): Profile {
  const levels: Profile["levels"] = {};
  for (let n = 1; stars > 0; n++, stars -= 3) {
    levels[`2-${n}`] = { stars: Math.min(3, stars) as 1 | 2 | 3, clears: 1, bestScore: 0 };
  }
  return { ...emptyProfile(), xp, levels };
}

const open = (p: Profile) =>
  COSMETICS.table.filter((item) => isUnlocked(p, item)).map((item) => item.id);

test("Freischaltungen durch Spielerlevel und volle Sterne in Kapitel 2", () => {
  assert.deepEqual(open(profile(0)), ["felt"]);
  assert.deepEqual(open(profile(499)), ["felt"]);
  assert.deepEqual(open(profile(500)), ["felt", "wood"]);
  assert.deepEqual(open(profile(2000)), ["felt", "wood", "slate"]);
  assert.deepEqual(open(profile(0, 29)), ["felt"]);
  assert.deepEqual(open(profile(0, 30)), ["felt", "plum"]);
});

test("neu Freigeschaltetes wird genau einmal gemeldet", () => {
  assert.deepEqual(newlyUnlocked(profile(400), profile(600)), ["table:wood", "tileBack:jade"]);
  assert.deepEqual(newlyUnlocked(profile(600), profile(700)), []);
  assert.deepEqual(newlyUnlocked(profile(0, 29), profile(0, 30)), ["table:plum", "tileBack:sea"]);
});

test("eine gesperrte Auswahl fällt auf den Standard zurück", () => {
  const wanted = { table: "wood", tileBack: "sea" } as const;
  assert.deepEqual(wearable(profile(0), wanted), DEFAULT_LOOK);
  assert.deepEqual(wearable(profile(500), wanted), { table: "wood", tileBack: "sand" });
});

test("Einstellung: unbekannte Farben und alte Stände ergeben den Standard", () => {
  const old = parseSettings('{"theme":"dark","sound":false}');
  assert.deepEqual([old.table, old.tileBack], ["felt", "sand"]);
  const unknown = parseSettings('{"table":"gold","tileBack":7}');
  assert.deepEqual([unknown.table, unknown.tileBack], ["felt", "sand"]);
  const kept = parseSettings('{"table":"plum","tileBack":"jade"}');
  assert.deepEqual([kept.table, kept.tileBack], ["plum", "jade"]);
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

// führender Umbruch, damit auch die erste Regel am Zeilenanfang gefunden wird
const css = `\n${readFileSync("src/app.css", "utf-8")}`;

/** Farben der Regel, deren Selektorliste mit `selector` beginnt */
function colors(selector: string): Record<string, string> {
  const start = css.indexOf(`\n${selector}`);
  assert.ok(start >= 0, selector);
  const block = css.slice(css.indexOf("{", start), css.indexOf("}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([a-z-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]),
  );
}

const FACE = "#fdf8e8";

test("jede Kombination aus Tisch und Steinrand ist in hell und dunkel gut zu sehen", () => {
  const light = colors(":root {");
  const dark = { ...light, ...colors('html[data-theme="dark"] {') };
  for (const [theme, base] of [
    ["light", light],
    ["dark", dark],
  ] as const) {
    const prefix = theme === "dark" ? ':root[data-theme="dark"]' : ":root";
    for (const table of TABLE_IDS) {
      const own = table === DEFAULT_LOOK.table ? {} : colors(`${prefix}[data-table="${table}"]`);
      const shown: Record<string, string> = { ...base, ...own };
      const check = (front: string, back: string, least: number, what: string) => {
        const ratio = contrast(front, back);
        assert.ok(ratio >= least, `${theme} ${table} ${what}: ${ratio.toFixed(2)}`);
      };
      check(shown.text, shown.bg, 4.5, "text");
      check(shown.muted, shown.bg, 4.5, "muted");
      check(shown["on-surface"], shown.surface, 4.5, "surface");
      check(shown.accent, shown.bg, 3, "accent");
      check(FACE, shown.bg, 3, "face");
      for (const back of TILE_BACK_IDS) {
        const tile: Record<string, string> =
          back === DEFAULT_LOOK.tileBack
            ? light
            : colors(`:root[data-tile-back][data-tile-back="${back}"]`);
        check(tile["tile-edge"], shown.bg, 1.7, `${back} edge`);
        check(tile["tile-border"], FACE, 2.5, `${back} border`);
        check(tile["tile-edge"], tile["tile-edge-dark"], 1.4, `${back} depth`);
      }
    }
  }
});

test("Vorschau des Standards zeigt dieselben Farben wie der Standard", () => {
  const pairs = [
    [":root {", '.swatch[data-table="felt"]', ["bg"]],
    ['html[data-theme="dark"] {', ':root[data-theme="dark"] .swatch[data-table="felt"]', ["bg"]],
    [":root {", '.swatch[data-tile-back="sand"]', ["tile-border", "tile-edge", "tile-edge-dark"]],
  ] as const;
  for (const [standard, preview, names] of pairs) {
    for (const name of names) assert.equal(colors(preview)[name], colors(standard)[name], name);
  }
});
