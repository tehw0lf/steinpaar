import type { Page } from "@playwright/test";
import { counter, freePair, openSettings, startFree, tile, toStart } from "./helpers.ts";
import { expect, test } from "./test.ts";

const toggle = (page: Page) => page.getByRole("button", { name: "Töne und Vibration" });

/** zählt, was die App an das Gerät schickt */
const listen = (page: Page) =>
  page.addInitScript(() => {
    const heard = { tones: 0, buzzes: 0 };
    Object.assign(window, { heard });
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      heard.tones++;
      return create.call(this);
    };
    navigator.vibrate = () => (heard.buzzes++, true);
  });

const heard = (page: Page) =>
  page.evaluate(() => (window as unknown as { heard: { tones: number; buzzes: number } }).heard);

async function clearPair(page: Page) {
  for (const index of await freePair(page)) await tile(page, index).click();
  await expect(counter(page)).toHaveText("94 Steine");
}

test("ein Paar klingt und vibriert", async ({ page }) => {
  await listen(page);
  await startFree(page);
  expect(await heard(page)).toEqual({ tones: 0, buzzes: 0 });
  await clearPair(page);
  expect(await heard(page)).toEqual({ tones: 2, buzzes: 1 });
});

test("abgeschaltet bleibt es still, auch nach dem Neuladen", async ({ page }) => {
  await listen(page);
  await page.goto("/");
  await openSettings(page);
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  await toggle(page).click();
  await page.reload();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  await toStart(page);
  await startFree(page);
  await clearPair(page);
  expect(await heard(page)).toEqual({ tones: 0, buzzes: 0 });
});

test("ohne Audio und Vibration läuft das Spiel ohne Fehler", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.assign(window, { AudioContext: undefined });
    Object.assign(Navigator.prototype, { vibrate: undefined });
  });
  await startFree(page);
  await clearPair(page);
  expect(errors).toEqual([]);
});
