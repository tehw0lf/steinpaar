import { test as base } from "@playwright/test";

export { expect } from "@playwright/test";

/** außerhalb der Weihnachtszeit, damit die Tests das ganze Jahr gleich laufen */
export const SUMMER = "2026-06-15T12:00:00";

export const test = base.extend<{ today: string | null }>({
  /** `null`: Der Test stellt die Uhr selbst. */
  today: [SUMMER, { option: true }],
  page: async ({ page, today }, use) => {
    if (today) await page.clock.setFixedTime(new Date(today));
    await use(page);
  },
});
