import type { Page } from "@playwright/test";
import {
  almostWon,
  counter,
  freePair,
  help,
  load,
  openModes,
  resume,
  saveData,
  stuck,
  tile,
  toStart,
} from "./helpers.ts";
import { expect, test } from "./test.ts";

const board = (page: Page, id: string) => page.locator(`[data-layout="${id}"]`);

async function startZen(page: Page, level = "Schwer") {
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: "Zen", exact: true }).click();
  await page.getByRole("button", { name: level }).click();
  await expect(counter(page)).toHaveText("96 Steine");
}

async function clearPair(page: Page) {
  for (const index of await freePair(page)) await tile(page, index).click();
}

test("Zen: keine Uhr, Zurück unbegrenzt", async ({ page }) => {
  await startZen(page);
  await expect(page.getByTestId("timer")).toHaveCount(0);
  await expect(page.locator("header")).toContainText("Zen · Pagode");
  await expect(help(page, "undo")).toHaveAccessibleName("Zurück, unbegrenzt");
  await expect(help(page, "undo")).toContainText("∞");
  for (let i = 0; i < 3; i++) {
    await clearPair(page);
    await help(page, "undo").click();
    await expect(counter(page)).toHaveText("96 Steine");
  }
  await expect(help(page, "undo")).toBeDisabled();
  await clearPair(page);
  await page.reload();
  await expect(help(page, "undo")).toBeEnabled();
  await expect(counter(page)).toHaveText("94 Steine");
});

test("Brettwahl: gesperrte Bretter nennen ihr Kapitel, die Wahl bleibt", async ({ page }) => {
  await page.goto("/");
  await openModes(page);
  await page.getByRole("button", { name: "Freies Spiel" }).click();
  await expect(board(page, "pagode")).toHaveAttribute("aria-pressed", "true");
  await expect(board(page, "bruecke")).toBeDisabled();
  await expect(board(page, "bruecke")).toContainText("ab Kapitel 3");
  await board(page, "garten").click();
  await page.getByRole("button", { name: "Mittel" }).click();
  await expect(counter(page)).toHaveText("72 Steine");
  await toStart(page);
  await openModes(page);
  await page.getByRole("button", { name: "Zen", exact: true }).click();
  await expect(board(page, "garten")).toHaveAttribute("aria-pressed", "true");
});

test("Zen: die Sackgasse bleibt offen, Aufgeben zeigt weder Sterne noch Punkte", async ({ page }) => {
  const { game, left } = stuck({ type: "zen", level: "medium", layoutId: "pagode" });
  await resume(page, game);
  await expect(page.getByRole("button", { name: "Aufgeben" })).toBeVisible();
  await expect(help(page, "undo")).toBeEnabled();
  await page.getByRole("button", { name: "Aufgeben" }).click();
  await expect(page.getByRole("heading", { name: "Verloren" })).toBeVisible();
  await expect(page.locator(".result")).toContainText(`${left} Steine`);
  await expect(page.locator(".result")).not.toContainText("Punkte");
  await expect(page.locator("[data-stars]")).toHaveCount(0);
});

test("Zen: ein Sieg zeigt keine Wertung", async ({ page }) => {
  const { game, last } = almostWon({ type: "zen", level: "medium", layoutId: "pagode" });
  await resume(page, game);
  for (const index of last) await tile(page, index).click();
  await expect(page.getByRole("heading", { name: "Abgeräumt!" })).toBeVisible();
  await expect(page.locator(".result")).not.toContainText("Punkte");
  await expect(page.locator("[data-stars]")).toHaveCount(0);
});

for (const [lang, level] of [
  ["de", "Schwer"],
  ["en", "Medium"],
]) {
  test(`die Kopfzeile bleibt auf 360 px einzeilig (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await load(page, saveData(null, { xp: 0, levels: allStars() }));
    await page.evaluate((l) => localStorage.setItem("steinpaar-settings", JSON.stringify({ lang: l })), lang);
    await page.reload();
    await page.getByRole("button", { name: lang === "de" ? "Modi" : "Modes" }).click();
    await page.getByRole("button", { name: lang === "de" ? "Freies Spiel" : "Free play" }).click();
    await board(page, "terrassen").click();
    await page.getByRole("button", { name: level }).click();
    const line = (await page.locator("header p").boundingBox())!;
    expect(line.height).toBeLessThan(22);
    const toolbar = (await page.getByRole("toolbar").boundingBox())!;
    expect(toolbar.y + toolbar.height).toBeLessThanOrEqual(740);
  });
}

function allStars() {
  return Object.fromEntries(
    [1, 2, 3].flatMap((c) =>
      Array.from({ length: 10 }, (_, i) => [
        `${c}-${i + 1}`,
        { stars: 3 as const, clears: 1, bestScore: 0 },
      ]),
    ),
  );
}
