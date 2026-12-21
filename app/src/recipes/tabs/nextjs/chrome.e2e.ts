import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ id, test }) => {
  test("follows the route of a clicked tab", async ({ page }) => {
    await test
      .expect(page.getByRole("tabpanel", { name: "Inbox" }))
      .toBeVisible();
    await page.getByRole("tab", { name: "Sent" }).click();
    await test.expect(page).toHaveURL(new RegExp(`/${id}/sent$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Sent" }))
      .toHaveText("You sent two messages today.");
    await test.expect(page.getByRole("tab", { name: "Sent" })).toBeFocused();
  });

  test("moves with the arrow keys and follows the link on Enter", async ({
    page,
  }) => {
    await page.getByRole("tab", { name: "Inbox" }).press("ArrowRight");
    await test.expect(page.getByRole("tab", { name: "Sent" })).toBeFocused();
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Inbox" }))
      .toBeVisible();

    await page.keyboard.press("Enter");
    await test.expect(page).toHaveURL(new RegExp(`/${id}/sent$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Sent" }))
      .toBeVisible();
    await test.expect(page.getByRole("tab", { name: "Sent" })).toBeFocused();
  });

  test("adds one history entry for each selected tab", async ({ page }) => {
    await page.getByRole("tab", { name: "Sent" }).click();
    await test
      .expect(page.getByRole("tabpanel", { name: "Sent" }))
      .toBeVisible();
    await page.getByRole("tab", { name: "Drafts" }).click();
    await test
      .expect(page.getByRole("tabpanel", { name: "Drafts" }))
      .toBeVisible();
    await page.goBack();
    await test
      .expect(page.getByRole("tabpanel", { name: "Sent" }))
      .toBeVisible();
    await page.goBack();
    await test
      .expect(page.getByRole("tabpanel", { name: "Inbox" }))
      .toBeVisible();
    await page.goForward();
    await test
      .expect(page.getByRole("tabpanel", { name: "Sent" }))
      .toBeVisible();
  });

  test("shows the selected tab after a reload", async ({ page }) => {
    await page.getByRole("tab", { name: "Drafts" }).click();
    await test
      .expect(page.getByRole("tabpanel", { name: "Drafts" }))
      .toBeVisible();
    await page.reload();
    await test
      .expect(page.getByRole("tab", { name: "Drafts" }))
      .toHaveAttribute("aria-selected", "true");
    await test
      .expect(page.getByRole("tabpanel", { name: "Drafts" }))
      .toBeVisible();
  });
});
