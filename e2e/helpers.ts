import { expect, type Page } from "@playwright/test";
import { createGame, reduce, type NewGame } from "../src/lib/engine/engine.ts";
import { generateDeal, GENERATOR_VERSION } from "../src/lib/engine/generator.ts";
import { getLayout } from "../src/lib/engine/layouts/index.ts";
import { createRandom } from "../src/lib/engine/rng.ts";
import { freePairs } from "../src/lib/engine/status.ts";
import { matchKey } from "../src/lib/engine/tiles.ts";
import { noHelps, type Action, type Command, type Face } from "../src/lib/engine/types.ts";
import { rulesFor, type GameMode } from "../src/lib/progression/catalog.ts";
import { dailyDeal } from "../src/lib/progression/daily.ts";
import { emptyProfile, type Profile } from "../src/lib/progression/profile.ts";
import { TIME_ATTACK_CLOCK } from "../src/lib/progression/timeAttack.ts";
import { SCHEMA, type SaveData, type SavedGame } from "../src/lib/storage/schema.ts";

export const tile = (page: Page, index: number | string) => page.locator(`[data-tile="${index}"]`);
export const help = (page: Page, name: string) => page.locator(`[data-help="${name}"]`);
export const counter = (page: Page) => page.getByTestId("tiles-left");

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
/** Vom Start in die Levelauswahl, die Modi oder die Einstellungen. */
export const openLevels = (page: Page) => button(page, "Level").click();
export const openModes = (page: Page) => button(page, "Modi").click();
/** Der Name trägt auch den Hinweis auf eine fällige Sicherung. */
export const openSettings = (page: Page) =>
  page.getByRole("button", { name: /^Einstellungen/ }).click();
export const toStart = (page: Page) => button(page, "Menü").last().click();

export async function startFree(page: Page, level = "Mittel") {
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: "Freies Spiel" }).click();
  await page.getByRole("button", { name: level }).click();
  await expect(counter(page)).toHaveText("96 Steine");
}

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

export function savedGame(mode: GameMode, seed: number, extra: Partial<SavedGame> = {}): SavedGame {
  const { layoutId, difficulty, budget } = rulesFor(mode)!;
  return {
    generator: GENERATOR_VERSION,
    mode,
    layoutId,
    seed,
    difficulty,
    budget: { ...budget },
    reserve: noHelps(),
    retry: false,
    ...(mode.type === "timeAttack" && { clock: { ...TIME_ATTACK_CLOCK } }),
    elapsed: 0,
    actions: [],
    reward: null,
    ...extra,
  };
}

export const saveData = (game: SavedGame | null, profile: Partial<Profile> = {}): SaveData => ({
  schema: SCHEMA,
  profile: { ...emptyProfile(), ...profile },
  game,
  backup: null,
});

const timed = (commands: Command[]): Action[] => commands.map((c) => ({ ...c, at: 0 }));
const taps = (tiles: number[]) => timed(tiles.map((t) => ({ type: "tap", tile: t })));

const deal = (game: SavedGame) =>
  generateDeal(getLayout(game.layoutId), game.seed, game.difficulty);

/** Partie kurz vor dem Sieg; `last` ist das fehlende Paar. */
export function almostWon(mode: GameMode) {
  const game = savedGame(mode, mode.type === "daily" ? dailyDeal(mode.date).seed : 5);
  const { solution } = deal(game);
  game.actions = taps(solution.slice(0, -1).flat());
  return { game, last: solution.at(-1)! };
}

/** Partie in der Sackgasse, mit Rettungen im Budget. */
export function stuck(mode: GameMode = { type: "free", level: "medium", layoutId: "pagode" }) {
  const layout = getLayout("pagode");
  for (let seed = 1; seed < 100; seed++) {
    const random = createRandom(seed);
    const game = savedGame(mode, seed);
    const endlessUndo = mode.type === "zen";
    let state = createGame({ ...game, endlessUndo } satisfies NewGame);
    while (state.status === "playing") {
      const pairs = freePairs(layout, state);
      for (const action of taps(pairs[random.int(pairs.length)])) {
        state = reduce(state, action);
        game.actions.push(action);
      }
    }
    if (state.status === "stuck") {
      return { game, left: state.removed.filter((r) => !r).length };
    }
  }
  throw new Error("no dead end found");
}

/** Level 1-1, bei dem alle Hinweise des Budgets verbraucht sind. */
export function hintsSpent(reserve: number) {
  const game = savedGame({ type: "campaign", id: "1-1" }, 3, {
    reserve: { ...noHelps(), hint: reserve },
  });
  let state = createGame(game);
  const run = (command: Command) => {
    const action = timed([command])[0];
    state = reduce(state, action);
    game.actions.push(action);
  };
  while (state.budget.hint > 0) {
    run({ type: "hint" });
    for (const t of state.hinted!) run({ type: "tap", tile: t });
  }
  return game;
}

/** Legt einen Stand ab und lädt die App neu. */
export async function load(page: Page, data: unknown) {
  await page.goto("/");
  await page.evaluate((json) => localStorage.setItem("steinpaar-save", json), JSON.stringify(data));
  await page.reload();
}

export async function resume(page: Page, game: SavedGame, profile: Partial<Profile> = {}) {
  await load(page, saveData(game, profile));
  await page.getByRole("button", { name: "Fortsetzen" }).click();
}
