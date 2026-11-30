/**
 * Erzeugt die Screenshots des Manifests aus der laufenden App:
 * `npm run build && npm run preview`, dann
 * `node --experimental-strip-types tools/screenshots.ts`.
 */
import { chromium, devices } from "@playwright/test";
import { almostWon, load, resume, saveData, savedGame } from "../e2e/helpers.ts";
import { SUMMER } from "../e2e/test.ts";
import type { Profile } from "../src/lib/progression/profile.ts";

const baseURL = process.env.BASE_URL ?? "http://localhost:4173";
/** CSS-Pixel mal Faktor ergibt die Größe im Manifest */
const viewport = { width: 360, height: 720 };

const levels: Profile["levels"] = Object.fromEntries(
  Array.from({ length: 7 }, (_, i) => [
    `1-${i + 1}`,
    { stars: i % 3 === 1 ? 2 : 3, clears: 1, bestScore: 1000 },
  ]),
);
const profile: Partial<Profile> = { xp: 900, levels };

const browser = await chromium.launch();
for (const name of ["karte", "brett"] as const) {
  const context = await browser.newContext({
    ...devices["Pixel 7"],
    viewport,
    deviceScaleFactor: 2,
    baseURL,
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(SUMMER));
  if (name === "karte") await load(page, saveData(null, profile));
  else {
    const { game } = almostWon({ type: "campaign", id: "2-4" });
    const started = savedGame(game.mode, game.seed, { actions: game.actions.slice(0, 16) });
    await resume(page, started, profile);
  }
  await page.screenshot({ path: `public/screenshots/${name}.png` });
  await context.close();
}
await browser.close();
