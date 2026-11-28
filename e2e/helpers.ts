import { expect, type Page } from "@playwright/test";
import { createGame, reduce } from "../src/lib/engine/engine.ts";
import { generateDeal, GENERATOR_VERSION } from "../src/lib/engine/generator.ts";
import { getLayout } from "../src/lib/engine/layouts/index.ts";
import { createRandom } from "../src/lib/engine/rng.ts";
import { freePairs } from "../src/lib/engine/status.ts";
import { matchKey } from "../src/lib/engine/tiles.ts";
import type { Action, Face } from "../src/lib/engine/types.ts";
import { LEVELS, type LevelId } from "../src/lib/progression/levels.ts";

export async function startGame(page: Page, level = "Mittel") {
  await page.goto("/");
  await page.getByRole("button", { name: new RegExp(`^${level}`) }).click();
  await expect(page.getByTestId("tiles-left")).toHaveText("96 Steine");
}

export const tile = (page: Page, index: number | string) => page.locator(`[data-tile="${index}"]`);

export async function freePair(page: Page): Promise<[string, string]> {
  const free = await page
    .locator('[data-free="true"]')
    .evaluateAll((tiles) =>
      tiles.map((el) => [el.getAttribute("data-tile")!, el.getAttribute("data-face")!]),
    );
  const seen = new Map<string, string>();
  for (const [index, face] of free) {
    const key = matchKey(face as Face);
    const other = seen.get(key);
    if (other) return [other, index];
    seen.set(key, index);
  }
  throw new Error("no free pair on the board");
}

const layout = getLayout("pagode");

function save(level: LevelId, seed: number, actions: Action[]) {
  const { difficulty, budget } = LEVELS[level];
  return {
    version: 2,
    generator: GENERATOR_VERSION,
    layoutId: layout.id,
    seed,
    level,
    difficulty,
    budget,
    retry: false,
    elapsed: 0,
    actions,
  };
}

const taps = (tiles: number[]): Action[] => tiles.map((t) => ({ type: "tap", tile: t, at: 0 }));

/** Spielstand kurz vor dem Sieg; `last` ist das fehlende Paar. */
export function almostWon() {
  const seed = 5;
  const { solution } = generateDeal(layout, seed, LEVELS.medium.difficulty);
  return { save: save("medium", seed, taps(solution.slice(0, -1).flat())), last: solution.at(-1)! };
}

/** Spielstand in der Sackgasse, mit Rettungen im Budget. */
export function stuck() {
  for (let seed = 1; seed < 100; seed++) {
    const random = createRandom(seed);
    let state = createGame(save("medium", seed, []));
    const actions: Action[] = [];
    while (state.status === "playing") {
      const pairs = freePairs(layout, state);
      for (const action of taps(pairs[random.int(pairs.length)])) {
        state = reduce(state, action);
        actions.push(action);
      }
    }
    if (state.status === "stuck") {
      return { save: save("medium", seed, actions), left: state.removed.filter((r) => !r).length };
    }
  }
  throw new Error("no dead end found");
}

/** Legt einen Spielstand ab, bevor die App das erste Mal eine Partie hat. */
export async function load(page: Page, data: object) {
  await page.goto("/");
  await page.evaluate((json) => localStorage.setItem("steinpaar-game", json), JSON.stringify(data));
  await page.reload();
}
