import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";
import { markServerNodes } from "#app/test-utils/server-nodes.ts";

markServerNodes("time");

withFramework(import.meta.dirname, async ({ test }) => {
  test("retains the server content of open, pinned and closed popups", async ({
    page,
  }) => {
    const times = page.locator("time");
    await expect(times).toHaveCount(5);
    for (const time of await times.all()) {
      await expect(time).toHaveJSProperty("serverRendered", true);
    }
    await page.getByRole("button", { name: "Refund" }).click();
    const refund = page.getByRole("dialog", { name: "Refund" });
    await expect(refund).toBeVisible();
    await expect(refund.locator("time")).toHaveJSProperty(
      "serverRendered",
      true,
    );
  });
});
