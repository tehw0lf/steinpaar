import { expect, test } from "@playwright/test";
import { CHAPTERS } from "../src/lib/progression/catalog.ts";
import { counter, freePair, resume, savedGame, startFree, tile } from "./helpers.ts";

test("Paar abräumen, neu laden, Stand ist noch da", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await startFree(page);

  // Ein normaler Klick schlägt fehl, wenn der Stein verdeckt wäre
  for (const index of await freePair(page)) await tile(page, index).click();
  await expect(counter(page)).toHaveText("94 Steine");

  await page.reload();
  await expect(counter(page)).toHaveText("94 Steine");
  expect(errors).toEqual([]);
});

test("robots.txt wird ausgeliefert, nicht die App-Seite", async ({ request }) => {
  const response = await request.get("/robots.txt");
  expect(await response.text()).toMatch(/^User-agent: \*/);
});

for (const [width, height] of [
  [412, 839],
  [360, 740],
]) {
  for (const chapter of CHAPTERS) {
    test(`${chapter.layoutId} passt samt Hilfen auf ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await resume(page, savedGame({ type: "campaign", id: `${chapter.number}-1` }, 1));
      const toolbar = (await page.getByRole("toolbar").boundingBox())!;
      expect(toolbar.y + toolbar.height).toBeLessThanOrEqual(height);
      const boxes = await page
        .locator("[data-tile]")
        .evaluateAll((tiles) => tiles.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
      for (const box of boxes) {
        expect(box.width).toBeGreaterThanOrEqual(40);
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(width);
        expect(box.bottom).toBeLessThanOrEqual(toolbar.y);
      }
    });
  }
}

test("die App läuft offline", async ({ page, context }) => {
  await startFree(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(counter(page)).toHaveText("96 Steine");
});
