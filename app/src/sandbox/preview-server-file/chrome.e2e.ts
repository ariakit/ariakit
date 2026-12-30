import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test, id }) => {
  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("prerenders the highlighted file and its caption", async ({
      page,
    }) => {
      await test
        .expect(page.getByRole("figure", { name: "counter.ts" }))
        .toContainText("return count + 1;");
    });
  });

  test("loads a lazy file and resets it when the preview reloads", async ({
    page,
  }) => {
    const button = page.getByRole("button", { name: "Load counter.css" });
    const file = page.getByRole("figure", { name: "counter.css" });
    await button.click();
    await test.expect(file).toContainText("gap: 0.5rem;");
    await test.expect(button).toHaveCount(0);

    await page.evaluate((id) => {
      document.dispatchEvent(
        new CustomEvent("ariakit-preview-reload", { detail: { id } }),
      );
    }, id);
    await test.expect(button).toBeVisible();
    await test.expect(file).toHaveCount(0);
  });
});
