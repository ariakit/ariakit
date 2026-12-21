import { withFramework } from "#app/test-utils/preview.ts";

// Without JavaScript, the page keeps the server markup, before titles register
// their ids.
withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ javaScriptEnabled: false });

  test("names the code with a title that has an id of its own before hydration", async ({
    page,
  }) => {
    await test
      .expect(page.getByRole("region", { name: "config.ts", exact: true }))
      .toBeVisible();
    await test
      .expect(page.getByRole("button", { name: "Copy config.ts", exact: true }))
      .toBeVisible();
  });

  test("doesn't refer to a missing title before hydration", async ({
    page,
  }) => {
    // Only the block with a title part is a region.
    await test.expect(page.getByRole("region")).toHaveCount(1);
    const missing = await page.evaluate(() =>
      [...document.querySelectorAll("[aria-labelledby]")].flatMap((element) =>
        (element.getAttribute("aria-labelledby") ?? "")
          .split(" ")
          .filter((id) => !document.getElementById(id)),
      ),
    );
    test.expect(missing).toEqual([]);
  });
});
