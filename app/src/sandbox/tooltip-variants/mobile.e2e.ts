import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("does not show the label tooltip on tap", async ({ page }) => {
    const tooltip = page.getByRole("tooltip", {
      name: "Bold label",
      exact: true,
    });
    await test.expect(tooltip).not.toBeVisible();
    await page.getByRole("button", { name: "Bold", exact: true }).tap();
    await page.waitForTimeout(600);
    await test.expect(tooltip).not.toBeVisible();
  });
});
