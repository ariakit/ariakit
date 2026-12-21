import { withFramework } from "#app/test-utils/preview.ts";

// A phone has no fine pointer. Rows scroll by touch, and a classic carousel
// keeps its controls, as the carousel pattern needs on every device.
withFramework(import.meta.dirname, async ({ test }) => {
  test("hides the row buttons without a fine pointer", async ({ page }) => {
    const box = page.getByRole("article", { name: "Filter row", exact: true });
    const row = box.getByRole("toolbar", { name: "Filters", exact: true });
    // The row overflows, so only the pointer keeps the buttons hidden.
    await test.expect
      .poll(() => row.evaluate((node) => node.scrollWidth > node.clientWidth))
      .toBe(true);
    await test
      .expect(
        box.getByRole("button", {
          name: "Scroll forward",
          exact: true,
          includeHidden: true,
        }),
      )
      .toBeHidden();
    await test
      .expect(
        box.getByRole("button", {
          name: "Scroll backward",
          exact: true,
          includeHidden: true,
        }),
      )
      .toBeHidden();
  });

  // A tap sends its mousedown after the finger lifts, before the focus, and a
  // text field that a tap focuses matches :focus-visible.
  test("focuses a field with a tap without scrolling the row", async ({
    page,
  }) => {
    const box = page.getByRole("article", {
      name: "Row with fields",
      exact: true,
    });
    const viewport = box.getByRole("group", { name: "Fields", exact: true });
    const field = box.getByRole("textbox", { name: "Company", exact: true });
    const getScrollLeft = () => viewport.evaluate((node) => node.scrollLeft);
    // A phone shows only the first fields, so the row scrolls, as a swipe
    // would, until the start of the field shows just before the end fade.
    await viewport.evaluate((node) => {
      const item = node.querySelector("[aria-label='Company']");
      if (!item) return;
      const box = node.getBoundingClientRect();
      const offset = item.getBoundingClientRect().left - box.left;
      node.scrollBy({
        left: offset - (node.clientWidth - 48),
        behavior: "instant",
      });
    });
    const scrollLeft = await getScrollLeft();
    test.expect(scrollLeft).toBeGreaterThan(0);
    await field.tap({ position: { x: 8, y: 8 } });
    await test.expect(field).toBeFocused();
    test.expect(await getScrollLeft()).toBe(scrollLeft);
  });

  test("shows the slide buttons on every device", async ({ page }) => {
    const box = page.getByRole("article", { name: "Slides", exact: true });
    await test
      .expect(box.getByRole("button", { name: "Previous slide", exact: true }))
      .toBeVisible();
    await test
      .expect(box.getByRole("button", { name: "Next slide", exact: true }))
      .toBeVisible();
  });
});
