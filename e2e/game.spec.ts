import { expect, test } from "@playwright/test";
import { almostWon, load, startGame, stuck, tile } from "./helpers.ts";

test("kein Stein verrät, ob er frei ist", async ({ page }) => {
  await startGame(page, "Leicht");
  const looks = await page.locator("[data-tile]").evaluateAll((tiles) =>
    tiles.map((el) => {
      const style = getComputedStyle(el);
      return `${style.filter}|${style.opacity}|${style.backgroundColor}`;
    }),
  );
  expect(new Set(looks).size).toBe(1);
  await expect(page.getByRole("button", { name: /blockiert/ })).toHaveCount(0);
});

test("Hinweis, Zurück und Lupe verbrauchen ihr Budget", async ({ page }) => {
  await startGame(page);
  const help = (name: string) => page.locator(`[data-help="${name}"]`);
  await expect(help("undo")).toBeDisabled();

  await help("hint").click();
  await expect(help("hint")).toHaveAccessibleName("Hinweis, noch 1");
  const hinted = await page
    .locator("[data-hinted]")
    .evaluateAll((tiles) => tiles.map((el) => el.getAttribute("data-tile")!));
  expect(hinted).toHaveLength(2);
  for (const index of hinted) await tile(page, index).click();
  await expect(page.getByTestId("tiles-left")).toHaveText("94 Steine");

  await help("undo").click();
  await expect(page.getByTestId("tiles-left")).toHaveText("96 Steine");
  await expect(help("undo")).toHaveAccessibleName("Zurück, noch 2");

  await help("peek").click();
  await expect(page.getByRole("status")).toContainText("unter den du schauen willst");
  // der oberste Stein hat die höchste Zeichenreihenfolge
  const top = await page.locator("[data-tile]").evaluateAll(
    (tiles) =>
      tiles
        .map((el) => [Number((el as HTMLElement).style.zIndex), el.getAttribute("data-tile")!] as const)
        .sort((a, b) => b[0] - a[0])[0][1],
  );
  await tile(page, top).click();
  await expect(page.getByTestId("reveal").getByRole("listitem")).toHaveCount(6);
  await expect(help("peek")).toHaveAccessibleName("Lupe, noch 1");
  await expect(page.getByTestId("reveal")).toBeHidden({ timeout: 5000 });
});

test("die Zeit läuft und steht bei offener Stufenauswahl", async ({ page }) => {
  await page.clock.install();
  await startGame(page);
  const timer = page.getByTestId("timer");
  await page.clock.runFor(3000);
  await expect(timer).toHaveText("0:03");
  await page.getByRole("button", { name: "Neues Spiel" }).click();
  await page.clock.runFor(60_000);
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await expect(timer).toHaveText("0:03");
});

test("Sackgasse, Aufgeben, Niederlage und Wiederholung", async ({ page }) => {
  const { save, left } = stuck();
  await load(page, save);
  await expect(page.getByRole("heading", { name: "Keine Züge mehr" })).toBeVisible();
  await expect(page.locator('[data-help="hint"]')).toBeDisabled();
  await expect(page.locator('[data-help="undo"]')).toBeEnabled();

  await page.getByRole("button", { name: "Aufgeben" }).click();
  await expect(page.getByRole("heading", { name: "Verloren" })).toBeVisible();
  await expect(page.locator("[data-tile]")).toHaveCount(left);
  await expect(page.getByRole("toolbar")).toHaveCount(0);

  await page.getByRole("button", { name: "Nochmal versuchen" }).click();
  await expect(page.getByTestId("tiles-left")).toHaveText("96 Steine");
});

test("Sieg zeigt Sterne und Punkte", async ({ page }) => {
  const { save, last } = almostWon();
  await load(page, save);
  for (const index of last) await tile(page, index).click();
  await expect(page.getByRole("heading", { name: "Abgeräumt!" })).toBeVisible();
  await expect(page.getByRole("img", { name: "3 von 3 Sternen" })).toBeVisible();
  await page.getByRole("region", { name: "Abgeräumt!" }).getByRole("button").click();
  await expect(page.getByRole("heading", { name: "Stufe wählen" })).toBeVisible();
});
