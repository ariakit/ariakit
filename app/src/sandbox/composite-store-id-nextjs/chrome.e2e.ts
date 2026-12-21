import { gotoAndSettle, withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/7986
  test("prerenders and hydrates composite-derived stores", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") {
        errors.push(message.text());
      }
    });
    page.on("pageerror", (error) => errors.push(error.message));

    // Re-navigate with listeners attached to capture prerender and hydration
    // errors.
    await gotoAndSettle(page, page.url());

    await page.getByRole("tab", { name: "Activity", exact: true }).click();
    await test
      .expect(page.getByRole("tabpanel", { name: "Activity", exact: true }))
      .toHaveText("Recent changes");
    await page.getByRole("tab", { name: "Details", exact: true }).click();
    await test
      .expect(page.getByRole("tabpanel", { name: "Details", exact: true }))
      .toHaveText("Report details");
    await page.getByRole("button", { name: "Bold", exact: true }).click();
    await test
      .expect(page.getByRole("button", { name: "Bold", exact: true }))
      .toBeFocused();
    await page.getByRole("button", { name: "Actions", exact: true }).click();
    await test
      .expect(page.getByRole("menuitem", { name: "Rename", exact: true }))
      .toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("menuitem", { name: "File", exact: true }).click();
    await test
      .expect(page.getByRole("menuitem", { name: "New file", exact: true }))
      .toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "List", exact: true }).click();
    await test
      .expect(page.getByRole("button", { name: "List", exact: true }))
      .toBeFocused();
    await test
      .expect(
        page.getByText("Workspace store: workspace-store", { exact: true }),
      )
      .toBeVisible();
    await test
      .expect(page.getByText("Command store: command-store", { exact: true }))
      .toBeVisible();
    test.expect(errors).toEqual([]);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    // https://github.com/ariakit/ariakit/issues/7986
    test("prerenders the IDs of synchronized stores", async ({ page }) => {
      await test
        .expect(page.getByRole("tabpanel", { name: "Overview", exact: true }))
        .toHaveText("Project details");
      await test
        .expect(
          page.getByText("Workspace store: workspace-store", { exact: true }),
        )
        .toBeVisible();
      await test
        .expect(page.getByText("Command store: command-store", { exact: true }))
        .toBeVisible();
    });
  });
});
