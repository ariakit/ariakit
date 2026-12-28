import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ id, test }) => {
  test("follows the route of a clicked tab", async ({ page }) => {
    await test
      .expect(page.getByRole("tabpanel", { name: "index.html" }))
      .toBeVisible();
    await page.getByRole("tab", { name: "styles.css" }).click();
    await test.expect(page).toHaveURL(new RegExp(`/${id}/styles$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "styles.css" }))
      .toContainText("font-size: 2rem;");
    await test
      .expect(page.getByRole("tab", { name: "styles.css" }))
      .toBeFocused();
  });

  test("moves with the arrow keys and follows the link on Enter", async ({
    page,
  }) => {
    await page.getByRole("tab", { name: "index.html" }).press("ArrowRight");
    await test
      .expect(page.getByRole("tab", { name: "styles.css" }))
      .toBeFocused();
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "index.html" }))
      .toBeVisible();

    await page.keyboard.press("Enter");
    await test.expect(page).toHaveURL(new RegExp(`/${id}/styles$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "styles.css" }))
      .toBeVisible();
    await test
      .expect(page.getByRole("tab", { name: "styles.css" }))
      .toBeFocused();
  });

  test("adds one history entry for each selected tab", async ({ page }) => {
    await page.getByRole("tab", { name: "styles.css" }).click();
    await test
      .expect(page.getByRole("tabpanel", { name: "styles.css" }))
      .toBeVisible();
    await page.getByRole("tab", { name: "script.js" }).click();
    await test
      .expect(page.getByRole("tabpanel", { name: "script.js" }))
      .toBeVisible();
    await page.goBack();
    await test
      .expect(page.getByRole("tabpanel", { name: "styles.css" }))
      .toContainText("font-size: 2rem;");
    await page.goBack();
    await test
      .expect(page.getByRole("tabpanel", { name: "index.html" }))
      .toContainText("Weekend market");
    await page.goForward();
    await test
      .expect(page.getByRole("tabpanel", { name: "styles.css" }))
      .toContainText("font-size: 2rem;");
  });

  test("shows the selected tab after a reload", async ({ page }) => {
    await page.getByRole("tab", { name: "script.js" }).click();
    await test
      .expect(page.getByRole("tabpanel", { name: "script.js" }))
      .toBeVisible();
    await page.reload();
    await test
      .expect(page.getByRole("tab", { name: "script.js" }))
      .toHaveAttribute("aria-selected", "true");
    await test
      .expect(page.getByRole("tabpanel", { name: "script.js" }))
      .toContainText("document.links");
  });
});
