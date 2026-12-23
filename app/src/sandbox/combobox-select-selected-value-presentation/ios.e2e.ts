import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/pull/6832
  test("presents a far selected item with touch real focus", async ({
    page,
  }) => {
    // The search input in the popup also has this text in its name, and it can
    // still be accessible while the popup closes.
    const select = page.getByRole("combobox", {
      name: "Touch filterable fruit",
      exact: true,
    });
    await select.click();
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.scrollTo({ top: 100 }));
    await test.expect.poll(() => page.evaluate(() => window.scrollY)).toBe(100);

    await select.click();

    await test
      .expect(
        page.getByRole("combobox", { name: "Search Touch filterable fruit" }),
      )
      .toBeFocused();
    await test
      .expect(page.getByRole("option", { name: "Watermelon" }))
      .toBeInViewport();
    test.expect(await page.evaluate(() => window.scrollY)).toBe(100);
  });
});
