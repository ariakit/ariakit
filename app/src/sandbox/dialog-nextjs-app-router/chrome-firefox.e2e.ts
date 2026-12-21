import { withFramework } from "#app/test-utils/preview.ts";

function getNextjsUrl(pageUrl: string, path: string) {
  return new URL(path, pageUrl).href;
}

withFramework(import.meta.dirname, async ({ id, test }) => {
  test("opens and closes the route-driven dialog", async ({ page }) => {
    await page.getByRole("link", { name: "Login", exact: true }).click();
    await test.expect(page).toHaveURL(new RegExp(`/${id}/login$`));
    await test
      .expect(page.getByRole("dialog", { name: "Login", exact: true }))
      .toBeVisible();
    await test
      .expect(page.getByRole("textbox", { name: "Email", exact: true }))
      .toBeFocused();

    await page.keyboard.press("Escape");
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("dialog", { name: "Login", exact: true }))
      .not.toBeVisible();
    await test
      .expect(page.getByRole("link", { name: "Login", exact: true }))
      .toBeFocused();

    await page.goBack();
    await test
      .expect(page.getByRole("dialog", { name: "Login", exact: true }))
      .toBeVisible();
    await page.mouse.click(1, 1);
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("link", { name: "Login", exact: true }))
      .toBeFocused();
  });

  test("supports direct navigation and browser history", async ({ page }) => {
    await page.goto(getNextjsUrl(page.url(), `/${id}/login`));
    await test
      .expect(page.getByRole("dialog", { name: "Login", exact: true }))
      .toBeVisible();
    await test
      .expect(page.getByRole("textbox", { name: "Email", exact: true }))
      .toBeFocused();

    await page.goBack();
    await test
      .expect(page.getByRole("dialog", { name: "Login", exact: true }))
      .not.toBeVisible();
    await page.goForward();
    await test
      .expect(page.getByRole("dialog", { name: "Login", exact: true }))
      .toBeVisible();
    await page.reload();
    await test
      .expect(page.getByRole("dialog", { name: "Login", exact: true }))
      .toBeVisible();

    await page.keyboard.press("Enter");
    await test.expect(page).toHaveURL(new RegExp(`/${id}$`));
    await test
      .expect(page.getByRole("dialog", { name: "Login", exact: true }))
      .not.toBeVisible();
    await test
      .expect(page.getByRole("link", { name: "Login", exact: true }))
      .toBeFocused();
  });
});
