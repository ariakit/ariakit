import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/7633
  test("click on the menu button opens the menu", async ({ page }) => {
    await page.getByRole("button", { name: "Actions", exact: true }).click();
    await test
      .expect(page.getByRole("menu", { name: "Actions", exact: true }))
      .toBeVisible();
    await test
      .expect(page.getByRole("button", { name: "Actions", exact: true }))
      .toHaveAttribute("aria-expanded", "true");
    await test
      .expect(page.getByRole("menuitem", { name: "Edit", exact: true }))
      .toBeVisible();
  });
});
