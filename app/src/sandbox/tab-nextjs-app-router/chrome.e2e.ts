import { withFramework } from "#app/test-utils/preview.ts";

function getNextjsUrl(pageUrl: string, path: string) {
  return new URL(path, pageUrl).href;
}

withFramework(import.meta.dirname, async ({ id, test }) => {
  test("navigates through links and tabs", async ({ page }) => {
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot", exact: true }))
      .toBeVisible();
    await page.getByRole("link", { name: "latest posts", exact: true }).click();
    await test.expect(page).toHaveURL(new RegExp(`/${id}/new$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "New", exact: true }))
      .toBeVisible();
    await page
      .getByRole("link", { name: "trending posts", exact: true })
      .click();
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot", exact: true }))
      .toBeVisible();

    await page.getByRole("tab", { name: "New", exact: true }).click();
    await test.expect(page).toHaveURL(new RegExp(`/${id}/new$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "New", exact: true }))
      .toBeVisible();
    await test
      .expect(page.getByRole("tab", { name: "New", exact: true }))
      .toBeFocused();
    await page.getByRole("tab", { name: "Hot", exact: true }).click();
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot", exact: true }))
      .toBeVisible();
    await test
      .expect(page.getByRole("tab", { name: "Hot", exact: true }))
      .toBeFocused();
  });

  test("selects route-backed tabs manually with Enter", async ({ page }) => {
    await page
      .getByRole("checkbox", { name: "Manual activation", exact: true })
      .click();
    await page
      .getByRole("tab", { name: "Hot", exact: true })
      .press("ArrowRight");
    await test
      .expect(page.getByRole("tab", { name: "New", exact: true }))
      .toBeFocused();
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot", exact: true }))
      .toBeVisible();
    await page.keyboard.press("Enter");
    await test.expect(page).toHaveURL(new RegExp(`/${id}/new$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "New", exact: true }))
      .toBeVisible();
  });

  test("selects route-backed tabs manually with Space", async ({ page }) => {
    await page.goto(getNextjsUrl(page.url(), `/${id}/new`));
    await page
      .getByRole("checkbox", { name: "Manual activation", exact: true })
      .click();
    await page
      .getByRole("tab", { name: "New", exact: true })
      .press("ArrowLeft");
    await test
      .expect(page.getByRole("tab", { name: "Hot", exact: true }))
      .toBeFocused();
    await test.expect(page).toHaveURL(new RegExp(`/${id}/new$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "New", exact: true }))
      .toBeVisible();
    await page.keyboard.press("Space");
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot", exact: true }))
      .toBeVisible();
  });

  test("selects route-backed tabs automatically with the keyboard", async ({
    page,
  }) => {
    await page
      .getByRole("tab", { name: "Hot", exact: true })
      .press("ArrowRight");
    await test
      .expect(page.getByRole("tab", { name: "New", exact: true }))
      .toBeFocused();
    await test.expect(page).toHaveURL(new RegExp(`/${id}/new$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "New", exact: true }))
      .toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await test
      .expect(page.getByRole("tab", { name: "Hot", exact: true }))
      .toBeFocused();
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot", exact: true }))
      .toBeVisible();
  });

  test("restores route-backed tabs with browser history", async ({ page }) => {
    await page.goto(getNextjsUrl(page.url(), `/${id}/new`));
    await test
      .expect(page.getByRole("tabpanel", { name: "New", exact: true }))
      .toBeVisible();
    await page.reload();
    await test
      .expect(page.getByRole("tabpanel", { name: "New", exact: true }))
      .toBeVisible();
    await page.goto(getNextjsUrl(page.url(), `/${id}`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot", exact: true }))
      .toBeVisible();
    await page.goBack();
    await test
      .expect(page.getByRole("tabpanel", { name: "New", exact: true }))
      .toBeVisible();
    await page.goForward();
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot", exact: true }))
      .toBeVisible();
  });
});
