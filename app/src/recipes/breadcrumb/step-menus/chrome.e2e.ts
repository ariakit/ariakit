import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("follows the page when going back", async ({ page }) => {
    await page
      .getByRole("combobox", { name: "Switch section", exact: true })
      .click();
    await page.getByRole("option", { name: "Areas", exact: true }).click();
    await test
      .expect(page.getByRole("navigation", { name: "Breadcrumb", exact: true }))
      .toContainText("Areas");
    await page.goBack();
    await test
      .expect(page.getByRole("navigation", { name: "Breadcrumb", exact: true }))
      .toContainText("Projects");
  });

  test("keeps the step when a link opens in a new tab", async ({
    context,
    page,
  }) => {
    await page
      .getByRole("combobox", { name: "Switch section", exact: true })
      .click();
    const newPage = context.waitForEvent("page");
    await page
      .getByRole("option", { name: "Areas", exact: true })
      .click({ modifiers: ["ControlOrMeta"] });
    await newPage;
    await test
      .expect(page.getByRole("navigation", { name: "Breadcrumb", exact: true }))
      .toContainText("Projects");
    await test.expect(page).not.toHaveURL(/#areas$/);
  });
});
