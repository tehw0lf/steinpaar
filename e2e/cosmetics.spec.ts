import type { Page } from "@playwright/test";
import { almostWon, load, openSettings, resume, saveData, tile } from "./helpers.ts";
import { expect, test } from "./test.ts";

const item = (page: Page, key: string) => page.locator(`[data-look="${key}"]`);
const root = (page: Page) => page.locator("html");
const themeColor = (page: Page) => page.locator('meta[name="theme-color"]');

async function openAppearance(page: Page) {
  // nach einem Neuladen stehen die Einstellungen noch offen
  await openSettings(page);
  await page.locator("summary", { hasText: "Aussehen" }).click();
}

test("ohne Fortschritt ist nur der Standard wählbar, der Rest nennt die Bedingung", async ({ page }) => {
  await page.goto("/");
  await openAppearance(page);
  await expect(item(page, "table:felt")).toHaveAttribute("aria-pressed", "true");
  await expect(item(page, "table:wood")).toBeDisabled();
  await expect(item(page, "table:wood")).toContainText("ab Spielerlevel 3");
  await expect(item(page, "tileBack:sea")).toContainText("30 Sterne in Kapitel 2");
});

test("freigeschaltete Farben gelten sofort und bleiben nach dem Neuladen", async ({ page }) => {
  await load(page, saveData(null, { xp: 500 }));
  await openAppearance(page);
  await item(page, "table:wood").click();
  await item(page, "tileBack:jade").click();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(107, 68, 35)");
  await expect(themeColor(page)).toHaveAttribute("content", "#6b4423");
  await page.reload();
  await expect(root(page)).toHaveAttribute("data-table", "wood");
  await expect(root(page)).toHaveAttribute("data-tile-back", "jade");

  // Ohne den Fortschritt, etwa nach einem Import, gilt wieder der Standard.
  await load(page, saveData(null));
  await expect(root(page)).not.toHaveAttribute("data-table");
  await expect(root(page)).not.toHaveAttribute("data-tile-back");
  await expect(themeColor(page)).toHaveAttribute("content", "#1f6f5c");
});

test("ein Sieg nennt, was er freischaltet", async ({ page }) => {
  const { game, last } = almostWon({ type: "campaign", id: "1-1" });
  await resume(page, game, { xp: 499 });
  for (const index of last) await tile(page, index).click();
  await expect(page.getByText("Neu freigeschaltet: Holz, Jade")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Neu freigeschaltet: Holz, Jade")).toBeVisible();
});

test.describe("im Advent", () => {
  test.use({ today: "2026-12-10T12:00:00" });

  test("der Wintertisch geht vor, die Randfarbe bleibt gewählt", async ({ page }) => {
    await load(page, saveData(null, { xp: 500 }));
    await openAppearance(page);
    await item(page, "table:wood").click();
    await item(page, "tileBack:jade").click();
    await expect(root(page)).not.toHaveAttribute("data-table");
    await expect(page.getByText("bleibt der Wintertisch")).toBeVisible();
    await expect(themeColor(page)).toHaveAttribute("content", "#dce9f7");
    for (const theme of ["light", "dark"]) {
      await expect(root(page)).toHaveAttribute("data-theme", theme);
      const edge = await root(page).evaluate((el) =>
        getComputedStyle(el).getPropertyValue("--tile-edge").trim(),
      );
      expect(edge).toBe("#7fc4a4");
      if (theme === "light") await page.getByRole("button", { name: "Dunkles Design" }).click();
    }
    await page.getByRole("button", { name: "Weihnachtsdesign" }).click();
    await expect(root(page)).toHaveAttribute("data-table", "wood");
  });
});
