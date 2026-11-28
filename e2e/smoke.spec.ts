import { expect, test } from "@playwright/test";
import { freePair, startGame, tile } from "./helpers.ts";

test("Paar abräumen, neu laden, Stand ist noch da", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await startGame(page);
  const counter = page.getByTestId("tiles-left");

  // Ein normaler Klick schlägt fehl, wenn der Stein verdeckt wäre
  for (const index of await freePair(page)) await tile(page, index).click();
  await expect(counter).toHaveText("94 Steine");

  await page.reload();
  await expect(counter).toHaveText("94 Steine");
  expect(errors).toEqual([]);
});

test("robots.txt wird ausgeliefert, nicht die App-Seite", async ({ request }) => {
  const response = await request.get("/robots.txt");
  expect(await response.text()).toMatch(/^User-agent: \*/);
});

for (const width of [412, 360]) {
  test(`Brett und Hilfen passen auf ${width} px Breite`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 412 ? 839 : 740 });
    await startGame(page);
    const toolbar = (await page.getByRole("toolbar").boundingBox())!;
    expect(toolbar.y + toolbar.height).toBeLessThanOrEqual(page.viewportSize()!.height);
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

test("die App läuft offline", async ({ page, context }) => {
  await startGame(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId("tiles-left")).toHaveText("96 Steine");
});
