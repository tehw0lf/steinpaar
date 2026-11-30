import { expect, SUMMER, test } from "./test.ts";
import { almostWon, counter, help, resume, startFree, stuck, tile } from "./helpers.ts";

test("kein Stein verrät, ob er frei ist", async ({ page }) => {
  await startFree(page, "Leicht");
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
  await startFree(page);
  await expect(help(page, "undo")).toBeDisabled();

  await help(page, "hint").click();
  await expect(help(page, "hint")).toHaveAccessibleName("Hinweis, noch 1");
  const hinted = await page
    .locator("[data-hinted]")
    .evaluateAll((tiles) => tiles.map((el) => el.getAttribute("data-tile")!));
  expect(hinted).toHaveLength(2);
  for (const index of hinted) await tile(page, index).click();
  await expect(counter(page)).toHaveText("94 Steine");

  await help(page, "undo").click();
  await expect(counter(page)).toHaveText("96 Steine");
  await expect(help(page, "undo")).toHaveAccessibleName("Zurück, noch 2");

  await help(page, "peek").click();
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
  await expect(help(page, "peek")).toHaveAccessibleName("Lupe, noch 1");
  await expect(page.getByTestId("reveal")).toBeHidden({ timeout: 5000 });
});

test.describe("Spielzeit", () => {
  test.use({ today: null });

  test("die Zeit läuft und steht auf der Karte", async ({ page }) => {
    await page.clock.install({ time: new Date(SUMMER) });
    await startFree(page);
    const timer = page.getByTestId("timer");
    await page.clock.runFor(3000);
    await expect(timer).toHaveText("0:03");
    await page.getByRole("button", { name: "Karte" }).click();
    await page.clock.runFor(60_000);
    await page.getByRole("button", { name: "Fortsetzen" }).click();
    await expect(timer).toHaveText("0:03");
  });
});

test("Sackgasse, Aufgeben, Niederlage und Wiederholung", async ({ page }) => {
  const { game, left } = stuck();
  await resume(page, game);
  await expect(page.getByRole("heading", { name: "Keine Züge mehr" })).toBeVisible();
  await expect(help(page, "hint")).toBeDisabled();
  await expect(help(page, "undo")).toBeEnabled();

  await page.getByRole("button", { name: "Aufgeben" }).click();
  await expect(page.getByRole("heading", { name: "Verloren" })).toBeVisible();
  await expect(page.locator("[data-tile]")).toHaveCount(left);
  await expect(page.getByRole("toolbar")).toHaveCount(0);

  await page.getByRole("button", { name: "Nochmal versuchen" }).click();
  await expect(counter(page)).toHaveText("96 Steine");
});

test("freies Spiel: Sieg zeigt Sterne, aber keine XP", async ({ page }) => {
  const { game, last } = almostWon({ type: "free", level: "medium", layoutId: "pagode" });
  await resume(page, game);
  for (const index of last) await tile(page, index).click();
  await expect(page.getByRole("heading", { name: "Abgeräumt!" })).toBeVisible();
  await expect(page.getByRole("img", { name: "3 von 3 Sternen" })).toBeVisible();
  await expect(page.getByText(/XP/)).toHaveCount(0);
  await page.getByRole("button", { name: "Neue Verteilung" }).click();
  await expect(counter(page)).toHaveText("96 Steine");
});
