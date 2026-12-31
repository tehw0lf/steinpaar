import type { Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createExport } from "../src/lib/storage/transfer.ts";
import { emptyProfile, type Profile } from "../src/lib/progression/profile.ts";
import { load, openLevels, openSettings, saveData, savedGame, toStart } from "./helpers.ts";
import { expect, test } from "./test.ts";

const profile: Profile = {
  ...emptyProfile(),
  xp: 420,
  levels: {
    "1-1": { stars: 3, clears: 1, bestScore: 9000 },
    "1-2": { stars: 2, clears: 1, bestScore: 8000 },
  },
};

async function openBackup(page: Page) {
  await openSettings(page);
  await page.getByRole("button", { name: "Sicherung", exact: true }).click();
}

const file = (text: string) => ({
  name: "steinpaar.json",
  mimeType: "application/json",
  buffer: Buffer.from(text),
});

test("Export lädt eine Datei herunter, die sich wieder einlesen lässt", async ({ page }) => {
  await load(page, saveData(null, profile));
  await openBackup(page);
  await expect(page.getByText("Noch nie gesichert")).toBeVisible();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Datei speichern" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("steinpaar-2026-06-15.json");
  const text = await readFile(await download.path(), "utf-8");
  await expect(page.getByRole("status")).toContainText("Sicherung erstellt");
  await expect(page.getByText(/Zuletzt gesichert: /)).toBeVisible();

  // auf einem leeren Gerät zurückholen
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByText("Noch nie gesichert")).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles(file(text));
  const dialog = page.getByRole("dialog", { name: "Fortschritt ersetzen?" });
  await expect(dialog).toContainText("Spielerlevel 2, 5 Sterne");
  await dialog.getByRole("button", { name: "Ersetzen" }).click();
  await expect(page.getByRole("status")).toContainText("Fortschritt übernommen");
  await toStart(page);
  await openLevels(page);
  await expect(page.locator('[data-level="1-3"]')).toBeEnabled();
});

test("Abbrechen lässt den Stand und die Partie unverändert", async ({ page }) => {
  await load(page, saveData(savedGame({ type: "campaign", id: "1-1" }, 1)));
  await openBackup(page);
  await page.locator('input[type="file"]').setInputFiles(file(createExport(profile, 0)));
  const dialog = page.getByRole("dialog", { name: "Fortschritt ersetzen?" });
  await dialog.getByRole("button", { name: "Abbrechen" }).click();
  await expect(dialog).toBeHidden();
  await page.goBack();
  await expect(page.getByRole("button", { name: "Fortsetzen" })).toBeVisible();
  await openLevels(page);
  await expect(page.locator('[data-level="1-2"]')).toHaveCount(0);
});

test("beschädigte und fremde Dateien werden erklärt abgelehnt", async ({ page }) => {
  await page.goto("/");
  await openBackup(page);
  const input = page.locator('input[type="file"]');
  const altered = createExport(profile, 0).replace('"xp":420', '"xp":999');
  for (const [content, message] of [
    ["kein json", "keine Sicherung von Steinpaar"],
    [altered, "beschädigt oder verändert"],
    ["x".repeat(200_000), "zu groß"],
  ]) {
    await input.setInputFiles(file(content));
    await expect(page.getByRole("alert")).toContainText(message);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("nach zwei Wochen erinnern Start und Einstellungen an die Sicherung", async ({ page }) => {
  const day = 24 * 60 * 60 * 1000;
  const before = new Date("2026-06-15T12:00:00").getTime() - 15 * day;
  await load(page, { ...saveData(null, profile), backup: { at: before, xp: 100 } });
  await expect(page.getByRole("button", { name: /Fortschritt sichern/ })).toBeVisible();
  await openSettings(page);
  await expect(page.getByText("seit über zwei Wochen nicht gesichert")).toBeVisible();
  await page.getByRole("button", { name: "Jetzt sichern" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Datei speichern" }).click();
  await downloading;
  await toStart(page);
  await expect(page.getByRole("button", { name: /Fortschritt sichern/ })).toHaveCount(0);
  await openSettings(page);
  await expect(page.getByText("seit über zwei Wochen nicht gesichert")).toHaveCount(0);
});

test("abgebrochenes Teilen gilt nicht als gesichert, geglücktes schon", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    let calls = 0;
    navigator.share = () =>
      ++calls === 1 ? Promise.reject(new DOMException("", "AbortError")) : Promise.resolve();
  });
  await load(page, saveData(null, profile));
  await openBackup(page);
  const share = page.getByRole("button", { name: "Teilen" });
  await share.click();
  await expect(page.getByText("Noch nie gesichert")).toBeVisible();
  await share.click();
  await expect(page.getByRole("status")).toContainText("Sicherung geteilt");
  await expect(page.getByText(/Zuletzt gesichert: /)).toBeVisible();
});
