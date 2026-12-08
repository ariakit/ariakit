import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // Motion makes the exiting menu inert while one of its items has focus. Each
  // browser engine handles focus inside a new inert subtree on its own, and
  // jsdom doesn't model it, so this runs in every desktop browser.
  test("hide with Escape restores focus to the menu button", async ({
    page,
    q,
  }) => {
    await q.button("Options").click();
    await test.expect(q.menu("Options")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await test.expect(q.menuitem("Edit")).toBeFocused();
    await page.keyboard.press("Escape");
    await test.expect(q.button("Options")).toBeFocused();
    await test
      .expect(q.button("Options"))
      .toHaveAttribute("aria-expanded", "false");
    await test
      .expect(q.menu("Options", { includeHidden: true }))
      .toHaveCount(0);
    await test.expect(q.button("Options")).toBeFocused();
  });
});
