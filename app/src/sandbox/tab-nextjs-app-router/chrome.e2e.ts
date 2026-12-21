import { withFramework } from "#app/test-utils/preview.ts";

function getNextjsUrl(pageUrl: string, path: string) {
  return new URL(path, pageUrl).href;
}

withFramework(import.meta.dirname, async ({ id, test }) => {
  test("navigates through links and tabs", async ({ page }) => {
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot" }))
      .toBeVisible();
    await page.getByRole("link", { name: "latest posts" }).click();
    await test.expect(page).toHaveURL(new RegExp(`/${id}/new$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "New" }))
      .toBeVisible();
    await page.getByRole("link", { name: "trending posts" }).click();
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot" }))
      .toBeVisible();

    await page.getByRole("tab", { name: "New" }).click();
    await test.expect(page).toHaveURL(new RegExp(`/${id}/new$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "New" }))
      .toBeVisible();
    await test.expect(page.getByRole("tab", { name: "New" })).toBeFocused();
    await page.getByRole("tab", { name: "Hot" }).click();
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot" }))
      .toBeVisible();
    await test.expect(page.getByRole("tab", { name: "Hot" })).toBeFocused();
  });

  test("selects route-backed tabs manually with Enter", async ({ page }) => {
    await page.getByRole("checkbox", { name: "Manual activation" }).click();
    await page.getByRole("tab", { name: "Hot" }).press("ArrowRight");
    await test.expect(page.getByRole("tab", { name: "New" })).toBeFocused();
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot" }))
      .toBeVisible();
    await page.keyboard.press("Enter");
    await test.expect(page).toHaveURL(new RegExp(`/${id}/new$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "New" }))
      .toBeVisible();
  });

  test("selects route-backed tabs manually with Space", async ({ page }) => {
    await page.goto(getNextjsUrl(page.url(), `/${id}/new`));
    await page.getByRole("checkbox", { name: "Manual activation" }).click();
    await page.getByRole("tab", { name: "New" }).press("ArrowLeft");
    await test.expect(page.getByRole("tab", { name: "Hot" })).toBeFocused();
    await test.expect(page).toHaveURL(new RegExp(`/${id}/new$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "New" }))
      .toBeVisible();
    await page.keyboard.press("Space");
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot" }))
      .toBeVisible();
  });

  test("selects route-backed tabs automatically with the keyboard", async ({
    page,
  }) => {
    await page.getByRole("tab", { name: "Hot" }).press("ArrowRight");
    await test.expect(page.getByRole("tab", { name: "New" })).toBeFocused();
    await test.expect(page).toHaveURL(new RegExp(`/${id}/new$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "New" }))
      .toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await test.expect(page.getByRole("tab", { name: "Hot" })).toBeFocused();
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot" }))
      .toBeVisible();
  });

  test("restores route-backed tabs with browser history", async ({ page }) => {
    await page.goto(getNextjsUrl(page.url(), `/${id}/new`));
    await test
      .expect(page.getByRole("tabpanel", { name: "New" }))
      .toBeVisible();
    await page.reload();
    await test
      .expect(page.getByRole("tabpanel", { name: "New" }))
      .toBeVisible();
    await page.goto(getNextjsUrl(page.url(), `/${id}`));
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot" }))
      .toBeVisible();
    await page.goBack();
    await test
      .expect(page.getByRole("tabpanel", { name: "New" }))
      .toBeVisible();
    await page.goForward();
    await test
      .expect(page.getByRole("tabpanel", { name: "Hot" }))
      .toBeVisible();
  });
});
