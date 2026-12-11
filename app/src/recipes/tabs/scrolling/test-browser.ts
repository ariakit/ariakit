import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8757
  test("moves focus from the page to the selected tab", async ({ q, page }) => {
    const list = q.tablist("Documentation");
    // Firefox makes the strip a tab stop only while it can scroll.
    await test.expect
      .poll(() => list.evaluate((node) => node.scrollWidth > node.clientWidth))
      .toBe(true);
    await page.keyboard.press("Tab");
    await test.expect(q.tab("Overview")).toBeFocused();
    await page.keyboard.press("Tab");
    await test.expect(q.button("Next tabs")).toBeFocused();
  });

  // https://github.com/ariakit/ariakit/issues/8757
  test("keeps focus off the strip after a press on its empty space", async ({
    q,
  }) => {
    const list = q.tablist("Documentation");
    const listBox = await list.boundingBox();
    const tabBox = await q.tab("Overview").boundingBox();
    if (!listBox || !tabBox) throw new Error("The strip has no box");
    // The strip is taller than its tabs, so the space below them is the strip.
    const tabBottom = tabBox.y + tabBox.height - listBox.y;
    test.expect(tabBottom).toBeLessThan(listBox.height - 2);
    await list.click({
      position: { x: tabBox.width / 2, y: (tabBottom + listBox.height) / 2 },
    });
    await test.expect(list).not.toBeFocused();
  });
});
