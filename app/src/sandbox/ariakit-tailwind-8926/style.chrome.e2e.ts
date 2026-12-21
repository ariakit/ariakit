import { withFramework } from "#app/test-utils/preview.ts";
import { largestStyleRecalculation } from "#app/test-utils/style.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // A :has() rule of ak-layer that reads the class attribute of its children,
  // such as `.ak-layer:has(> [class*="…"])`, makes Chrome check the layer again
  // on each class change in it. With a :has() rule before a universal selector,
  // such as the empty-state rule of this list, each check restyles the whole
  // list.
  // https://github.com/ariakit/ariakit/issues/8926
  test("restyles only the options that change their class", async ({
    page,
  }) => {
    const list = page.getByRole("listbox", { name: "Commands", exact: true });
    const options = list.getByRole("option");
    const limit = (await options.count()) / 10;
    await list.focus();
    // The first press also settles the styles of the focused list.
    await page.keyboard.press("ArrowDown");
    await test.expect(options.nth(1)).toHaveClass("underline");
    const count = await largestStyleRecalculation(page, async () => {
      await page.keyboard.press("ArrowDown");
      await test.expect(options.nth(2)).toHaveClass("underline");
    });
    // Both options and their labels change, so the trace must have some work.
    test.expect(count).toBeGreaterThan(0);
    test.expect(count).toBeLessThan(limit);
  });
});
