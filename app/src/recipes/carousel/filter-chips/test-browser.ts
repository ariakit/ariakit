import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8757
  test("moves focus from the page to the first chip", async ({ q, page }) => {
    const row = page
      .locator("label", { has: q.checkbox("Design") })
      .locator("..");
    // Firefox makes the row a tab stop only while it can scroll.
    await test.expect
      .poll(() => row.evaluate((node) => node.scrollWidth > node.clientWidth))
      .toBe(true);
    await page.keyboard.press("Tab");
    await test.expect(q.checkbox("Design")).toBeFocused();
  });

  // https://github.com/ariakit/ariakit/issues/8757
  test("keeps focus off the row after a press between chips", async ({
    q,
    page,
  }) => {
    const first = page.locator("label", { has: q.checkbox("Design") });
    const second = page.locator("label", { has: q.checkbox("Engineering") });
    const row = first.locator("..");
    const rowBox = await row.boundingBox();
    const firstBox = await first.boundingBox();
    const secondBox = await second.boundingBox();
    if (!rowBox || !firstBox || !secondBox) {
      throw new Error("The row has no box");
    }
    const firstEnd = firstBox.x + firstBox.width;
    test.expect(secondBox.x - firstEnd).toBeGreaterThan(2);
    await row.click({
      position: {
        x: (firstEnd + secondBox.x) / 2 - rowBox.x,
        y: firstBox.y + firstBox.height / 2 - rowBox.y,
      },
    });
    await test.expect(row).not.toBeFocused();
    await test.expect(q.checkbox("Design")).not.toBeChecked();
  });
});
