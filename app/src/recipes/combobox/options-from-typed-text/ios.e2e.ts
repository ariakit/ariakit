import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // Safari drops a selection that starts before the end of the tap.
  test("replaces the time after a tap, and takes the tapped one", async ({
    page,
  }) => {
    const start = page.getByRole("combobox", { name: "Start" });
    await start.tap();
    await page.keyboard.type("9");
    await expect(page.getByRole("option", { name: "9:00 AM" })).toBeVisible();
    await page.getByRole("option", { name: "9:00 PM" }).tap();
    await expect(start).toHaveValue("9:00 PM");
  });
});
