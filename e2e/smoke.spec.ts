import { expect, test, type Page } from "@playwright/test";
import { matchKey } from "../src/lib/engine/tiles.ts";
import type { Face } from "../src/lib/engine/types.ts";

async function freePair(page: Page): Promise<[string, string]> {
  const free = await page
    .locator('[data-free="true"]')
    .evaluateAll((tiles) =>
      tiles.map((el) => [el.getAttribute("data-tile")!, el.getAttribute("data-face")!]),
    );
  const seen = new Map<string, string>();
  for (const [tile, face] of free) {
    const key = matchKey(face as Face);
    const other = seen.get(key);
    if (other) return [other, tile];
    seen.set(key, tile);
  }
  throw new Error("no free pair on a fresh board");
}

test("Paar abräumen, neu laden, Stand ist noch da", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const counter = page.getByTestId("tiles-left");
  await expect(counter).toHaveText("96 Steine");

  // Ein normaler Klick schlägt fehl, wenn der Stein verdeckt wäre
  for (const tile of await freePair(page)) await page.locator(`[data-tile="${tile}"]`).click();
  await expect(counter).toHaveText("94 Steine");

  await page.reload();
  await expect(counter).toHaveText("94 Steine");
  expect(errors).toEqual([]);
});

test("robots.txt wird ausgeliefert, nicht die App-Seite", async ({ request }) => {
  const response = await request.get("/robots.txt");
  expect(await response.text()).toMatch(/^User-agent: \*/);
});

test("das Brett passt auf den Bildschirm und läuft offline", async ({ page, context }) => {
  await page.goto("/");
  const viewport = page.viewportSize()!;
  const boxes = await page.locator("[data-tile]").evaluateAll((tiles) =>
    tiles.map((el) => el.getBoundingClientRect().toJSON() as DOMRect),
  );
  for (const box of boxes) {
    expect(box.width).toBeGreaterThanOrEqual(40);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(viewport.width);
    expect(box.bottom).toBeLessThanOrEqual(viewport.height);
  }

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId("tiles-left")).toHaveText("96 Steine");
});
