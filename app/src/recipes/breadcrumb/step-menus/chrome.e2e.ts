import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("follows the page when going back", async ({ page }) => {
    await page.getByRole("combobox", { name: "Switch section" }).click();
    await page.getByRole("option", { name: "Areas" }).click();
    await test
      .expect(page.getByRole("navigation", { name: "Breadcrumb" }))
      .toContainText("Areas");
    await page.goBack();
    await test
      .expect(page.getByRole("navigation", { name: "Breadcrumb" }))
      .toContainText("Projects");
  });

  test("keeps the step when a link opens in a new tab", async ({
    context,
    page,
  }) => {
    await page.getByRole("combobox", { name: "Switch section" }).click();
    const newPage = context.waitForEvent("page");
    await page
      .getByRole("option", { name: "Areas" })
      .click({ modifiers: ["ControlOrMeta"] });
    await newPage;
    await test
      .expect(page.getByRole("navigation", { name: "Breadcrumb" }))
      .toContainText("Projects");
    await test.expect(page).not.toHaveURL(/#areas$/);
  });
});
