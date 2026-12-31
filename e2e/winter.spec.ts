import { almostWon, help, openSettings, resume, savedGame, startFree, tile } from "./helpers.ts";
import { CHAPTERS } from "../src/lib/progression/catalog.ts";
import { expect, test } from "./test.ts";

const season = (page: { locator: (s: string) => { getAttribute: (n: string) => Promise<string | null> } }) =>
  page.locator("html").getAttribute("data-season");

test("außerhalb der Weihnachtszeit gibt es weder Design noch Schalter", async ({ page }) => {
  await page.goto("/");
  expect(await season(page)).toBeNull();
  await openSettings(page);
  await expect(page.getByRole("button", { name: /Töne/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Weihnachtsdesign" })).toHaveCount(0);
  await expect(page.getByTestId("snow")).toHaveCount(0);
});

test.describe("im Advent", () => {
  test.use({ today: "2026-11-29T00:05:00" });

  test("das Design erscheint von selbst und lässt sich dauerhaft abschalten", async ({ page }) => {
    await page.goto("/");
    expect(await season(page)).toBe("winter");
    await expect(page.getByTestId("snow")).toBeAttached();
    await expect(page.getByTestId("garland")).toBeVisible();
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#dce9f7");

    await openSettings(page);
    const toggle = page.getByRole("button", { name: "Weihnachtsdesign" });
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.click();
    expect(await season(page)).toBeNull();
    await expect(page.getByTestId("snow")).toHaveCount(0);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#1f6f5c");

    await page.reload();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(await season(page)).toBeNull();
  });

  test("der Schnee liegt hinter dem Spiel und fängt keine Tipps ab", async ({ page }) => {
    await startFree(page);
    await expect(page.getByTestId("snow")).toHaveCSS("z-index", "-1");
    await expect(page.getByTestId("snow")).toHaveCSS("pointer-events", "none");
    await help(page, "hint").click();
    for (const index of await page
      .locator("[data-hinted]")
      .evaluateAll((tiles) => tiles.map((el) => el.getAttribute("data-tile")!))) {
      await tile(page, index).click();
    }
    await expect(page.getByTestId("tiles-left")).toHaveText("94 Steine");
  });

  test("ein Sieg löst einen kurzen Schauer aus, aber nicht nach dem Neuladen", async ({ page }) => {
    const { game, last } = almostWon({ type: "free", level: "medium", layoutId: "pagode" });
    await resume(page, game);
    for (const index of last) await tile(page, index).click();
    await expect(page.getByTestId("celebration")).toBeAttached();
    await expect(page.getByTestId("celebration")).toHaveCount(0, { timeout: 6000 });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Abgeräumt!" })).toBeVisible();
    await expect(page.getByTestId("celebration")).toHaveCount(0);
  });

  test("bei reduzierter Bewegung fällt kein Schnee", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByTestId("snow")).toBeHidden();
    await expect(page.getByTestId("garland")).toBeVisible();
  });

  test("auch mit Lichterkette passt das höchste Brett auf ein kleines Handy", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await resume(page, savedGame({ type: "campaign", id: `${CHAPTERS.length}-1` }, 1));
    const toolbar = (await page.getByRole("toolbar").boundingBox())!;
    const boxes = await page
      .locator("[data-tile]")
      .evaluateAll((tiles) => tiles.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    for (const box of boxes) {
      expect(box.width).toBeGreaterThanOrEqual(40);
      expect(box.bottom).toBeLessThanOrEqual(toolbar.y);
    }
  });
});
