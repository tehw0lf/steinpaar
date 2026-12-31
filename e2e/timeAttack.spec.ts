import type { Page } from "@playwright/test";
import { TIME_ATTACK_CLOCK } from "../src/lib/progression/timeAttack.ts";
import { almostWon, counter, load, openModes, resume, saveData, savedGame } from "./helpers.ts";
import { expect, test } from "./test.ts";

const mode = { type: "timeAttack", layoutId: "pagode" } as const;
const open = (page: Page) => page.getByRole("button", { name: "Zeitangriff" });

/** 36 Sterne: Kapitel 3 ist offen. */
const levels = Object.fromEntries(
  Array.from({ length: 12 }, (_, i) => [
    `${i < 10 ? 1 : 2}-${(i % 10) + 1}`,
    { stars: 3 as const, clears: 1, bestScore: 0 },
  ]),
);

test("der Zeitangriff ist erst ab Kapitel 3 offen", async ({ page }) => {
  await page.goto("/");
  await openModes(page);
  await expect(open(page)).toBeDisabled();
  await expect(open(page)).toContainText("ab Kapitel 3");
});

test("Brett wählen und los: Die Zeit läuft rückwärts", async ({ page }) => {
  await load(page, saveData(null, { levels, timeAttack: { pagode: 65_000 } }));
  await openModes(page);
  await open(page).click();
  await expect(page.getByText("Start mit 1:30")).toBeVisible();
  await expect(page.locator('[data-layout="pagode"]')).toContainText("Beste 1:05");
  await page.getByRole("button", { name: "Los" }).click();
  await expect(counter(page)).toHaveText("96 Steine");
  await expect(page.locator("header")).toContainText("Zeit · Pagode");
  await expect(page.getByTestId("timer")).toHaveText(/^1:(30|29)$/);
  await expect(page.getByTestId("timer")).toHaveText("1:28");
});

test("läuft die Zeit ab, ist das Spiel verloren", async ({ page }) => {
  const game = savedGame(mode, 3, { elapsed: TIME_ATTACK_CLOCK.startMs - 2000 });
  await resume(page, game, { levels });
  await expect(page.getByTestId("timer")).toHaveText(/^0:0[12]$/);
  await expect(page.getByText("Die Zeit ist abgelaufen.")).toBeVisible();
  await expect(page.getByTestId("timer")).toHaveText("0:00");
  await page.getByRole("button", { name: "Nochmal versuchen" }).click();
  await expect(page.getByTestId("timer")).toHaveText(/^1:(30|29)$/);
});

test("ein Sieg zeigt Restzeit und neue Bestzeit statt Punkten", async ({ page }) => {
  const { game, last } = almostWon(mode);
  await resume(page, game, { levels });
  for (const index of last) await page.locator(`[data-tile="${index}"]`).click();
  await expect(page.getByText("Neue Bestzeit!")).toBeVisible();
  await expect(page.locator(".result")).toContainText("Restzeit");
  await expect(page.locator(".result")).not.toContainText("Punkte");
  await expect(page.locator("[data-stars]")).toHaveCount(0);
});

for (const lang of ["de", "en"]) {
  test(`die Kopfzeile bleibt auch mit Countdown einzeilig (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const all = Object.fromEntries(
      [1, 2, 3].flatMap((c) =>
        Array.from({ length: 10 }, (_, i) => [
          `${c}-${i + 1}`,
          { stars: 3 as const, clears: 1, bestScore: 0 },
        ]),
      ),
    );
    const terraces = savedGame({ type: "timeAttack", layoutId: "terrassen" }, 1);
    await page.addInitScript(
      (l) => localStorage.setItem("steinpaar-settings", JSON.stringify({ lang: l })),
      lang,
    );
    await load(page, saveData(terraces, { levels: all }));
    await page.getByRole("button", { name: lang === "de" ? "Fortsetzen" : "Resume" }).click();
    expect((await page.locator("header p").boundingBox())!.height).toBeLessThan(22);
  });
}
