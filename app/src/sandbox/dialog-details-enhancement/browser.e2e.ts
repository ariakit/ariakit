import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("show before JavaScript enhancement", async ({ page }) => {
    await page.addInitScript(() => {
      window.addEventListener("load", () => {
        const details = document.querySelector<HTMLDetailsElement>("details");
        if (details) {
          details.open = true;
        }
      });
    });
    await page.reload();
    await expect(
      page.getByRole("dialog", { name: "Success", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "OK", exact: true }),
    ).toBeFocused();
  });
});
