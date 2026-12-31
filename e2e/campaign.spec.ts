import type { Page } from "@playwright/test";
import { expect, test } from "./test.ts";
import {
  almostWon,
  counter,
  help,
  hintsSpent,
  load,
  openLevels,
  openModes,
  openSettings,
  resume,
  saveData,
  tile,
  toStart,
} from "./helpers.ts";

const level = (id: string) => `[data-level="${id}"]`;

for (const [width, height] of [
  [360, 740],
  [320, 640],
]) {
  test(`der Start zeigt vier Buttons ohne Scrollen (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByRole("button")).toHaveCount(4);
    for (const button of await page.getByRole("button").all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
    }
    const start = page.getByRole("navigation");
    expect(await start.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
  });
}

test("„Spielen“ startet das nächste Level und setzt es danach fort", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Spielen Garten 1" }).click();
  await expect(page.getByText("Garten 1 ·")).toBeVisible();
  await toStart(page);
  await page.getByRole("button", { name: "Spielen Fortsetzen: Garten 1" }).click();
  await expect(counter(page)).toHaveText("72 Steine");
});

test("am Anfang zeigt die Levelauswahl nur Level 1-1 und das nächste Ziel", async ({ page }) => {
  await page.goto("/");
  await openLevels(page);
  await expect(page.locator("[data-level]")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Kapitel 2: Pagode" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kapitel 3: Brücke" })).toHaveCount(0);
  await expect(page.getByText("Gesperrt: noch 15 Sterne")).toBeVisible();
  await expect(page.getByText("Spielerlevel 1")).toBeVisible();
});

test("Sieg wird verbucht, öffnet das nächste Level und bleibt erhalten", async ({ page }) => {
  const { game, last } = almostWon({ type: "campaign", id: "1-1" });
  await resume(page, game);
  for (const index of last) await tile(page, index).click();
  await expect(page.getByText("+150 XP")).toBeVisible();
  await expect(page.getByText("Bonus erhalten: Hinweis")).toBeVisible();

  // nach dem Neuladen steht das Ergebnis noch da, ohne doppelt zu zählen
  await page.reload();
  await expect(page.getByText("+150 XP")).toBeVisible();
  await toStart(page);
  await openLevels(page);
  await expect(page.getByText("150 / 200 XP")).toBeVisible();
  await expect(page.locator(level("1-1"))).toHaveAccessibleName("Level 1-1, 3 von 3 Sternen");
  await expect(page.locator(level("1-2"))).toBeEnabled();
  await expect(page.locator(level("1-3"))).toHaveCount(0);
  await expect(page.locator('[data-inventory="hint"]')).toContainText("1");
});

test("„Nächstes Level“ startet das folgende Level", async ({ page }) => {
  const { game, last } = almostWon({ type: "campaign", id: "1-1" });
  await resume(page, game);
  for (const index of last) await tile(page, index).click();
  await page.getByRole("button", { name: "Nächstes Level" }).click();
  await expect(page.getByText("Garten 2 ·")).toBeVisible();
  await expect(counter(page)).toHaveText("72 Steine");
});

async function chooseFree(page: Page, stufe: string) {
  await openModes(page);
  await page.getByRole("button", { name: "Freies Spiel" }).click();
  await page.getByRole("button", { name: stufe }).click();
}

test("eine laufende Partie wird nur nach Rückfrage verworfen", async ({ page }) => {
  await page.goto("/");
  await openLevels(page);
  await page.locator(level("1-1")).click();
  await expect(counter(page)).toHaveText("72 Steine");
  await toStart(page);

  await chooseFree(page, "Mittel");
  const dialog = page.getByRole("dialog", { name: "Partie verwerfen?" });
  await dialog.getByRole("button", { name: "Abbrechen" }).click();
  await expect(dialog).toBeHidden();
  await toStart(page);
  await openLevels(page);
  await page.locator(level("1-1")).click();
  await expect(counter(page), "das laufende Level wird fortgesetzt").toHaveText("72 Steine");

  await toStart(page);
  await chooseFree(page, "Mittel");
  await dialog.getByRole("button", { name: "Verwerfen" }).click();
  await expect(counter(page)).toHaveText("96 Steine");
});

test("die Zurück-Taste führt immer zum Start", async ({ page }) => {
  const start = page.getByRole("navigation");
  await page.goto("/");
  await openLevels(page);
  await page.locator(level("1-1")).click();
  await page.goBack();
  await expect(start).toBeVisible();

  await openModes(page);
  await page.getByRole("button", { name: "Freies Spiel" }).click();
  await expect(page.getByRole("heading", { name: "Stufe wählen" })).toBeVisible();
  await page.goBack();
  await expect(start).toBeVisible();

  // auch über die Stufenauswahl ins Spiel liegt der Start direkt darunter
  await chooseFree(page, "Leicht");
  await page.getByRole("button", { name: "Verwerfen" }).click();
  await expect(counter(page)).toBeVisible();
  await page.goBack();
  await expect(start).toBeVisible();
});

test("Bonus: Rückfrage, Verbrauch und leerer Vorrat", async ({ page }) => {
  await resume(page, hintsSpent(1), { inventory: { hint: 1, undo: 0, peek: 0, shuffle: 0 } });
  await expect(help(page, "hint")).toHaveAccessibleName("Hinweis, 1 als Bonus");

  await help(page, "hint").click();
  const dialog = page.getByRole("dialog", { name: "Bonus nutzen: Hinweis?" });
  await expect(dialog).toContainText("höchstens 1 Stern");
  await dialog.getByRole("button", { name: "Abbrechen" }).click();
  await expect(page.locator("[data-hinted]")).toHaveCount(0);
  await expect(help(page, "hint")).toHaveAccessibleName("Hinweis, 1 als Bonus");

  await help(page, "hint").click();
  await dialog.getByRole("button", { name: "Bonus nutzen" }).click();
  await expect(page.locator("[data-hinted]")).toHaveCount(2);
  await expect(help(page, "hint")).toHaveAccessibleName("Hinweis, noch 0");
  await toStart(page);
  await openLevels(page);
  await expect(page.locator('[data-inventory="hint"]')).toContainText("0");
});

test("ein unlesbarer Stand wird gemeldet und gesichert", async ({ page }) => {
  await load(page, { schema: 1, profile: "kaputt" });
  await expect(page.getByRole("alert")).toContainText("unlesbar");
  const backup = await page.evaluate(() => localStorage.getItem("steinpaar-save-corrupt"));
  expect(backup).toContain("kaputt");
});

test("offene Kapitel richten sich nach den Sternen", async ({ page }) => {
  const levels = Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => [`1-${i + 1}`, { stars: 2, clears: 1, bestScore: 1 }]),
  );
  await load(page, saveData(null, { levels } as never));
  await openLevels(page);
  await expect(page.locator(level("2-1"))).toBeEnabled();
  await expect(page.locator(level("2-1"))).toBeInViewport();
  await expect(page.getByText("Gesperrt: noch 14 Sterne")).toBeAttached();
});

test("Impressum und Datenschutz stehen in jeder Sprache unter den Einstellungen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await openSettings(page);
  for (const language of ["de", "en"]) {
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    for (const [name, path] of [
      ["Impressum", "impressum"],
      ["Datenschutz", "datenschutz"],
    ]) {
      const link = page.locator("footer").getByRole("link", { name, exact: true });
      await expect(link).toHaveAttribute("href", `https://legal.tehwolf.de/${path}`);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", "noopener noreferrer");
      await link.scrollIntoViewIfNeeded();
      await expect(link).toBeInViewport({ ratio: 1 });
    }
    if (language === "de") await page.getByRole("button", { name: "Switch to English" }).click();
  }
});
