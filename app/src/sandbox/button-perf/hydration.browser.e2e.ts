import { test } from "#app/test-utils/fixtures.ts";
import { withFramework } from "#app/test-utils/preview.ts";

test.beforeEach(async ({ page }) => {
  // Mark the actual server node before the island hydrates. A client render can
  // recover from mismatched hydration keys and still pass a click test.
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const checkbox = document.querySelector("astro-island[ssr] #select-all");
      if (!checkbox) return;
      observer.disconnect();
      Object.assign(checkbox, { serverRendered: true });
    });
    observer.observe(document, { childList: true, subtree: true });
  });
});

withFramework(import.meta.dirname, async ({ test }) => {
  test("hydrates the server-rendered select-all checkbox", async ({ page }) => {
    const checkbox = page.getByRole("checkbox", { name: "Select all files" });
    await test.expect(checkbox).toHaveJSProperty("serverRendered", true);
    await checkbox.click();
    await test.expect(page.getByRole("status")).toHaveText("300");
    await test
      .expect(page.getByRole("checkbox", { name: "File 300" }))
      .toBeChecked();
  });
});
