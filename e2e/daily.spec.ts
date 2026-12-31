import type { Page } from "@playwright/test";
import { dailyDeal } from "../src/lib/progression/daily.ts";
import {
  almostWon,
  counter,
  freePair,
  load,
  openLevels,
  openModes,
  resume,
  saveData,
  tile,
  toStart,
} from "./helpers.ts";
import { expect, test } from "./test.ts";

/** der feste Tag der Tests */
const TODAY = "2026-06-15";

const card = (page: Page) => page.locator("[data-daily]");

/** genug Sterne, damit Kapitel 2 offen ist */
const levels = Object.fromEntries(
  [1, 2, 3, 4, 5].map((n) => [`1-${n}`, { stars: 3 as const, clears: 1, bestScore: 0 }]),
);
const yesterday = { lastDate: "2026-06-14", streak: 1, bestStreak: 4, attempted: "2026-06-14" };

test("Daily ist erst ab Kapitel 2 offen", async ({ page }) => {
  await page.goto("/");
  await openModes(page);
  await expect(card(page)).toBeDisabled();
  await expect(card(page)).toContainText("ab Kapitel 2");
  await page.goto("/?daily");
  await expect(page.getByRole("button", { name: /^Spielen/ })).toBeVisible();
});

test("ein gelöster Versuch verlängert die Serie", async ({ page }) => {
  const { game, last } = almostWon({ type: "daily", date: TODAY });
  game.ranked = true;
  await resume(page, game, { levels, daily: { ...yesterday, attempted: TODAY } });
  for (const index of last) await tile(page, index).click();
  await expect(page.getByText("Daily gelöst! Serie: 2 Tage")).toBeVisible();
  await expect(page.getByRole("button", { name: "Neue Verteilung" })).toHaveCount(0);
  await toStart(page);
  await openModes(page);
  await expect(card(page)).toContainText("Heute gelöst");
  await expect(card(page)).toContainText("Serie: 2 Tage · beste: 4");
});

test("ab dem ersten Zug zählt der Versuch; danach ist es Übung", async ({ page }) => {
  await load(page, saveData(null, { levels, daily: yesterday }));
  await openModes(page);
  await expect(card(page)).toContainText("Heute noch offen");
  await card(page).click();
  await expect(page.locator("header")).toContainText("Daily · ");
  const tiles = await counter(page).textContent();
  for (const index of await freePair(page)) await tile(page, index).click();
  await toStart(page);
  await openModes(page);
  await expect(card(page)).toContainText("Dein Versuch läuft");

  // Wieder antippen setzt fort
  await card(page).click();
  await expect(counter(page)).not.toHaveText(tiles!);
  await toStart(page);

  await openLevels(page);
  await page.locator('[data-level="1-1"]').click();
  await expect(page.getByRole("alertdialog").or(page.getByRole("dialog"))).toContainText(
    "zählt dann als nicht gelöst",
  );
  await page.getByRole("button", { name: "Verwerfen" }).click();
  await toStart(page);
  await openModes(page);
  await expect(card(page)).toContainText("Heute nicht gelöst");
  await expect(card(page)).toContainText("Serie: 0 Tage");
});

test("die Verknüpfung „Daily“ startet das Brett des Tages", async ({ page }) => {
  await load(page, saveData(null, { levels }));
  await page.goto("/?daily");
  await expect(page.locator("header")).toContainText("Daily · ");
  expect(new URL(page.url()).search).toBe("");
  const { seed } = dailyDeal(TODAY);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("steinpaar-save")!));
  expect(saved.game.seed).toBe(seed);
});
