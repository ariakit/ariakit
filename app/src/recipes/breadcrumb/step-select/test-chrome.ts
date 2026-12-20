import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("follows the page when going back", async ({ page, q }) => {
    await q.combobox("Switch section").click();
    await q.option("Areas").click();
    await test.expect(q.navigation("Breadcrumb")).toContainText("Areas");
    await page.goBack();
    await test.expect(q.navigation("Breadcrumb")).toContainText("Projects");
  });

  test("keeps the step when a link opens in a new tab", async ({
    context,
    page,
    q,
  }) => {
    await q.combobox("Switch section").click();
    const newPage = context.waitForEvent("page");
    await q.option("Areas").click({ modifiers: ["ControlOrMeta"] });
    await newPage;
    await test.expect(q.navigation("Breadcrumb")).toContainText("Projects");
    await test.expect(page).not.toHaveURL(/#areas$/);
  });
});
