import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "./test.ts";
import { counter, load, openModes, openSettings, saveData, savedGame } from "./helpers.ts";
import { serveBuild } from "./server.ts";

test("Lizenzhinweise nennen Svelte und jedes Workbox-Paket des Builds", async ({ request }) => {
  const response = await request.get("/licenses.txt");
  expect(response.headers()["content-type"]).toContain("text/plain");
  const text = await response.text();
  expect(text).toMatch(/## svelte - [\d.]+ \(MIT\)/);
  expect(text).toMatch(/## workbox-window - /);

  const runtime = readdirSync("dist").find((file) => /^workbox-.*\.js$/.test(file))!;
  const used = new Set(
    [...readFileSync(`dist/${runtime}`, "utf8").matchAll(/workbox:([a-z-]+):/g)].map((m) => m[1]),
  );
  expect(used.size).toBeGreaterThan(0);
  for (const name of used) expect(text).toContain(`## workbox-${name} - `);
});

test("der Link in den Einstellungen zeigt die Lizenzen auch offline", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await openSettings(page);
  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: "Lizenzen" }).click();
  await expect((await opened).locator("body")).toContainText("workbox-core");
});

test("die Verknüpfung „Fortsetzen“ öffnet die laufende Partie", async ({ page }) => {
  await load(page, saveData(savedGame({ type: "free", level: "medium", layoutId: "pagode" }, 1)));
  await page.goto("/?continue");
  await expect(counter(page)).toHaveText("96 Steine");
  expect(new URL(page.url()).search).toBe("");
  await page.goBack();
  await expect(page.getByRole("button", { name: "Fortsetzen" })).toBeVisible();
});

test("ohne laufende Partie führt „Fortsetzen“ zum Start", async ({ page }) => {
  await page.goto("/?continue");
  await expect(page.getByRole("button", { name: /^Spielen/ })).toBeVisible();
});

test("Manifest mit ID, Verknüpfung und Screenshots in den genannten Größen", async ({ request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.id).toBe("/");
  expect(manifest.categories).toEqual(["games"]);
  expect(manifest.shortcuts.map((s: { url: string }) => s.url)).toEqual(["/?continue", "/?daily"]);
  expect(manifest.screenshots.length).toBeGreaterThanOrEqual(2);
  for (const shot of manifest.screenshots) {
    const image = await (await request.get(`/${shot.src}`)).body();
    // Breite und Höhe stehen im IHDR-Block der PNG-Datei
    expect(`${image.readUInt32BE(16)}x${image.readUInt32BE(20)}`).toBe(shot.sizes);
  }
});

test("eine neue Version wird angeboten und erst auf Wunsch geladen", async ({ page }) => {
  const server = await serveBuild();
  try {
    await page.goto(server.url);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // Erst eine vom Service Worker gesteuerte Seite erkennt eine neue Version
    await page.reload();
    await openModes(page);
    await page.getByRole("button", { name: "Freies Spiel" }).click();
    await page.getByRole("button", { name: "Mittel" }).click();

    server.publish();
    await page.evaluate(async () => {
      (window as unknown as { marker: boolean }).marker = true;
      await (await navigator.serviceWorker.getRegistration())!.update();
    });
    const menu = page.getByRole("button", { name: "Menü" });
    await expect(menu).toHaveAccessibleDescription(/Neue Version/);
    await expect(counter(page)).toHaveText("96 Steine");
    expect(await page.evaluate(() => "marker" in window)).toBe(true);

    await menu.click();
    await page.getByRole("button", { name: "Neu laden" }).click();
    await page.waitForFunction(() => !("marker" in window));
    await expect(page.getByRole("button", { name: "Fortsetzen" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Neu laden" })).toHaveCount(0);
  } finally {
    server.close();
  }
});
